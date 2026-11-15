import { createId } from "@/lib/id";
import type { Range } from "./address";

/*
 * The workbook model: stable, plain JSON so it can be stored in IndexedDB,
 * backed up, versioned and validated.
 *
 * - Cells are sparse and grouped by row: `sheet.cells[row][col]`. Editing a
 *   cell copies only its row object, so undo history shares everything else.
 * - A cell holds a constant (`v`) or a formula (`f`, without the "="),
 *   never both. Formula results are computed, not stored, except `c`: the
 *   value an imported file had cached for a formula Toolnest can't evaluate.
 * - Styles live in a workbook-level table and cells refer to them by index,
 *   which keeps large formatted sheets small.
 * - Dates are numbers (days since 1899-12-30, like spreadsheets) shown with
 *   a date number format.
 */

export const WORKBOOK_SCHEMA_VERSION = 1;

export type Scalar = string | number | boolean;

export interface Cell {
  /** Constant value. */
  v?: Scalar;
  /** Formula text without the leading "=". */
  f?: string;
  /** Cached result from an imported file, used when Toolnest can't evaluate `f`. */
  c?: Scalar;
  /** Index into `workbook.styles`. */
  s?: number;
}

export type NumberFormat = "general" | "number" | "currency" | "percent" | "date" | "datetime" | "text";

export interface Style {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  /** CSS hex colour, e.g. "#1f2937". */
  color?: string;
  fill?: string;
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  wrap?: boolean;
  border?: { top?: boolean; right?: boolean; bottom?: boolean; left?: boolean };
  numFmt?: NumberFormat;
  /** Decimal places for number/currency/percent. */
  decimals?: number;
  /** Currency symbol, e.g. "$", "€", "Rs". */
  currency?: string;
  /** Thousands separator for "number". */
  thousands?: boolean;
}

export type FilterRule = { kind: "values"; values: string[] } | { kind: "blank" } | { kind: "nonblank" } | { kind: "type"; type: "number" | "text" | "boolean" | "date" };

export interface SheetFilter {
  /** Header row is `range.r0`; rows below it are filtered. */
  range: Range;
  /** Keyed by absolute column index. */
  rules: Record<string, FilterRule>;
}

export interface Chart {
  id: string;
  type: "bar" | "column" | "line" | "donut";
  /** A1 range on this sheet, e.g. "A1:B12". First column = labels, second = values. */
  range: string;
  title: string;
}

export interface Sheet {
  id: string;
  name: string;
  /** Rows and columns shown in the grid (it grows as you type or paste). */
  rowCount: number;
  colCount: number;
  cells: Record<string, Record<string, Cell>>;
  /** Pixel widths of columns that differ from the default. */
  colWidths: Record<string, number>;
  /** Pixel heights of rows that differ from the default. */
  rowHeights: Record<string, number>;
  hiddenCols: number[];
  frozenRows: number;
  frozenCols: number;
  filter: SheetFilter | null;
  charts: Chart[];
}

export interface Workbook {
  sheets: Sheet[];
  styles: Style[];
  activeSheet: number;
}

export const DEFAULT_COL_WIDTH = 100;
export const DEFAULT_ROW_HEIGHT = 24;

/** Practical limits for a browser workbook. Exceeding them is an error, never a silent cut. */
export const SHEET_LIMITS = {
  maxRows: 100_000,
  maxCols: 500,
  /** Non-empty cells across the workbook. */
  maxCells: 500_000,
  maxSheets: 50,
  maxCellChars: 32_767,
} as const;

export function createSheet(name: string, rowCount = 100, colCount = 26): Sheet {
  return { id: createId("sheet"), name, rowCount, colCount, cells: {}, colWidths: {}, rowHeights: {}, hiddenCols: [], frozenRows: 0, frozenCols: 0, filter: null, charts: [] };
}

export function createWorkbook(): Workbook {
  return { sheets: [createSheet("Sheet1")], styles: [{}], activeSheet: 0 };
}

export function getCell(sheet: Sheet, row: number, col: number): Cell | undefined {
  return sheet.cells[row]?.[col];
}

/** No value and no formula (a cell may still carry a style). */
export function isEmptyCell(cell: Cell | undefined): boolean {
  return !cell || (cell.f === undefined && (cell.v === undefined || cell.v === ""));
}

/** Returns a new sheet with the cell replaced (or removed when `cell` has no content and no style). */
export function withCell(sheet: Sheet, row: number, col: number, cell: Cell | undefined): Sheet {
  const rowCells = { ...(sheet.cells[row] ?? {}) };
  const keep = cell && (cell.v !== undefined || cell.f !== undefined || (cell.s !== undefined && cell.s !== 0));
  if (keep) rowCells[col] = cell;
  else delete rowCells[col];
  const cells = { ...sheet.cells };
  if (Object.keys(rowCells).length) cells[row] = rowCells;
  else delete cells[row];
  return { ...sheet, cells, rowCount: Math.max(sheet.rowCount, row + 1), colCount: Math.max(sheet.colCount, col + 1) };
}

/** Iterates non-empty cells in row-major order. */
export function* eachCell(sheet: Sheet): Generator<[number, number, Cell]> {
  const rows = Object.keys(sheet.cells)
    .map(Number)
    .sort((a, b) => a - b);
  for (const r of rows) {
    const rowCells = sheet.cells[r]!;
    const cols = Object.keys(rowCells)
      .map(Number)
      .sort((a, b) => a - b);
    for (const c of cols) yield [r, c, rowCells[c]!];
  }
}

export function countCells(wb: Workbook): number {
  let n = 0;
  for (const s of wb.sheets) for (const r of Object.values(s.cells)) n += Object.keys(r).length;
  return n;
}

/** The bounding range of non-empty cells, or null for an empty sheet. */
export function usedRange(sheet: Sheet): Range | null {
  let r0 = Infinity;
  let c0 = Infinity;
  let r1 = -1;
  let c1 = -1;
  for (const [rk, row] of Object.entries(sheet.cells)) {
    const r = Number(rk);
    for (const [ck, cell] of Object.entries(row)) {
      if (cell.v === undefined && cell.f === undefined) continue;
      const c = Number(ck);
      if (r < r0) r0 = r;
      if (r > r1) r1 = r;
      if (c < c0) c0 = c;
      if (c > c1) c1 = c;
    }
  }
  return r1 < 0 ? null : { r0, c0, r1, c1 };
}

/* --------------------------------- Styles --------------------------------- */

const styleKey = (s: Style) => JSON.stringify(Object.keys(s).sort().map((k) => [k, s[k as keyof Style]]));

/** Returns the index of `style` in the table, adding it when new. Index 0 is always the empty style. */
export function internStyle(wb: Workbook, style: Style): { wb: Workbook; index: number } {
  const clean: Style = {};
  for (const [k, v] of Object.entries(style)) {
    if (v === undefined || v === false || v === null) continue;
    if (k === "border" && v && typeof v === "object" && !Object.values(v).some(Boolean)) continue;
    if (k === "numFmt" && v === "general") continue;
    (clean as Record<string, unknown>)[k] = v;
  }
  const key = styleKey(clean);
  const found = wb.styles.findIndex((s) => styleKey(s) === key);
  if (found >= 0) return { wb, index: found };
  return { wb: { ...wb, styles: [...wb.styles, clean] }, index: wb.styles.length };
}

export function styleOf(wb: Workbook, cell: Cell | undefined): Style {
  return (cell?.s !== undefined && wb.styles[cell.s]) || {};
}

export function uniqueSheetName(wb: Workbook, base: string): string {
  const taken = new Set(wb.sheets.map((s) => s.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, 27)} (${n})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/** Sheet names: 1–31 characters, none of : \ / ? * [ ], unique (case-insensitive). */
export function validateSheetName(wb: Workbook, name: string, exceptIndex = -1): string | null {
  const n = name.trim();
  if (!n) return "Enter a sheet name.";
  if (n.length > 31) return "Sheet names can be at most 31 characters.";
  if (/[:\\/?*[\]]/.test(n)) return "Sheet names can't contain : \\ / ? * [ or ].";
  if (/^'|'$/.test(n)) return "Sheet names can't start or end with an apostrophe.";
  if (wb.sheets.some((s, i) => i !== exceptIndex && s.name.toLowerCase() === n.toLowerCase())) return `A sheet called “${n}” already exists.`;
  return null;
}
