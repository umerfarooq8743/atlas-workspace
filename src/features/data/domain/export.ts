import type { CellIssue } from "./transform";
import type { CellValue, ColumnType } from "./types";

/*
 * Exports for cleaned datasets.
 *
 * CSV formula injection: spreadsheet apps execute text cells that start
 * with = + - @ (and tab/CR) as formulas. With `protectFormulas` (the
 * default) such TEXT values are prefixed with an apostrophe, the approach
 * recommended by OWASP. Numbers are never changed (−5 stays −5). The
 * trade-off: a text value like "-urgent" is exported as "'-urgent"; turn
 * protection off only for files that will never be opened in a spreadsheet.
 * XLSX exports write such values as text cells, which are never evaluated,
 * so they need no prefix. Saved datasets are never modified by exporting.
 */

export interface ExportColumn {
  name: string;
  type: ColumnType;
}

const FORMULA_START = /^[=+\-@\t\r]/;

export function protectFormula(text: string): string {
  return FORMULA_START.test(text) ? `'${text}` : text;
}

function csvField(v: CellValue, delimiter: string, protect: boolean): string {
  if (v === null) return "";
  let text: string;
  if (typeof v === "boolean") text = v ? "TRUE" : "FALSE";
  else if (typeof v === "number") text = String(v);
  else text = protect ? protectFormula(v) : v;
  return /["\r\n]/.test(text) || text.includes(delimiter) || /^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(columns: ExportColumn[], rows: CellValue[][], options: { delimiter?: string; bom?: boolean; protectFormulas?: boolean } = {}): string {
  const d = options.delimiter ?? ",";
  const protect = options.protectFormulas ?? true;
  const lines = [columns.map((c) => csvField(c.name, d, protect)).join(d), ...rows.map((r) => r.map((v) => csvField(v, d, protect)).join(d))];
  return `${options.bom ? "﻿" : ""}${lines.join("\r\n")}`;
}

export function toJsonRecords(columns: ExportColumn[], rows: CellValue[][]): Array<Record<string, CellValue>> {
  return rows.map((r) => Object.fromEntries(columns.map((c, i) => [c.name, r[i] ?? null])));
}

export function toJson(columns: ExportColumn[], rows: CellValue[][]): string {
  return JSON.stringify(toJsonRecords(columns, rows), null, 2);
}

/** XLSX workbook (SheetJS, loaded on demand). Numbers, booleans and dates keep their types. */
export async function toXlsx(columns: ExportColumn[], rows: CellValue[][], sheetName = "Data"): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const aoa: unknown[][] = [
    columns.map((c) => c.name),
    ...rows.map((r) =>
      r.map((v, i) => {
        if (v === null) return null;
        if (columns[i]?.type === "date" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
          const [y, m, d] = v.split("-").map(Number);
          // SheetJS writes Date objects using the local calendar date.
          return new Date(y!, m! - 1, d!);
        }
        return v;
      }),
    ),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa, { cellDates: true, dateNF: "yyyy-mm-dd" });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName(sheetName));
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
  return new Uint8Array(out);
}

/** Excel sheet names: max 31 chars, none of : \ / ? * [ ] */
export function safeSheetName(name: string): string {
  const s = name.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31);
  return s || "Data";
}

/**
 * Validation report. `firstDataRow` is the 1-based row number of the first
 * data row in the original file (2 when the header is on row 1).
 */
export function errorReportCsv(issues: CellIssue[], firstDataRow = 2): string {
  return toCsv(
    [
      { name: "Row in file", type: "integer" },
      { name: "Column", type: "text" },
      { name: "Value", type: "text" },
      { name: "Problem", type: "text" },
    ],
    issues.map((i) => [i.source + firstDataRow, i.column, i.value, i.problem]),
    { bom: true },
  );
}
