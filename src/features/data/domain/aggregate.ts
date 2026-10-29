import type { CellValue, ColumnType } from "./types";
import { displayValue } from "./values";

/*
 * Aggregations for the Analyze step. Every figure is computed from the
 * cleaned rows passed in; nothing is estimated or invented. Invalid and
 * empty values are excluded from numeric measures and reported.
 */

export type Aggregation = "count" | "sum" | "avg" | "min" | "max";
export type DateBucket = "day" | "month" | "year";

export interface Group {
  key: string;
  label: string;
  value: number;
  /** Rows in the group. */
  rows: number;
  /** Rows whose measure value was empty or not numeric (excluded from sum/avg/min/max). */
  skipped: number;
}

export interface GroupResult {
  groups: Group[];
  /** Number of distinct groups before folding into "Other". */
  totalGroups: number;
  /** Rows whose dimension value was empty. */
  blankDimension: number;
  /** True when the measure had no usable numbers at all. */
  noNumericValues: boolean;
}

const MISSING_KEY = "\u0000missing";

export function bucketDate(iso: string, bucket: DateBucket): string {
  if (bucket === "year") return iso.slice(0, 4);
  if (bucket === "month") return iso.slice(0, 7);
  return iso.slice(0, 10);
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function bucketLabel(key: string, bucket: DateBucket): string {
  if (bucket === "month" && /^\d{4}-\d{2}$/.test(key)) return `${MONTH_NAMES[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`;
  return key;
}

/**
 * Groups rows by a dimension column and aggregates a measure.
 * - Categorical dimensions are sorted by value (largest first) and, beyond
 *   `topN`, folded into "Other" so the chart stays readable.
 * - Date dimensions are bucketed (day/month/year) and kept in time order;
 *   they are never folded.
 */
export function groupBy(
  rows: CellValue[][],
  dim: { index: number; type: ColumnType },
  measure: { aggregation: Aggregation; index?: number },
  options: { topN?: number; dateBucket?: DateBucket; includeBlank?: boolean } = {},
): GroupResult {
  const isDate = dim.type === "date";
  const bucket = options.dateBucket ?? "month";
  const acc = new Map<string, { label: string; rows: number; sum: number; n: number; min: number; max: number; skipped: number }>();
  let blankDimension = 0;
  let numericSeen = 0;
  for (const row of rows) {
    const d = row[dim.index] ?? null;
    let key: string;
    let label: string;
    if (d === null || d === "") {
      blankDimension++;
      if (!options.includeBlank) continue;
      key = MISSING_KEY;
      label = "(blank)";
    } else if (isDate && typeof d === "string") {
      key = bucketDate(d, bucket);
      label = bucketLabel(key, bucket);
    } else {
      key = typeof d === "string" ? d.trim().toLowerCase() : String(d);
      label = displayValue(d);
    }
    const g = acc.get(key) ?? { label, rows: 0, sum: 0, n: 0, min: Infinity, max: -Infinity, skipped: 0 };
    g.rows++;
    if (measure.aggregation !== "count") {
      const v = measure.index === undefined ? null : row[measure.index];
      if (typeof v === "number" && Number.isFinite(v)) {
        g.sum += v;
        g.n++;
        g.min = Math.min(g.min, v);
        g.max = Math.max(g.max, v);
        numericSeen++;
      } else g.skipped++;
    }
    acc.set(key, g);
  }
  const valueOf = (g: { rows: number; sum: number; n: number; min: number; max: number }) => {
    switch (measure.aggregation) {
      case "count":
        return g.rows;
      case "sum":
        return g.sum;
      case "avg":
        return g.n ? g.sum / g.n : 0;
      case "min":
        return g.n ? g.min : 0;
      case "max":
        return g.n ? g.max : 0;
    }
  };
  let groups: Group[] = [...acc].map(([key, g]) => ({ key, label: g.label, value: valueOf(g), rows: g.rows, skipped: g.skipped }));
  // Groups with no numeric values have no meaningful average/min/max.
  if (measure.aggregation !== "count" && measure.aggregation !== "sum") groups = groups.filter((g) => g.rows > g.skipped);
  const totalGroups = groups.length;
  if (isDate) {
    groups.sort((a, b) => a.key.localeCompare(b.key));
  } else {
    groups.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    const topN = options.topN ?? 12;
    if (groups.length > topN) {
      const rest = groups.slice(topN - 1);
      const other = rest.reduce(
        (o, g) => ({ rows: o.rows + g.rows, skipped: o.skipped + g.skipped, value: o.value + (measure.aggregation === "count" || measure.aggregation === "sum" ? g.value : 0) }),
        { rows: 0, skipped: 0, value: 0 },
      );
      groups = groups.slice(0, topN - 1);
      // "Other" is only meaningful for additive measures.
      if (measure.aggregation === "count" || measure.aggregation === "sum") groups.push({ key: "\u0000other", label: `Other (${rest.length})`, value: other.value, rows: other.rows, skipped: other.skipped });
    }
  }
  return { groups, totalGroups, blankDimension, noNumericValues: measure.aggregation !== "count" && numericSeen === 0 };
}

export interface Bin {
  from: number;
  to: number;
  count: number;
  label: string;
}

function niceStep(range: number, target: number): number {
  const raw = range / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return nice * mag;
}

const fmt = (n: number) => Number(n.toPrecision(6)).toLocaleString("en-US", { maximumFractionDigits: 4 });

/** Histogram with "nice" bin edges; the last bin includes its upper edge. */
export function histogram(values: number[], targetBins = 10): Bin[] {
  const nums = values.filter((v) => Number.isFinite(v));
  if (!nums.length) return [];
  // Loops, not Math.min(...nums): spreading 100k values can overflow the call stack.
  let min = Infinity;
  let max = -Infinity;
  for (const v of nums) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === max) return [{ from: min, to: max, count: nums.length, label: fmt(min) }];
  const step = niceStep(max - min, targetBins);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;
  const n = Math.max(1, Math.round((max - min) / step));
  const bins: Bin[] = Array.from({ length: n }, (_, i) => {
    const from = min + i * step;
    const to = from + step;
    return { from, to, count: 0, label: `${fmt(from)}–${fmt(to)}` };
  });
  for (const v of nums) {
    const i = Math.min(n - 1, Math.floor((v - min) / step));
    bins[i]!.count++;
  }
  return bins;
}

/** Keeps rows whose column value (in display form) is in the allowed set. */
export function filterRows(rows: CellValue[][], filters: Array<{ index: number; values: string[] }>): CellValue[][] {
  const active = filters.filter((f) => f.values.length);
  if (!active.length) return rows;
  const sets = active.map((f) => ({ index: f.index, set: new Set(f.values) }));
  return rows.filter((r) => sets.every((f) => f.set.has(displayValue(r[f.index] ?? null))));
}

export type ChartKind = "bar" | "donut" | "line" | "histogram";

/** Suggests chart forms for a dimension, best first. */
export function recommendCharts(type: ColumnType, distinct: number): ChartKind[] {
  if (type === "date") return ["line", "bar"];
  if (type === "integer" || type === "decimal") return distinct <= 12 ? ["bar", "histogram"] : ["histogram", "bar"];
  if (type === "boolean") return ["donut", "bar"];
  return distinct <= 6 ? ["bar", "donut"] : ["bar"];
}

export function numericSummary(values: CellValue[]): { count: number; min: number; max: number; mean: number; sum: number } | null {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!nums.length) return null;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const v of nums) {
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { count: nums.length, min, max, mean: sum / nums.length, sum };
}
