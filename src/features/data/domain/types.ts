/*
 * Shared types for Smart Data Import & Insights. Everything in domain/ is
 * plain TypeScript (no React) so it can be unit tested directly.
 */

/** A raw value as it came out of the file. CSV values are always strings. */
export type RawCell = string | number | boolean | null;

/** A cleaned, typed value. Dates are ISO strings (YYYY-MM-DD or full ISO). */
export type CellValue = string | number | boolean | null;

export type ColumnType = "text" | "integer" | "decimal" | "date" | "boolean" | "categorical" | "mixed";

/** How to read day/month order in dates such as 03/04/2026. */
export type DateOrder = "auto" | "DMY" | "MDY" | "YMD";

export type SemanticRole = "id" | "name" | "email" | "phone" | "date" | "status" | "category" | "amount" | "quantity" | "location" | "url" | "text" | "none";

/** A sheet (or the single "sheet" of a CSV) after reading, before header selection. */
export interface SourceSheet {
  name: string;
  rows: RawCell[][];
  /** Number of formula cells whose cached values were used (never executed). */
  formulaCells: number;
}

export interface SourceFile {
  fileName: string;
  fileSize: number;
  format: "csv" | "xlsx" | "xls";
  /** CSV only. */
  delimiter?: string;
  sheets: SourceSheet[];
  warnings: string[];
}

export interface ColumnSource {
  /** Stable internal id ("c0", "c1"…), independent of the visible header. */
  id: string;
  index: number;
  /** Header exactly as it appeared in the file ("" if blank). */
  originalHeader: string;
  /** Unique, readable label derived from the header. */
  label: string;
  headerIssue?: "blank" | "duplicate";
}

/** A table after choosing the sheet and header row. Source data is never mutated. */
export interface SourceTable {
  sheetName: string;
  headerRow: number | null;
  columns: ColumnSource[];
  rows: RawCell[][];
  /** Rows skipped above the header row. */
  skippedRows: number;
}

export interface ParseLimits {
  maxBytes: number;
  maxRows: number;
  maxColumns: number;
  maxCells: number;
}

export const DEFAULT_LIMITS: ParseLimits = {
  maxBytes: 25 * 1024 * 1024,
  maxRows: 100_000,
  maxColumns: 500,
  maxCells: 2_000_000,
};
