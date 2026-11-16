import type { InsightColumn } from "./insights";
import type { CellValue } from "./types";

const MAX_MEASURES = 8;
const EXCLUDED_ROLES = new Set(["id", "phone", "email", "url", "name"]);
export const numericMeasures = (columns: InsightColumn[]) =>
  columns
    .map((c, index) => ({ ...c, index }))
    .filter(
      (c) =>
        ["integer", "decimal"].includes(c.type) &&
        !EXCLUDED_ROLES.has(String(c.role)),
    );
export const segmentKey = (value: CellValue | undefined): string =>
  value === null || value === undefined || value === ""
    ? "missing"
    : JSON.stringify(value);

export function segmentOptions(rows: CellValue[][], index: number) {
  const options = new Map<
    string,
    { key: string; value: CellValue; count: number }
  >();
  for (const row of rows) {
    const value = row[index] ?? null;
    const key = segmentKey(value);
    const existing = options.get(key);
    if (existing) existing.count++;
    else options.set(key, { key, value, count: 1 });
  }
  return [...options.values()].sort(
    (a, b) => b.count - a.count || a.key.localeCompare(b.key),
  );
}

export function filterSegment(
  rows: CellValue[][],
  index: number,
  key: string,
): CellValue[][] {
  return index < 0 || key === "all"
    ? rows
    : rows.filter((row) => segmentKey(row[index]) === key);
}

function percentile(sorted: number[], fraction: number): number {
  const position = (sorted.length - 1) * fraction;
  const low = Math.floor(position);
  return (
    sorted[low]! +
    (sorted[Math.ceil(position)]! - sorted[low]!) * (position - low)
  );
}

export interface OutlierColumn {
  id: string;
  name: string;
  checkedValues: number;
  count: number;
  lower: number;
  upper: number;
  samples: Array<{ row: number; value: number }>;
}
export interface OutlierReview {
  checkedColumns: number;
  eligibleColumns: number;
  skippedSmallColumns: number;
  flaggedRows: number;
  columns: OutlierColumn[];
}

/** Deterministic 1.5 x IQR review signals, never edits or labels data as invalid. */
export function reviewOutliers(
  columns: InsightColumn[],
  rows: CellValue[][],
): OutlierReview {
  const eligible = numericMeasures(columns);
  const report: OutlierReview = {
    checkedColumns: 0,
    eligibleColumns: eligible.length,
    skippedSmallColumns: 0,
    flaggedRows: 0,
    columns: [],
  };
  const flagged = new Set<number>();
  for (const column of eligible.slice(0, MAX_MEASURES)) {
    const values = rows
      .map((r, row) => ({ value: r[column.index], row: row + 1 }))
      .filter(
        (v): v is { value: number; row: number } =>
          typeof v.value === "number" && Number.isFinite(v.value),
      );
    if (values.length < 8) {
      report.skippedSmallColumns++;
      continue;
    }
    report.checkedColumns++;
    const sorted = values.map((v) => v.value).sort((a, b) => a - b);
    const q1 = percentile(sorted, 0.25);
    const q3 = percentile(sorted, 0.75);
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;
    // An overflowed statistical boundary is inconclusive, not an outlier.
    if (!Number.isFinite(lower) || !Number.isFinite(upper)) continue;
    const outliers = values.filter(
      ({ value }) => value < lower || value > upper,
    );
    for (const v of outliers) flagged.add(v.row);
    if (outliers.length)
      report.columns.push({
        id: column.id,
        name: column.name,
        checkedValues: values.length,
        count: outliers.length,
        lower,
        upper,
        samples: outliers.slice(0, 3),
      });
  }
  report.flaggedRows = flagged.size;
  return report;
}
