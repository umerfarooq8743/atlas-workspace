import Papa from "papaparse";
import { inspectZip } from "@/features/convert/domain/zip";
import { DEFAULT_LIMITS, type ColumnSource, type ParseLimits, type RawCell, type SourceFile, type SourceSheet, type SourceTable } from "./types";

/*
 * File reading for Smart Data Import. Every file is untrusted:
 *  - the format is decided from the file's bytes, not only its extension;
 *  - size, row, column and cell limits are enforced before anything is
 *    kept, and exceeding them is an error (never a silent truncation);
 *  - spreadsheet formulas are never evaluated: SheetJS returns the value
 *    Excel cached when the file was saved, and we count formula cells so
 *    the UI can say so. Macros, external links and scripts are ignored.
 */

export type ParseResult = { ok: true; file: SourceFile } | { ok: false; error: string };

export const CSV_DELIMITERS = [
  { value: "auto", label: "Detect automatically" },
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "\t", label: "Tab" },
  { value: "|", label: "Pipe ( | )" },
] as const;
export type DelimiterChoice = (typeof CSV_DELIMITERS)[number]["value"];

/** Widest row. A loop, because spreading 100k lengths into Math.max can overflow the stack. */
export function maxWidth(rows: ArrayLike<unknown>[]): number {
  let w = 0;
  for (const r of rows) if (r.length > w) w = r.length;
  return w;
}

const fmtMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;

/** Identifies the real format from the first bytes. */
export function sniffFormat(bytes: Uint8Array, fileName: string): "csv" | "xlsx" | "xls" | "unsupported" {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const zip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  const ole = bytes.length >= 8 && [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((b, i) => bytes[i] === b);
  if (zip) return ext === "xlsx" ? "xlsx" : "unsupported";
  if (ole) return ext === "xls" ? "xls" : "unsupported";
  if (ext === "xlsx" || ext === "xls") return "unsupported";
  if (!["csv", "tsv", "txt"].includes(ext)) return "unsupported";
  // A text file must not contain NUL bytes (binary files almost always do).
  const probe = bytes.subarray(0, Math.min(bytes.length, 64 * 1024));
  for (let i = 0; i < probe.length; i++) if (probe[i] === 0) return "unsupported";
  return "csv";
}

/** Decodes text as UTF-8 (BOM removed); falls back to Windows-1252 with a warning. */
export function decodeText(bytes: Uint8Array): { text: string; warning?: string } {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { text: text.replace(/^﻿/, "") };
  } catch {
    return {
      text: new TextDecoder("windows-1252").decode(bytes),
      warning: "The file is not valid UTF-8, so it was read as Windows-1252 (Western European). Check accented characters; re-save as “CSV UTF-8” if they look wrong.",
    };
  }
}

/**
 * Picks the delimiter that splits the first lines into the most consistent
 * number of fields (more than one). Each candidate is tried with the real
 * CSV parser, so delimiters inside quotes are ignored. Defaults to comma.
 */
export function detectDelimiter(text: string): string {
  const sample = text.slice(0, 64 * 1024);
  let best = { delimiter: ",", score: -1 };
  for (const d of [",", ";", "\t", "|"]) {
    const rows = Papa.parse<string[]>(sample, { delimiter: d, preview: 30, skipEmptyLines: true }).data;
    if (!rows.length) continue;
    const freq = new Map<number, number>();
    for (const r of rows) freq.set(r.length, (freq.get(r.length) ?? 0) + 1);
    const [mode, hits] = [...freq].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]!;
    if (mode < 2) continue;
    const score = (hits / rows.length) * 100 + Math.min(mode, 50);
    if (score > best.score) best = { delimiter: d, score };
  }
  return best.delimiter;
}

/** Parses CSV text. Keeps interior empty rows (so they can be reported) but drops the trailing newline's empty row. */
export function parseCsvText(text: string, delimiter: DelimiterChoice = "auto", limits: ParseLimits = DEFAULT_LIMITS): { ok: true; rows: string[][]; delimiter: string; warnings: string[] } | { ok: false; error: string } {
  const clean = text.replace(/^﻿/, "");
  if (!clean.trim()) return { ok: false, error: "The file is empty. Add a header row and at least one data row." };
  const res = Papa.parse<string[]>(clean, {
    delimiter: delimiter === "auto" ? detectDelimiter(clean) : delimiter,
    skipEmptyLines: false,
    preview: limits.maxRows + 2,
  });
  const rows = res.data;
  while (rows.length && rows[rows.length - 1]!.every((c) => c === "")) rows.pop();
  if (rows.length > limits.maxRows + 1) {
    return { ok: false, error: `This file has more than ${limits.maxRows.toLocaleString()} rows, the most Toolnest can import safely in the browser. Split it into smaller files (for example by year or region) and import them separately.` };
  }
  const warnings: string[] = [];
  const quoteErrors = res.errors.filter((e) => e.type === "Quotes");
  if (quoteErrors.length) warnings.push(`A quoted value is not closed (around row ${(quoteErrors[0]!.row ?? 0) + 1}). Rows after it may be merged; check the preview.`);
  const width = maxWidth(rows);
  const ragged = rows.filter((r) => r.length !== width && !(r.length === 1 && r[0] === "")).length;
  if (ragged) warnings.push(`${ragged} row${ragged === 1 ? " has" : "s have"} a different number of fields than the widest row. Missing fields are treated as empty.`);
  return { ok: true, rows, delimiter: res.meta.delimiter, warnings };
}

function checkSize(rows: RawCell[][], limits: ParseLimits): string | null {
  const width = maxWidth(rows);
  if (width > limits.maxColumns) return `This sheet has ${width.toLocaleString()} columns. The limit is ${limits.maxColumns}. Remove unused columns and try again.`;
  if (rows.length > limits.maxRows + 1) return `This sheet has more than ${limits.maxRows.toLocaleString()} rows. Split it into smaller files and import them separately.`;
  if (width * rows.length > limits.maxCells) return `This sheet has about ${(width * rows.length).toLocaleString()} cells. The limit is ${limits.maxCells.toLocaleString()} to keep your browser responsive. Remove columns you don't need or split the file.`;
  return null;
}

/**
 * Converts a SheetJS date to an ISO string. SheetJS returns spreadsheet
 * dates as UTC instants, so UTC getters give the calendar date exactly as
 * shown in Excel, whatever the user's time zone.
 */
export function isoFromDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const hasTime = d.getUTCHours() || d.getUTCMinutes() || d.getUTCSeconds();
  return hasTime ? `${date}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` : date;
}

/** Reads an XLSX/XLS workbook (SheetJS is loaded only when needed). */
export async function parseWorkbook(bytes: Uint8Array, limits: ParseLimits = DEFAULT_LIMITS): Promise<{ ok: true; sheets: SourceSheet[]; warnings: string[] } | { ok: false; error: string }> {
  const XLSX = await import("xlsx");
  let wb: import("xlsx").WorkBook;
  try {
    wb = XLSX.read(bytes, { type: "array", cellDates: true, cellFormula: true, cellHTML: false, cellStyles: false, cellNF: false, dense: true, sheetRows: limits.maxRows + 2, WTF: false });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/password|encrypt/i.test(msg)) return { ok: false, error: "This workbook is password-protected. Remove the password in Excel (File → Info → Protect Workbook) and try again." };
    return { ok: false, error: `The workbook could not be read. It may be damaged or not a real Excel file. (${msg})` };
  }
  const warnings: string[] = [];
  const sheets: SourceSheet[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws || !ws["!ref"]) {
      sheets.push({ name, rows: [], formulaCells: 0 });
      continue;
    }
    const range = XLSX.utils.decode_range(ws["!ref"]);
    const data = (ws as { "!data"?: Array<Array<import("xlsx").CellObject | undefined> | undefined> })["!data"] ?? [];
    let formulaCells = 0;
    let errorCells = 0;
    const rows: RawCell[][] = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
      const src = data[r] ?? [];
      const row: RawCell[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cell = src[c];
        if (!cell) {
          row.push(null);
          continue;
        }
        if (cell.f) formulaCells++;
        switch (cell.t) {
          case "n":
            row.push(typeof cell.v === "number" && Number.isFinite(cell.v) ? cell.v : null);
            break;
          case "b":
            row.push(Boolean(cell.v));
            break;
          case "d":
            row.push(cell.v instanceof Date && !Number.isNaN(cell.v.getTime()) ? isoFromDate(cell.v) : null);
            break;
          case "e":
            errorCells++;
            row.push(cell.w ?? "#ERROR");
            break;
          case "z":
            row.push(null);
            break;
          default:
            row.push(cell.v == null ? null : String(cell.v));
        }
      }
      rows.push(row);
    }
    while (rows.length && rows[rows.length - 1]!.every((c) => c === null || c === "")) rows.pop();
    const sizeError = checkSize(rows, limits);
    if (sizeError) return { ok: false, error: `Sheet “${name}”: ${sizeError}` };
    if (formulaCells) warnings.push(`Sheet “${name}”: ${formulaCells} formula cell${formulaCells === 1 ? "" : "s"}. Toolnest uses the values saved in the file and never runs formulas; if a value looks out of date, open the file in Excel, recalculate and save it again.`);
    if (errorCells) warnings.push(`Sheet “${name}”: ${errorCells} cell${errorCells === 1 ? " contains" : "s contain"} an Excel error such as #DIV/0!. They are imported as text and flagged during review.`);
    sheets.push({ name, rows, formulaCells });
  }
  if (sheets.every((s) => s.rows.length === 0)) return { ok: false, error: "Every sheet in this workbook is empty." };
  return { ok: true, sheets, warnings };
}

/** Reads any supported file. Pure apart from the lazy SheetJS import. */
export async function readDataFile(file: { name: string; size: number; bytes: Uint8Array }, delimiter: DelimiterChoice = "auto", limits: ParseLimits = DEFAULT_LIMITS): Promise<ParseResult> {
  if (file.size === 0 || file.bytes.length === 0) return { ok: false, error: "This file is empty (0 bytes)." };
  if (file.size > limits.maxBytes) return { ok: false, error: `This file is ${fmtMb(file.size)}. The limit is ${fmtMb(limits.maxBytes)} so your browser stays responsive. Split it into smaller files or remove unused columns.` };
  const format = sniffFormat(file.bytes, file.name);
  if (format === "unsupported") {
    return { ok: false, error: `“${file.name}” isn't a supported spreadsheet. Use a .csv, .tsv, .xlsx or .xls file. If it's a different format (such as .numbers or .ods), export it as CSV or XLSX first.` };
  }
  if (format === "csv") {
    const decoded = decodeText(file.bytes);
    const parsed = parseCsvText(decoded.text, delimiter, limits);
    if (!parsed.ok) return parsed;
    const sizeError = checkSize(parsed.rows, limits);
    if (sizeError) return { ok: false, error: sizeError };
    return {
      ok: true,
      file: { fileName: file.name, fileSize: file.size, format, delimiter: parsed.delimiter, sheets: [{ name: "CSV", rows: parsed.rows, formulaCells: 0 }], warnings: [...(decoded.warning ? [decoded.warning] : []), ...parsed.warnings] },
    };
  }
  if (format === "xlsx") {
    // Inflate the archive under limits first, so a ZIP bomb is stopped before SheetJS expands it.
    try {
      inspectZip(file.bytes);
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
  const wb = await parseWorkbook(file.bytes, limits);
  if (!wb.ok) return wb;
  return { ok: true, file: { fileName: file.name, fileSize: file.size, format, sheets: wb.sheets, warnings: wb.warnings } };
}

/* ----------------------------------- Headers ---------------------------------- */

/** Builds unique, readable column labels; blank and repeated headers are flagged, never merged. */
export function buildColumns(headerCells: RawCell[], width: number): ColumnSource[] {
  const counts = new Map<string, number>();
  const cols: ColumnSource[] = [];
  for (let i = 0; i < width; i++) {
    const raw = headerCells[i];
    const original = raw === null || raw === undefined ? "" : String(raw);
    const base = original.replace(/\s+/g, " ").trim();
    let label = base || `Column ${i + 1}`;
    let headerIssue: ColumnSource["headerIssue"] = base ? undefined : "blank";
    const key = label.toLowerCase();
    const seen = counts.get(key) ?? 0;
    counts.set(key, seen + 1);
    if (seen > 0) {
      label = `${label} (${seen + 1})`;
      headerIssue = headerIssue ?? "duplicate";
    }
    cols.push({ id: `c${i}`, index: i, originalHeader: original, label, headerIssue });
  }
  // A generated "Column 3" may collide with a real header called "Column 3": make all labels unique.
  const used = new Set<string>();
  for (const c of cols) {
    let label = c.label;
    let n = 2;
    while (used.has(label.toLowerCase())) label = `${c.label} (${n++})`;
    used.add(label.toLowerCase());
    c.label = label;
  }
  return cols;
}

/**
 * Builds the working table from a sheet. `headerRow` is a 0-based row index
 * or null for "no header row". Rows above the header are skipped (and
 * counted). The returned rows are new arrays; the sheet is not modified.
 */
export function toTable(sheet: SourceSheet, headerRow: number | null): SourceTable {
  const width = maxWidth(sheet.rows);
  const header = headerRow === null ? [] : (sheet.rows[headerRow] ?? []);
  const columns = buildColumns(header, width);
  const start = headerRow === null ? 0 : headerRow + 1;
  const rows = sheet.rows.slice(start).map((r) => Array.from({ length: width }, (_, i) => (r[i] === undefined ? null : r[i]!)));
  return { sheetName: sheet.name, headerRow, columns, rows, skippedRows: headerRow === null ? 0 : headerRow };
}

/** Suggests the header row: the first of the first 20 rows that is mostly non-empty text. */
export function guessHeaderRow(sheet: SourceSheet): number | null {
  const width = maxWidth(sheet.rows);
  if (!width) return null;
  for (let i = 0; i < Math.min(20, sheet.rows.length); i++) {
    const row = sheet.rows[i]!;
    const filled = row.filter((c) => c !== null && String(c).trim() !== "");
    const textual = filled.filter((c) => typeof c === "string" && !/^[\d.,\-+/:\s%$€£]+$/.test(c));
    if (filled.length >= Math.max(1, Math.ceil(width * 0.5)) && textual.length >= Math.ceil(filled.length * 0.6)) return i;
  }
  return null;
}
