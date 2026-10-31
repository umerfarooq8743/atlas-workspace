import { colName, normalizeRange, type Range } from "../domain/address";
import type { Engine } from "../domain/formula/evaluate";
import { DEFAULT_COL_WIDTH, DEFAULT_ROW_HEIGHT, getCell, isEmptyCell, styleOf, type Sheet, type Workbook } from "../domain/model";
import { setColWidth, setRowHeight } from "../domain/ops";
import { displayValue, isError, valueText } from "../domain/values";

/* Browser-side helpers for sizing and clipboard text. Canvas measuring falls back to an estimate. */

let ctx: CanvasRenderingContext2D | null | undefined;
export function textWidth(text: string, bold = false): number {
  if (ctx === undefined) {
    try {
      ctx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
    } catch {
      ctx = null;
    }
  }
  if (!ctx) return text.length * 7.5;
  ctx.font = `${bold ? "700" : "400"} 13px ui-sans-serif, system-ui, sans-serif`;
  return ctx.measureText(text).width;
}

/** Width that fits the longest displayed value in a column (samples up to 5,000 cells). */
export function autoFitWidth(wb: Workbook, s: number, col: number, engine: Engine): number {
  const sheet = wb.sheets[s]!;
  let max = 0;
  let n = 0;
  for (const rk of Object.keys(sheet.cells)) {
    const cell = sheet.cells[rk]![col];
    if (!cell || isEmptyCell(cell)) continue;
    const style = styleOf(wb, cell);
    const text = displayValue(engine.value(s, Number(rk), col), style);
    for (const line of text.split("\n")) max = Math.max(max, textWidth(line, style.bold));
    if (++n > 5000) break;
  }
  return Math.round(Math.max(40, Math.min(600, max + 18)));
}

/** Grows rows that contain wrapped text so it can be read (never shrinks below the default). */
export function fitWrappedRows(wb: Workbook, s: number, rows: number[], engine: Engine): Workbook {
  let next = wb;
  const sheet = wb.sheets[s]!;
  for (const r of rows.slice(0, 2000)) {
    let lines = 1;
    const rowCells = sheet.cells[r];
    if (!rowCells) continue;
    for (const [ck, cell] of Object.entries(rowCells)) {
      const style = styleOf(wb, cell);
      if (!style.wrap) continue;
      const c = Number(ck);
      const width = (sheet.colWidths[c] ?? DEFAULT_COL_WIDTH) - 14;
      const text = displayValue(engine.value(s, r, c), style);
      const count = text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(textWidth(line, style.bold) / Math.max(20, width))), 0);
      lines = Math.max(lines, count);
    }
    const height = Math.max(DEFAULT_ROW_HEIGHT, Math.min(400, lines * 18 + 6));
    if ((sheet.rowHeights[r] ?? DEFAULT_ROW_HEIGHT) !== height) next = setRowHeight(next, s, [r], height);
  }
  return next;
}

/** Tab-separated text of a range, quoting values with tabs, newlines or quotes (what spreadsheets expect). */
export function rangeToTsv(wb: Workbook, s: number, range: Range, engine: Engine, hiddenRows: Set<number> = new Set()): string {
  const r = normalizeRange(range);
  const sheet: Sheet = wb.sheets[s]!;
  const hiddenCols = new Set(sheet.hiddenCols);
  const lines: string[] = [];
  for (let row = r.r0; row <= r.r1; row++) {
    if (hiddenRows.has(row)) continue;
    const fields: string[] = [];
    for (let col = r.c0; col <= r.c1; col++) {
      if (hiddenCols.has(col)) continue;
      const cell = getCell(sheet, row, col);
      const v = cell ? engine.value(s, row, col) : null;
      const t = isError(v) ? v.error : valueText(v, styleOf(wb, cell));
      fields.push(/[\t\n\r"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
    }
    lines.push(fields.join("\t"));
  }
  return lines.join("\n");
}

export function describeRange(r: Range): string {
  const n = normalizeRange(r);
  return n.r0 === n.r1 && n.c0 === n.c1 ? `${colName(n.c0)}${n.r0 + 1}` : `${colName(n.c0)}${n.r0 + 1}:${colName(n.c1)}${n.r1 + 1}`;
}

export { setColWidth };
