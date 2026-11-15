import Papa from "papaparse";
import { protectFormula } from "@/features/data/domain/export";

/* CSV parsing, validation and cleanup, shared by the CSV viewer tool. */

export interface CsvTable {
  header: string[];
  rows: string[][];
  delimiter: string;
  issues: string[];
}

export function parseCsv(text: string, delimiter: "auto" | "," | ";" | "\t" | "|" = "auto", hasHeader = true): CsvTable {
  const res = Papa.parse<string[]>(text.replace(/^﻿/, ""), { delimiter: delimiter === "auto" ? "" : delimiter, skipEmptyLines: "greedy" });
  const data = res.data;
  const issues = res.errors.slice(0, 20).map((e) => `Row ${(e.row ?? 0) + 1}: ${e.message}`);
  if (data.length === 0) return { header: [], rows: [], delimiter: res.meta.delimiter, issues };
  const width = data.reduce((max, row) => Math.max(max, row.length), 0);
  const header = hasHeader ? data[0]!.map((h, i) => h.trim() || `Column ${i + 1}`) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
  while (header.length < width) header.push(`Column ${header.length + 1}`);
  const rows = (hasHeader ? data.slice(1) : data).map((r) => (r.length < width ? [...r, ...Array<string>(width - r.length).fill("")] : r));
  const expected = (hasHeader ? data[0]!.length : width);
  data.slice(hasHeader ? 1 : 0).forEach((r, i) => {
    if (r.length !== expected && issues.length < 50) issues.push(`Row ${i + (hasHeader ? 2 : 1)} has ${r.length} fields; expected ${expected}.`);
  });
  const seen = new Map<string, number>();
  header.forEach((h) => seen.set(h, (seen.get(h) ?? 0) + 1));
  for (const [h, count] of seen) if (count > 1) issues.push(`Duplicate column name “${h}”.`);
  return { header, rows, delimiter: res.meta.delimiter, issues };
}

export interface CleanCsvOptions {
  trimCells: boolean;
  removeEmptyRows: boolean;
  removeDuplicateRows: boolean;
  removeEmptyColumns: boolean;
}

export function cleanCsv(t: CsvTable, o: CleanCsvOptions): { table: CsvTable; removedRows: number; removedColumns: number } {
  let header = [...t.header];
  let rows = t.rows.map((r) => (o.trimCells ? r.map((c) => c.trim()) : [...r]));
  if (o.trimCells) header = header.map((h) => h.trim());
  const before = rows.length;
  if (o.removeEmptyRows) rows = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (o.removeDuplicateRows) {
    const seen = new Set<string>();
    rows = rows.filter((r) => {
      const k = JSON.stringify(r);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  let removedColumns = 0;
  if (o.removeEmptyColumns) {
    const keep = header.map((_, i) => rows.some((r) => (r[i] ?? "").trim() !== ""));
    removedColumns = keep.filter((k) => !k).length;
    header = header.filter((_, i) => keep[i]);
    rows = rows.map((r) => r.filter((_, i) => keep[i]));
  }
  return { table: { ...t, header, rows }, removedRows: before - rows.length, removedColumns };
}

export function toCsv(t: CsvTable, delimiter = ","): string {
  return Papa.unparse({ fields: t.header.map(protectFormula), data: t.rows.map((row) => row.map(protectFormula)) }, { delimiter });
}

/** Very small type guess per column, used for display and sorting. */
export function columnType(values: string[]): "number" | "date" | "boolean" | "text" | "empty" {
  const v = values.map((x) => x.trim()).filter(Boolean);
  if (v.length === 0) return "empty";
  if (v.every((x) => /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(x))) return "number";
  if (v.every((x) => /^(true|false|yes|no)$/i.test(x))) return "boolean";
  if (v.every((x) => /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?/.test(x) && !Number.isNaN(Date.parse(x)))) return "date";
  return "text";
}

export function sortRows(rows: string[][], col: number, dir: "asc" | "desc", type: ReturnType<typeof columnType>): string[][] {
  const num = (s: string) => Number(s.replace(/,/g, ""));
  const k = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[col] ?? "";
    const y = b[col] ?? "";
    if (type === "number") return (num(x) - num(y)) * k || 0;
    return x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" }) * k;
  });
}
