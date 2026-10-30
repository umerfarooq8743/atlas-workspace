import { PDFDocument, rgb } from "pdf-lib";
import { protectFormula } from "@/features/data/domain/export";
import { parseWorkbook, readDataFile, type DelimiterChoice } from "@/features/data/domain/parse";
import { DEFAULT_LIMITS, type RawCell, type SourceSheet } from "@/features/data/domain/types";
import { parseBooleanValue, parseNumberValue } from "@/features/data/domain/values";
import { ConversionError } from "./errors";
import { checkSize, LIMITS, requireXlsx, sniff, type InputFile } from "./detect";
import { embedFonts, missingGlyphWarning, mmToPt, PAGE_SIZES, wrapCell, type PageSizeId } from "./pdf-layout";

/*
 * Spreadsheet conversions, reusing Smart Data Import's readers (Phase 1):
 *  - formulas are never evaluated: the value Excel saved is used;
 *  - macros are never run (XLSX archives are checked for ZIP bombs and
 *    macro projects first);
 *  - CSV output protects against formula injection by default.
 */

export interface Workbook {
  format: "csv" | "xlsx" | "xls";
  sheets: SourceSheet[];
  warnings: string[];
  delimiter?: string;
}

/** Reads CSV/TSV/TXT, XLSX or legacy XLS into sheets of raw values. */
export async function readSpreadsheet(file: InputFile, delimiter: DelimiterChoice = "auto"): Promise<Workbook> {
  checkSize(file, LIMITS.sheet);
  const format = sniff(file.bytes);
  const warnings: string[] = [];
  if (format === "xlsx") {
    const zip = requireXlsx(file);
    if (zip.hasMacros) warnings.push("This workbook contains macros. They were ignored and never run.");
    const wb = await parseWorkbook(file.bytes);
    if (!wb.ok) throw new ConversionError("corrupt", wb.error);
    return { format: "xlsx", sheets: wb.sheets, warnings: [...warnings, ...wb.warnings] };
  }
  const res = await readDataFile({ name: file.name, size: file.bytes.length, bytes: file.bytes }, delimiter);
  if (!res.ok) throw new ConversionError(format === "text" || format === "ole" ? "corrupt" : "wrong-type", res.error);
  return { format: res.file.format, sheets: res.file.sheets, warnings: res.file.warnings, delimiter: res.file.delimiter };
}

/* -------------------------------- XLSX → CSV -------------------------------- */

export interface CsvOptions {
  delimiter: "," | ";" | "\t" | "|";
  /** Byte-order mark so Excel opens UTF-8 correctly. */
  bom: boolean;
  /** Prefix text cells that start with = + - @ with an apostrophe. */
  protectFormulas: boolean;
  lineEnding: "\r\n" | "\n";
}

export const DEFAULT_CSV_OPTIONS: CsvOptions = { delimiter: ",", bom: true, protectFormulas: true, lineEnding: "\r\n" };

export function cellToText(v: RawCell): string {
  if (v === null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(15)));
  return v;
}

/** RFC 4180 CSV: quotes fields containing the delimiter, quotes, line breaks or edge spaces. */
export function rowsToCsv(rows: RawCell[][], o: CsvOptions = DEFAULT_CSV_OPTIONS): string {
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0);
  const field = (v: RawCell) => {
    let t = cellToText(v);
    if (o.protectFormulas && typeof v === "string") t = protectFormula(t);
    return /["\r\n]/.test(t) || t.includes(o.delimiter) || /^\s|\s$/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const lines = rows.map((r) => Array.from({ length: width }, (_, i) => field(r[i] ?? null)).join(o.delimiter));
  return `${o.bom ? "﻿" : ""}${lines.join(o.lineEnding)}${lines.length ? o.lineEnding : ""}`;
}

/* -------------------------------- CSV → XLSX -------------------------------- */

export interface XlsxOptions {
  /** Convert numbers, TRUE/FALSE and ISO dates (YYYY-MM-DD) into typed cells. */
  detectTypes: boolean;
  /** Keep the first row as text (column names) and make it bold-free header. */
  headerRow: boolean;
}

export const DEFAULT_XLSX_OPTIONS: XlsxOptions = { detectTypes: true, headerRow: true };

const EXCEL_CELL_LIMIT = 32_767;

export type XlsxCell = string | number | boolean | Date | null;

/**
 * Turns a CSV text value into a typed cell. Conservative: leading-zero
 * values (IDs, postcodes, phone numbers) stay text; only unambiguous ISO
 * dates become dates; everything else stays text exactly as written.
 */
export function typedCell(raw: RawCell, detect: boolean): XlsxCell {
  if (raw === null) return null;
  if (typeof raw !== "string") return raw;
  if (raw === "") return null;
  if (!detect) return raw;
  const s = raw.trim();
  if (s !== raw) return raw; // padded values are kept as written
  // Plain numbers only (no currency symbols or thousands separators, which would lose information).
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) {
    const n = parseNumberValue(s);
    if (n !== null && Number.isFinite(n) && (Math.abs(n) < 1e15 || /[eE]/.test(s))) return n;
    return raw;
  }
  if (/^(true|false)$/i.test(s)) return parseBooleanValue(s);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const date = new Date(Date.UTC(y, mo - 1, d));
    if (date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d) return date;
  }
  return raw;
}

export async function sheetsToXlsx(sheets: Array<{ name: string; rows: RawCell[][] }>, options: XlsxOptions = DEFAULT_XLSX_OPTIONS): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();
  for (const sheet of sheets) {
    const aoa: XlsxCell[][] = sheet.rows.map((r, ri) =>
      r.map((v, ci) => {
        if (typeof v === "string" && v.length > EXCEL_CELL_LIMIT) {
          throw new ConversionError("limit", `Row ${ri + 1}, column ${ci + 1} has ${v.length.toLocaleString()} characters. Excel cells hold at most ${EXCEL_CELL_LIMIT.toLocaleString()}, so the file was not created (nothing is cut silently).`);
        }
        return typedCell(v, options.detectTypes && !(options.headerRow && ri === 0));
      }),
    );
    const ws = XLSX.utils.aoa_to_sheet([], { dateNF: "yyyy-mm-dd" });
    // Write cells explicitly so text is always a text cell (never a formula).
    aoa.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v === null) return;
        const ref = XLSX.utils.encode_cell({ r, c });
        if (typeof v === "number") ws[ref] = { t: "n", v };
        else if (typeof v === "boolean") ws[ref] = { t: "b", v };
        else if (v instanceof Date) ws[ref] = { t: "n", v: (v.getTime() - Date.UTC(1899, 11, 30)) / 86_400_000, z: "yyyy-mm-dd" };
        else ws[ref] = { t: "s", v };
      }),
    );
    const width = aoa.reduce((w, r) => Math.max(w, r.length), 0);
    if (aoa.length && width) ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: aoa.length - 1, c: width - 1 } });
    ws["!cols"] = Array.from({ length: width }, (_, c) => ({ wch: Math.min(60, Math.max(8, ...aoa.slice(0, 500).map((r) => (r[c] == null ? 0 : r[c] instanceof Date ? 10 : String(r[c]).length + 1)))) }));
    let name = safeSheetTitle(sheet.name);
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${safeSheetTitle(sheet.name).slice(0, 27)} (${n})`;
    used.add(name.toLowerCase());
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer);
}

/** Excel sheet names: 1–31 chars, none of : \ / ? * [ ], not starting/ending with an apostrophe. */
export function safeSheetTitle(name: string): string {
  const s = name.replace(/[:\\/?*[\]]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 31);
  return s || "Sheet1";
}

/* ------------------------------ Sheet → PDF ------------------------------ */

export interface SheetPdfOptions {
  pageSize: PageSizeId;
  landscape: boolean;
  /** Margins in millimetres. */
  margin: number;
  /** "fit-width" shrinks columns to the page width; "percent" uses `scale`. */
  scaleMode: "fit-width" | "percent";
  /** Percent, 25–200, used when scaleMode is "percent". */
  scale: number;
  /** Repeat the first row at the top of every page. */
  repeatHeader: boolean;
  gridlines: boolean;
  /** Print the sheet name above each sheet. */
  sheetTitles: boolean;
}

export const DEFAULT_SHEET_PDF: SheetPdfOptions = { pageSize: "a4", landscape: true, margin: 12, scaleMode: "fit-width", scale: 100, repeatHeader: true, gridlines: true, sheetTitles: true };

const BASE_SIZE = 9;
const MIN_SIZE = 4;
const MAX_COL = 220;

export interface SheetPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  warnings: string[];
}

export async function sheetsToPdf(sheets: Array<{ name: string; rows: RawCell[][] }>, o: SheetPdfOptions = DEFAULT_SHEET_PDF): Promise<SheetPdfResult> {
  const nonEmpty = sheets.filter((s) => s.rows.length);
  if (!nonEmpty.length) throw new ConversionError("no-content", "The selected sheets are empty, so there is nothing to print.");
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  const size = PAGE_SIZES[o.pageSize];
  const [W, H] = o.landscape ? [size.height, size.width] : [size.width, size.height];
  const margin = mmToPt(Math.max(0, Math.min(50, o.margin)));
  const contentW = W - margin * 2;
  const contentH = H - margin * 2;
  if (contentW < 72 || contentH < 72) throw new ConversionError("limit", "The margins are too large for this page size. Use smaller margins.");
  let cutCells = 0;
  let smallest = Infinity;
  let columnGroupsUsed = 1;

  for (const sheet of nonEmpty) {
    const width = sheet.rows.reduce((w, r) => Math.max(w, r.length), 0);
    const text = sheet.rows.map((r) => Array.from({ length: width }, (_, c) => fonts.clean(cellToText(r[c] ?? null))));
    const numeric = sheet.rows.map((r) => Array.from({ length: width }, (_, c) => typeof r[c] === "number"));
    // Natural column widths at the base size.
    const natural = Array.from({ length: width }, (_, c) => {
      let w = 24;
      for (let r = 0; r < Math.min(text.length, 2000); r++) {
        const longest = text[r]![c]!.split("\n").reduce((m, l) => Math.max(m, fonts.regular.widthOfTextAtSize(l, BASE_SIZE)), 0);
        w = Math.max(w, Math.min(MAX_COL, longest + 8));
      }
      return w;
    });
    const total = natural.reduce((a, b) => a + b, 0);
    let scale = o.scaleMode === "fit-width" ? Math.min(1, contentW / total) : Math.max(0.25, Math.min(2, o.scale / 100));
    if (BASE_SIZE * scale < MIN_SIZE) scale = MIN_SIZE / BASE_SIZE;
    const fs = BASE_SIZE * scale;
    smallest = Math.min(smallest, fs);
    const widths = natural.map((w) => Math.min(w * scale, contentW));
    // Columns that don't fit across are printed on following pages ("down, then over").
    const groups: number[][] = [];
    let cur: number[] = [];
    let acc = 0;
    widths.forEach((w, c) => {
      if (acc + w > contentW + 0.01 && cur.length) {
        groups.push(cur);
        cur = [];
        acc = 0;
      }
      cur.push(c);
      acc += w;
    });
    if (cur.length) groups.push(cur);
    columnGroupsUsed = Math.max(columnGroupsUsed, groups.length);
    const pad = 2.5 * Math.max(0.6, scale);
    const lh = fs * 1.25;

    for (const [gi, cols] of groups.entries()) {
      let page = doc.addPage([W, H]);
      let y = H - margin;
      const title = o.sheetTitles ? `${fonts.clean(sheet.name)}${groups.length > 1 ? ` — columns ${cols[0]! + 1}–${cols[cols.length - 1]! + 1} of ${width}` : ""}` : "";
      const drawTitle = () => {
        if (!title) return;
        page.drawText(title, { x: margin, y: y - 10, size: 10, font: fonts.bold, color: rgb(0.15, 0.15, 0.18) });
        y -= 18;
      };
      const rowLines = (r: number) => cols.map((c) => wrapCell(text[r]![c]!, widths[c]! - pad * 2, fonts.regular, fs));
      const drawRow = (r: number, lines: string[][], bold: boolean) => {
        const h = Math.max(1, ...lines.map((l) => l.length)) * lh + pad * 2;
        const avail = y - margin;
        const rowH = Math.min(h, avail);
        let x = margin;
        cols.forEach((c, i) => {
          const w = widths[c]!;
          const font = bold ? fonts.bold : fonts.regular;
          let ty = y - pad - fs;
          let drawn = 0;
          for (const line of lines[i]!) {
            if (ty < y - rowH + pad - 0.01) break;
            const tw = font.widthOfTextAtSize(line, fs);
            page.drawText(line, { x: numeric[r]![c] && !bold ? x + w - pad - tw : x + pad, y: ty, size: fs, font, color: rgb(0.1, 0.1, 0.12) });
            ty -= lh;
            drawn++;
          }
          if (drawn < lines[i]!.length) cutCells++;
          if (o.gridlines) page.drawRectangle({ x, y: y - rowH, width: w, height: rowH, borderColor: rgb(0.72, 0.72, 0.76), borderWidth: 0.5 });
          x += w;
        });
        y -= rowH;
      };
      drawTitle();
      const headerLines = rowLines(0);
      for (let r = 0; r < text.length; r++) {
        const lines = r === 0 ? headerLines : rowLines(r);
        const h = Math.max(1, ...lines.map((l) => l.length)) * lh + pad * 2;
        if (y - h < margin && y < H - margin - (title ? 18 : 0) - 1) {
          page = doc.addPage([W, H]);
          y = H - margin;
          drawTitle();
          if (o.repeatHeader && r > 0) drawRow(0, headerLines, true);
        }
        drawRow(r, lines, r === 0 && o.repeatHeader);
      }
      void gi;
    }
  }
  doc.setCreator("Atlas Workspace");
  doc.setProducer("Atlas Workspace (pdf-lib)");
  const warnings: string[] = [];
  if (o.scaleMode === "fit-width" && smallest <= MIN_SIZE + 0.01 && columnGroupsUsed > 1) warnings.push("The sheet is too wide to fit on one page even at the smallest readable text size, so extra columns continue on following pages.");
  else if (columnGroupsUsed > 1) warnings.push("Some columns did not fit across the page and continue on following pages (printed down, then across).");
  if (cutCells) warnings.push(`${cutCells} cell${cutCells === 1 ? " has" : "s have"} more text than fits on one page and ${cutCells === 1 ? "was" : "were"} cut off in the PDF. Use a larger page, smaller scale or landscape.`);
  const miss = missingGlyphWarning(fonts.missing());
  if (miss) warnings.push(miss);
  return { bytes: await doc.save({ useObjectStreams: true }), pageCount: doc.getPageCount(), warnings };
}

export { DEFAULT_LIMITS as SHEET_LIMITS };
