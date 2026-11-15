import type { CellObject, WorkSheet } from "xlsx";
import { ConversionError } from "@/features/convert/domain/errors";
import { checkSize, LIMITS, requireXlsx, sniff, type InputFile } from "@/features/convert/domain/detect";
import { DEFAULT_CSV_OPTIONS, readSpreadsheet, rowsToCsv, sheetsToPdf, type CsvOptions, type SheetPdfOptions } from "@/features/convert/domain/sheets";
import type { RawCell } from "@/features/data/domain/types";

import { Engine, parseCached, unsupportedFunctions } from "./formula/evaluate";
import { FormulaSyntaxError } from "./formula/parser";
import { filteredRows } from "./ops";
import { createSheet, createWorkbook, eachCell, internStyle, SHEET_LIMITS, styleOf, uniqueSheetName, usedRange, type Cell, type NumberFormat, type Sheet, type Style, type Workbook } from "./model";
import { dateToSerial, displayValue, isError, parseInput, validYmd, valueText } from "./values";

/*
 * Import and export. Files are untrusted: Phase 2's validators decide the
 * real format from the bytes, XLSX archives are inflated under ZIP-bomb
 * limits first, formulas from files are never run as code (they go through
 * Toolnest's own parser), and nothing is silently dropped: anything that can't
 * be imported is listed in `warnings`.
 */

export interface ImportResult {
  workbook: Workbook;
  format: "csv" | "xlsx" | "xls";
  warnings: string[];
}

/* --------------------------------- Import --------------------------------- */

/** A CSV value becomes a cell like typing it, except that "=" and "'" never start formulas or get stripped. */
export function csvCell(text: string): { cell: Cell; numFmt?: NumberFormat; currency?: string } {
  if (text === "") return { cell: {} };
  if (text.startsWith("=") || text.startsWith("'")) return { cell: { v: text } };
  return parseInput(text);
}

function checkTableSize(name: string, rows: number, cols: number) {
  if (rows > SHEET_LIMITS.maxRows) throw new ConversionError("limit", `Sheet “${name}” has more than ${SHEET_LIMITS.maxRows.toLocaleString()} rows, the most a workbook can hold in the browser. Split the file and import the parts separately.`);
  if (cols > SHEET_LIMITS.maxCols) throw new ConversionError("limit", `Sheet “${name}” has ${cols.toLocaleString()} columns. The limit is ${SHEET_LIMITS.maxCols}.`);
}

/** Builds a sheet from rows of text (CSV), interning implied formats. */
export function sheetFromText(wb: Workbook, name: string, rows: string[][]): { wb: Workbook; sheet: Sheet } {
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0);
  checkTableSize(name, rows.length, width);
  let next = wb;
  const sheet = createSheet(name, Math.max(100, rows.length + 20), Math.max(26, width));
  const cells: Sheet["cells"] = {};
  const styleCache = new Map<string, number>();
  rows.forEach((row, r) => {
    const out: Record<string, Cell> = {};
    row.forEach((text, c) => {
      const parsed = csvCell(text);
      if (parsed.cell.v === undefined) return;
      const cell: Cell = { ...parsed.cell };
      if (parsed.numFmt) {
        const key = `${parsed.numFmt}|${parsed.currency ?? ""}`;
        let idx = styleCache.get(key);
        if (idx === undefined) {
          const res = internStyle(next, { numFmt: parsed.numFmt, ...(parsed.currency ? { currency: parsed.currency } : {}) });
          next = res.wb;
          idx = res.index;
          styleCache.set(key, idx);
        }
        cell.s = idx;
      }
      out[c] = cell;
    });
    if (Object.keys(out).length) cells[r] = out;
  });
  return { wb: next, sheet: { ...sheet, cells } };
}

/** Maps an Excel number format code to Toolnest's formats. */
export function numFmtFromExcel(code: string | undefined): Style {
  if (!code || code === "General") return {};
  if (code === "@") return { numFmt: "text" };
  const clean = code.replace(/"[^"]*"/g, (q) => (/[$€£¥₹]|Rs/.test(q) ? q : "")).replace(/\[[^\]]*\]/g, (b) => (/^\[\$/.test(b) ? b : ""));
  const decimals = (/0\.(0+)/.exec(clean)?.[1] ?? "").length;
  if (/%/.test(clean)) return { numFmt: "percent", decimals };
  if (/[dmy]/i.test(clean.replace(/\[\$[^\]]*\]/g, "")) && !/0/.test(clean.replace(/\[\$[^\]]*\]/g, ""))) return { numFmt: /[hs]/i.test(clean) ? "datetime" : "date" };
  // "[$€-407]" names the symbol after "[$"; otherwise look for a symbol in the code.
  const sym = /\[\$([^-\]]+)/.exec(code)?.[1] ?? /(\$|€|£|¥|₹|Rs)/.exec(code)?.[1];
  if (sym) return { numFmt: "currency", currency: sym, decimals };
  if (/0/.test(clean)) return { numFmt: "number", decimals, thousands: /#,##|0,0/.test(clean) };
  return {};
}

const EXCEL_ERRORS: Record<number, string> = { 0x00: "#NULL!", 0x07: "#DIV/0!", 0x0f: "#VALUE!", 0x17: "#REF!", 0x1d: "#NAME?", 0x24: "#NUM!", 0x2a: "#N/A" };

function cachedValue(c: CellObject): string | number | boolean | undefined {
  if (c.t === "n" && typeof c.v === "number" && Number.isFinite(c.v)) return c.v;
  if (c.t === "b") return Boolean(c.v);
  if (c.t === "s") return c.v == null ? undefined : String(c.v);
  if (c.t === "e") return c.w ?? EXCEL_ERRORS[c.v as number] ?? "#VALUE!";
  if (c.t === "d" && c.v instanceof Date) return dateToSerial(c.v.getUTCFullYear(), c.v.getUTCMonth() + 1, c.v.getUTCDate(), c.v.getUTCHours(), c.v.getUTCMinutes(), c.v.getUTCSeconds());
  return undefined;
}

async function importWorkbookFile(file: InputFile, format: "xlsx" | "xls"): Promise<ImportResult> {
  const warnings: string[] = [];
  if (format === "xlsx") {
    const zip = requireXlsx(file);
    if (zip.hasMacros) warnings.push("The file contains macros. They were not imported and never run.");
  }
  const XLSX = await import("xlsx");
  let book: import("xlsx").WorkBook;
  try {
    book = XLSX.read(file.bytes, { type: "array", cellFormula: true, cellNF: true, cellDates: false, cellStyles: true, cellHTML: false, sheetRows: SHEET_LIMITS.maxRows + 1, dense: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/password|encrypt/i.test(msg)) throw new ConversionError("encrypted", "This workbook is password-protected. Remove the password in Excel and try again.");
    throw new ConversionError("corrupt", `The workbook could not be read. It may be damaged. (${msg})`);
  }
  let wb: Workbook = { ...createWorkbook(), sheets: [] };
  let unsupported = 0;
  let unreadable = 0;
  let merges = 0;
  const unsupportedNames = new Set<string>();
  for (const name of book.SheetNames) {
    if (wb.sheets.length >= SHEET_LIMITS.maxSheets) throw new ConversionError("limit", `The workbook has more than ${SHEET_LIMITS.maxSheets} sheets.`);
    const ws = book.Sheets[name] as WorkSheet | undefined;
    const sheetName = uniqueSheetName(wb, name.slice(0, 31) || "Sheet");
    if (!ws || !ws["!ref"]) {
      wb = { ...wb, sheets: [...wb.sheets, createSheet(sheetName)] };
      continue;
    }
    const range = XLSX.utils.decode_range(ws["!ref"]);
    // `sheetRows` clips "!ref"; "!fullref" keeps the real size, so a cut is an error, never silent.
    const full = XLSX.utils.decode_range((ws as { "!fullref"?: string })["!fullref"] ?? ws["!ref"]);
    checkTableSize(name, full.e.r + 1, full.e.c + 1);
    const data = (ws as { "!data"?: Array<Array<CellObject | undefined> | undefined> })["!data"] ?? [];
    let sheet = createSheet(sheetName, Math.max(100, range.e.r + 21), Math.max(26, range.e.c + 1));
    const cells: Sheet["cells"] = {};
    const styleCache = new Map<string, number>();
    for (let r = range.s.r; r <= range.e.r; r++) {
      const src = data[r];
      if (!src) continue;
      const out: Record<string, Cell> = {};
      for (let c = range.s.c; c <= range.e.c; c++) {
        const x = src[c];
        if (!x || (x.t === "z" && !x.f)) continue;
        const cell: Cell = {};
        if (x.f) {
          // Formulas are stored as text and evaluated by Toolnest's own interpreter.
          const f = x.f.replace(/^_xlfn\./i, "").replace(/_xlfn\./gi, "");
          cell.f = f;
          const cached = cachedValue(x);
          const ast = parseCached(f);
          if (ast instanceof FormulaSyntaxError) unreadable++;
          else {
            const missing = unsupportedFunctions(f);
            if (missing.length) {
              unsupported++;
              missing.forEach((m) => unsupportedNames.add(m));
            }
          }
          if (cached !== undefined) cell.c = cached;
        } else {
          const v = cachedValue(x);
          if (v === undefined) continue;
          cell.v = v;
        }
        const style = x.t === "n" || x.f ? numFmtFromExcel(typeof x.z === "string" ? x.z : undefined) : x.z === "@" ? { numFmt: "text" as const } : {};
        if (Object.keys(style).length) {
          const key = JSON.stringify(style);
          let idx = styleCache.get(key);
          if (idx === undefined) {
            const res = internStyle(wb, style);
            wb = res.wb;
            idx = res.index;
            styleCache.set(key, idx);
          }
          if (idx) cell.s = idx;
        }
        if (typeof cell.v === "string" && cell.v.length > SHEET_LIMITS.maxCellChars) throw new ConversionError("limit", `A cell in “${name}” has more than ${SHEET_LIMITS.maxCellChars.toLocaleString()} characters.`);
        out[c] = cell;
      }
      if (Object.keys(out).length) cells[r] = out;
    }
    const cols = (ws["!cols"] ?? []) as Array<{ wpx?: number; wch?: number; width?: number; hidden?: boolean } | undefined>;
    const colWidths: Record<string, number> = {};
    const hiddenCols: number[] = [];
    cols.forEach((col, i) => {
      if (!col) return;
      const px = col.wpx ?? (col.wch !== undefined ? Math.round(col.wch * 7 + 5) : col.width !== undefined ? Math.round(col.width * 7) : undefined);
      if (px && px !== 100) colWidths[i] = Math.max(24, Math.min(800, px));
      if (col.hidden) hiddenCols.push(i);
    });
    merges += (ws["!merges"] ?? []).length;
    sheet = { ...sheet, cells, colWidths, hiddenCols };
    wb = { ...wb, sheets: [...wb.sheets, sheet] };
  }
  if (!wb.sheets.length) throw new ConversionError("no-content", "The workbook has no sheets.");
  const total = wb.sheets.reduce((n, s) => n + Object.values(s.cells).reduce((m, r) => m + Object.keys(r).length, 0), 0);
  if (total > SHEET_LIMITS.maxCells) throw new ConversionError("limit", `The workbook has ${total.toLocaleString()} filled cells. The limit is ${SHEET_LIMITS.maxCells.toLocaleString()} so the browser stays responsive.`);
  if (unsupported) warnings.push(`${unsupported} formula${unsupported === 1 ? " uses" : "s use"} functions Toolnest can't calculate (${[...unsupportedNames].slice(0, 6).join(", ")}${unsupportedNames.size > 6 ? "…" : ""}). They are kept, and show the value saved in the file until you change them.`);
  if (unreadable) warnings.push(`${unreadable} formula${unreadable === 1 ? " uses" : "s use"} syntax Toolnest can't read (for example table references or array formulas). They are kept and show the value saved in the file.`);
  if (merges) warnings.push(`${merges} merged cell area${merges === 1 ? " was" : "s were"} unmerged; each value stays in its top-left cell.`);
  warnings.push("Cell styles (fonts, colours, borders), charts, images, comments, conditional formatting and data validation in the file are not imported. Values, formulas, number formats, column widths and hidden columns are.");
  return { workbook: { ...wb, activeSheet: 0 }, format, warnings };
}

/** Reads a CSV/TSV/TXT, XLSX or legacy XLS file into a new workbook. */
export async function importFile(file: InputFile): Promise<ImportResult> {
  checkSize(file, LIMITS.sheet);
  const kind = sniff(file.bytes);
  if (kind === "xlsx") return importWorkbookFile(file, "xlsx");
  if (kind === "ole" && /\.xls$/i.test(file.name)) return importWorkbookFile(file, "xls");
  const book = await readSpreadsheet(file);
  if (book.format !== "csv") return importWorkbookFile(file, book.format);
  const rows = book.sheets[0]!.rows.map((r) => r.map((v) => (v === null ? "" : String(v))));
  const base = { ...createWorkbook(), sheets: [] as Sheet[] };
  const name = (file.name.replace(/\.[^.]+$/, "").replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Sheet1").replace(/^'+|'+$/g, "") || "Sheet1";
  const { wb, sheet } = sheetFromText(base, name, rows);
  const total = Object.values(sheet.cells).reduce((n, r) => n + Object.keys(r).length, 0);
  if (total > SHEET_LIMITS.maxCells) throw new ConversionError("limit", `The file has ${total.toLocaleString()} filled cells. The limit is ${SHEET_LIMITS.maxCells.toLocaleString()}.`);
  return { workbook: { ...wb, sheets: [sheet], activeSheet: 0 }, format: "csv", warnings: [...book.warnings, "Values that start with = are imported as text, never as formulas."] };
}

/* --------------------------------- Export --------------------------------- */

/** Excel number format code for an Toolnest style. */
export function excelNumFmt(style: Style): string | undefined {
  const d = style.decimals;
  const dec = (n: number) => (n > 0 ? `.${"0".repeat(n)}` : "");
  switch (style.numFmt) {
    case "number":
      return `${style.thousands === false ? "0" : "#,##0"}${dec(d ?? 2)}`;
    case "currency": {
      const sym = (style.currency ?? "$").replace(/"/g, "");
      return `"${sym}${sym.length > 1 ? " " : ""}"#,##0${dec(d ?? 2)}`;
    }
    case "percent":
      return `0${dec(d ?? 0)}%`;
    case "date":
      return "yyyy-mm-dd";
    case "datetime":
      return "yyyy-mm-dd hh:mm";
    case "text":
      return "@";
    default:
      return undefined;
  }
}

const ERROR_CODES: Record<string, number> = { "#NULL!": 0x00, "#DIV/0!": 0x07, "#VALUE!": 0x0f, "#REF!": 0x17, "#NAME?": 0x1d, "#NUM!": 0x24, "#N/A": 0x2a };

/**
 * XLSX with values, formulas (plus their computed results, so other apps
 * show numbers before recalculating), number formats, column widths,
 * hidden columns and autofilter ranges. Toolnest's text styles, colours,
 * borders, frozen panes and charts are not written (see `XLSX_EXPORT_LIMITS`).
 */
export async function exportXlsx(wb: Workbook, engine: Engine = new Engine(wb)): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  wb.sheets.forEach((sheet, s) => {
    const ws: WorkSheet = {};
    let maxR = 0;
    let maxC = 0;
    for (const [r, c, cell] of eachCell(sheet)) {
      const style = styleOf(wb, cell);
      const z = excelNumFmt(style);
      const ref = XLSX.utils.encode_cell({ r, c });
      let out: CellObject | null = null;
      if (cell.f !== undefined) {
        const v = engine.value(s, r, c);
        if (isError(v)) out = { t: "e", v: ERROR_CODES[v.error] ?? 0x0f, f: cell.f, w: v.error };
        else if (typeof v === "number") out = { t: "n", v, f: cell.f };
        else if (typeof v === "boolean") out = { t: "b", v, f: cell.f };
        else out = { t: "s", v: v ?? "", f: cell.f };
      } else if (typeof cell.v === "number") out = { t: "n", v: cell.v };
      else if (typeof cell.v === "boolean") out = { t: "b", v: cell.v };
      else if (typeof cell.v === "string") out = { t: "s", v: cell.v };
      if (!out) continue;
      if (z) out.z = z;
      ws[ref] = out;
      maxR = Math.max(maxR, r);
      maxC = Math.max(maxC, c);
    }
    ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
    const cols = Array.from({ length: Math.max(maxC + 1, ...Object.keys(sheet.colWidths).map((k) => Number(k) + 1), ...sheet.hiddenCols.map((c) => c + 1)) }, (_, c) => ({
      wpx: sheet.colWidths[c] ?? 100,
      ...(sheet.hiddenCols.includes(c) ? { hidden: true } : {}),
    }));
    ws["!cols"] = cols;
    if (sheet.filter) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: sheet.filter.range.r0, c: sheet.filter.range.c0 }, e: { r: sheet.filter.range.r1, c: sheet.filter.range.c1 } }) };
    XLSX.utils.book_append_sheet(book, ws, sheet.name);
  });
  return new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer);
}

export const XLSX_EXPORT_LIMITS = "Bold/italic, colours, fills, borders, alignment, wrapping, frozen panes and charts are kept in Toolnest (and in backups) but are not written to .xlsx files. Values, formulas, number formats, column widths, hidden columns and filters are.";

/** Values of a sheet as shown (formulas computed). Dates become ISO text; numbers stay numbers. */
export function sheetValues(wb: Workbook, s: number, engine: Engine, options: { visibleOnly?: boolean; formatted?: boolean } = {}): RawCell[][] {
  const sheet = wb.sheets[s]!;
  const used = usedRange(sheet);
  if (!used) return [];
  const hiddenRows = options.visibleOnly ? filteredRows(wb, s, engine) : new Set<number>();
  const hiddenCols = new Set(options.visibleOnly ? sheet.hiddenCols : []);
  const rows: RawCell[][] = [];
  for (let r = 0; r <= used.r1; r++) {
    if (hiddenRows.has(r)) continue;
    const row: RawCell[] = [];
    for (let c = 0; c <= used.c1; c++) {
      if (hiddenCols.has(c)) continue;
      const cell = sheet.cells[r]?.[c];
      const v = engine.value(s, r, c);
      const style = styleOf(wb, cell);
      if (v === null) row.push(null);
      else if (isError(v)) row.push(v.error);
      else if (typeof v === "number" && (options.formatted ? style.numFmt && style.numFmt !== "general" : style.numFmt === "date" || style.numFmt === "datetime")) row.push(options.formatted ? displayValue(v, style) : valueText(v, style));
      else row.push(v);
    }
    rows.push(row);
  }
  return rows;
}

/** CSV of one sheet's values, with formula-injection protection on by default. */
export function exportCsv(wb: Workbook, s: number, engine: Engine = new Engine(wb), options: CsvOptions = DEFAULT_CSV_OPTIONS): string {
  return rowsToCsv(sheetValues(wb, s, engine), options);
}

/** PDF of the chosen sheets as displayed: formatted values, hidden columns and filtered rows left out. */
export async function exportPdf(wb: Workbook, sheets: number[], options: SheetPdfOptions, engine: Engine = new Engine(wb)) {
  const data = sheets.map((s) => ({ name: wb.sheets[s]!.name, rows: sheetValues(wb, s, engine, { visibleOnly: true, formatted: true }) }));
  return sheetsToPdf(data, options);
}

/* ------------------------------ From datasets ------------------------------ */

export interface DatasetLike {
  title: string;
  columns: Array<{ name: string; type: string }>;
  rows: Array<Array<string | number | boolean | null>>;
}

/** A Smart Data Import dataset as a workbook: header row, typed values, ISO dates as real dates. */
export function workbookFromDataset(d: DatasetLike): Workbook {
  checkTableSize(d.title, d.rows.length + 1, d.columns.length);
  let wb = createWorkbook();
  const dateStyle = internStyle(wb, { numFmt: "date" });
  wb = dateStyle.wb;
  const bold = internStyle(wb, { bold: true });
  wb = bold.wb;
  let sheet = createSheet(d.title.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Data", Math.max(100, d.rows.length + 21), Math.max(26, d.columns.length));
  const cells: Sheet["cells"] = { 0: Object.fromEntries(d.columns.map((c, i) => [i, { v: c.name, s: bold.index }])) };
  d.rows.forEach((row, r) => {
    const out: Record<string, Cell> = {};
    row.forEach((v, c) => {
      if (v === null || v === "") return;
      const type = d.columns[c]?.type;
      if (type === "date" && typeof v === "string") {
        const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(v);
        if (m && validYmd(+m[1]!, +m[2]!, +m[3]!)) {
          out[c] = { v: dateToSerial(+m[1]!, +m[2]!, +m[3]!, +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)), s: dateStyle.index };
          return;
        }
      }
      out[c] = { v };
    });
    if (Object.keys(out).length) cells[r + 1] = out;
  });
  sheet = { ...sheet, cells, frozenRows: 1 };
  const total = Object.values(cells).reduce((n, r) => n + Object.keys(r).length, 0);
  if (total > SHEET_LIMITS.maxCells) throw new ConversionError("limit", `This dataset has ${total.toLocaleString()} values. A workbook can hold ${SHEET_LIMITS.maxCells.toLocaleString()}.`);
  return { ...wb, sheets: [sheet] };
}

