/*
 * A1-style addresses. Rows and columns are 0-based internally and shown
 * 1-based / lettered to people: (row 0, col 0) is "A1".
 */

export const MAX_ROWS = 1_048_576;
export const MAX_COLS = 16_384;

export interface CellAddress {
  row: number;
  col: number;
}

export interface CellRef extends CellAddress {
  absRow: boolean;
  absCol: boolean;
}

export interface Range {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

/** 0 → "A", 25 → "Z", 26 → "AA". */
export function colName(col: number): string {
  let n = col + 1;
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** "A" → 0, "AA" → 26. Returns -1 for invalid input. */
export function colIndex(name: string): number {
  if (!/^[A-Za-z]{1,3}$/.test(name)) return -1;
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1 < MAX_COLS ? n - 1 : -1;
}

export function addressName(a: CellAddress): string {
  return `${colName(a.col)}${a.row + 1}`;
}

const REF_RE = /^(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})$/;

export function parseRef(text: string): CellRef | null {
  const m = REF_RE.exec(text.trim());
  if (!m) return null;
  const col = colIndex(m[2]!);
  const row = Number(m[4]) - 1;
  if (col < 0 || row < 0 || row >= MAX_ROWS) return null;
  return { row, col, absCol: m[1] === "$", absRow: m[3] === "$" };
}

export function refName(r: CellRef): string {
  return `${r.absCol ? "$" : ""}${colName(r.col)}${r.absRow ? "$" : ""}${r.row + 1}`;
}

export function normalizeRange(r: Range): Range {
  return { r0: Math.min(r.r0, r.r1), c0: Math.min(r.c0, r.c1), r1: Math.max(r.r0, r.r1), c1: Math.max(r.c0, r.c1) };
}

/** "B2:A1" → range; also accepts a single cell "C3". */
export function parseRange(text: string): Range | null {
  const [a, b, extra] = text.trim().split(":");
  if (extra !== undefined || !a) return null;
  const s = parseRef(a);
  const e = b === undefined ? s : parseRef(b);
  if (!s || !e) return null;
  return normalizeRange({ r0: s.row, c0: s.col, r1: e.row, c1: e.col });
}

export function rangeName(r: Range): string {
  const n = normalizeRange(r);
  const a = addressName({ row: n.r0, col: n.c0 });
  const b = addressName({ row: n.r1, col: n.c1 });
  return a === b ? a : `${a}:${b}`;
}

export function rangeSize(r: Range): { rows: number; cols: number; cells: number } {
  const n = normalizeRange(r);
  const rows = n.r1 - n.r0 + 1;
  const cols = n.c1 - n.c0 + 1;
  return { rows, cols, cells: rows * cols };
}

export function inRange(r: Range, row: number, col: number): boolean {
  return row >= r.r0 && row <= r.r1 && col >= r.c0 && col <= r.c1;
}

/** Sheet names that must be quoted in formulas: anything but letters, digits and underscores, or starting with a digit. */
export function quoteSheetName(name: string): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !/^[A-Za-z]{1,3}\d+$/.test(name) ? name : `'${name.replace(/'/g, "''")}'`;
}
