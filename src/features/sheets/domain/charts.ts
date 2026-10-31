import { parseRange } from "./address";
import type { Engine } from "./formula/evaluate";
import { styleOf, type Workbook } from "./model";
import { displayValue, isError } from "./values";

/*
 * Chart data from a range: first column = labels, second column = values.
 * A first row with a text value cell is treated as the header (series name).
 * Rows whose value isn't a number are skipped and counted, never guessed.
 */

export interface ChartData {
  data: Array<{ label: string; value: number }>;
  valueLabel: string;
  skipped: number;
  /** Donut charts need non-negative parts. */
  hasNegative: boolean;
}

export const MAX_CHART_POINTS = 200;

export function chartData(wb: Workbook, s: number, range: string, engine: Engine): ChartData | null {
  const r = parseRange(range);
  if (!r || r.c1 - r.c0 < 1) return null;
  const sheet = wb.sheets[s]!;
  let start = r.r0;
  let valueLabel = "Value";
  const headerValue = engine.value(s, r.r0, r.c0 + 1);
  if (typeof headerValue === "string" && headerValue.trim()) {
    valueLabel = headerValue;
    start++;
  }
  const data: ChartData["data"] = [];
  let skipped = 0;
  const last = Math.min(r.r1, sheet.rowCount - 1);
  for (let row = start; row <= last; row++) {
    const v = engine.value(s, row, r.c0 + 1);
    const l = engine.value(s, row, r.c0);
    if ((v === null || v === "") && (l === null || l === "")) continue;
    if (typeof v !== "number" || isError(v)) {
      skipped++;
      continue;
    }
    const label = l === null ? `Row ${row + 1}` : displayValue(l, styleOf(wb, sheet.cells[row]?.[r.c0]));
    data.push({ label, value: v });
    if (data.length >= MAX_CHART_POINTS) break;
  }
  return { data, valueLabel, skipped, hasNegative: data.some((d) => d.value < 0) };
}
