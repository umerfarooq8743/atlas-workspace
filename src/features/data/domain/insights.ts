import { groupBy, histogram, numericSummary, type Aggregation, type DateBucket, type GroupResult } from "./aggregate";
import type { CellValue, ColumnType, SemanticRole } from "./types";
import { displayValue } from "./values";

/*
 * Automatic chart suggestions ("auto insights").
 *
 * Looks at each column's type, role, cardinality and completeness and
 * proposes the charts most likely to be useful, ranked by a transparent
 * score. Every suggestion carries a plain-language reason, and every
 * finding sentence is computed from the data: nothing is estimated and no
 * causal claim is made.
 */

export interface InsightColumn {
  id: string;
  name: string;
  type: ColumnType;
  role: SemanticRole | string;
}

export type InsightKind = "bar" | "donut" | "line" | "histogram";

export interface ChartSpec {
  id: string;
  kind: InsightKind;
  title: string;
  /** Why this chart was suggested, in plain language. */
  reason: string;
  dimIndex: number;
  measureIndex?: number;
  aggregation: Aggregation;
  bucket?: DateBucket;
  score: number;
}

export interface ColumnAssessment {
  index: number;
  id: string;
  name: string;
  /** How the column can be used in charts. */
  use: "dimension" | "measure" | "date" | "skip";
  /** Shown to the user, e.g. "Unique for almost every row (likely an identifier)". */
  note: string;
  distinct: number;
  filledShare: number;
}

const ID_ROLES = new Set(["id", "email", "phone", "url", "name"]);
const AMOUNT_ROLES = new Set(["amount", "quantity"]);
const isNumeric = (t: ColumnType) => t === "integer" || t === "decimal";

/** Decides how each column can be charted, with a reason the user can read. */
export function assessColumns(columns: InsightColumn[], rows: CellValue[][]): ColumnAssessment[] {
  return columns.map((c, index) => {
    const values = rows.map((r) => r[index] ?? null).filter((v) => v !== null && v !== "");
    const distinct = new Set(values.map((v) => displayValue(v).toLowerCase())).size;
    const filledShare = rows.length ? values.length / rows.length : 0;
    const base = { index, id: c.id, name: c.name, distinct, filledShare };
    if (!values.length) return { ...base, use: "skip", note: "Empty, so there is nothing to chart." };
    if (ID_ROLES.has(String(c.role)) && !(isNumeric(c.type) && AMOUNT_ROLES.has(String(c.role)))) {
      return { ...base, use: "skip", note: `Looks like ${c.role === "name" ? "a name" : `an ${c.role === "id" ? "identifier" : c.role}`}; charting it would show one bar per row.` };
    }
    if (c.type === "date") return { ...base, use: "date", note: "Dates: good for trends over time." };
    if (isNumeric(c.type)) {
      if (distinct === 1) return { ...base, use: "skip", note: "Every value is the same." };
      return { ...base, use: "measure", note: "Numbers: can be totalled, averaged or shown as a distribution." };
    }
    if (c.type === "boolean") return { ...base, use: "dimension", note: "Yes/No values: good for a share-of-total chart." };
    if (distinct === 1) return { ...base, use: "skip", note: "Every value is the same." };
    if (values.length >= 10 && distinct / values.length > 0.9) return { ...base, use: "skip", note: "Almost every row is different (likely free text or an identifier)." };
    if (distinct > 50) return { ...base, use: "skip", note: `${distinct} different values: too many to compare in one chart.` };
    return { ...base, use: "dimension", note: `${distinct} groups: good for comparing categories.` };
  });
}

/**
 * Suggests up to `limit` charts. Score (higher first):
 *  trend of an amount over time 100, amount by category 85, date trend 70,
 *  category counts 60–70 (fewer groups score higher), yes/no share 55,
 *  numeric distribution 45. Columns that are mostly empty lose points.
 */
export function suggestCharts(columns: InsightColumn[], rows: CellValue[][], options: { limit?: number; include?: Set<string> } = {}): { charts: ChartSpec[]; assessments: ColumnAssessment[] } {
  const assessments = assessColumns(columns, rows);
  const allowed = (a: ColumnAssessment) => a.use !== "skip" && (!options.include || options.include.has(a.id));
  const dims = assessments.filter((a) => a.use === "dimension" && allowed(a));
  const dates = assessments.filter((a) => a.use === "date" && allowed(a));
  const measures = assessments.filter((a) => a.use === "measure" && allowed(a));
  // Prefer measures that look like money or quantities.
  const rankedMeasures = [...measures].sort((a, b) => Number(AMOUNT_ROLES.has(String(columns[b.index]!.role))) - Number(AMOUNT_ROLES.has(String(columns[a.index]!.role))) || b.filledShare - a.filledShare);
  const primary = rankedMeasures[0];
  const out: ChartSpec[] = [];
  const penalty = (a: ColumnAssessment) => (a.filledShare < 0.5 ? 20 : a.filledShare < 0.8 ? 8 : 0);

  for (const d of dates) {
    const span = dateSpanDays(rows.map((r) => r[d.index] ?? null));
    const bucket: DateBucket = span > 3 * 365 ? "year" : span > 62 ? "month" : "day";
    if (primary) {
      out.push({ id: `trend-${d.id}-${primary.id}`, kind: "line", title: `${primary.name} over time`, reason: `Totals ${primary.name} per ${bucket} using ${d.name}, to show how it changes over time.`, dimIndex: d.index, measureIndex: primary.index, aggregation: "sum", bucket, score: 100 - penalty(d) });
    }
    out.push({ id: `count-${d.id}`, kind: bucket === "day" ? "bar" : "line", title: `Rows per ${bucket} (${d.name})`, reason: `Counts rows per ${bucket} of ${d.name}.`, dimIndex: d.index, aggregation: "count", bucket, score: 70 - penalty(d) - (primary ? 5 : 0) });
  }
  for (const d of dims) {
    const small = d.distinct <= 6;
    const boolean = columns[d.index]!.type === "boolean";
    if (primary) {
      out.push({ id: `sum-${d.id}-${primary.id}`, kind: "bar", title: `${primary.name} by ${d.name}`, reason: `Compares the total ${primary.name} across ${d.distinct} ${d.name} groups.`, dimIndex: d.index, measureIndex: primary.index, aggregation: "sum", score: 85 - penalty(d) - Math.min(15, Math.max(0, d.distinct - 12)) });
    }
    out.push({
      id: `count-${d.id}`,
      kind: small ? "donut" : "bar",
      title: boolean ? `${d.name}: yes vs no` : `Rows by ${d.name}`,
      reason: small ? `Shows how rows split across ${d.distinct} ${d.name} values.` : `Ranks the ${d.distinct} ${d.name} groups by number of rows.`,
      dimIndex: d.index,
      aggregation: "count",
      score: (boolean ? 55 : 70 - Math.min(10, Math.floor(d.distinct / 5))) - penalty(d),
    });
  }
  for (const m of measures) {
    if (m.distinct <= 3) continue;
    out.push({ id: `hist-${m.id}`, kind: "histogram", title: `Distribution of ${m.name}`, reason: `Shows how ${m.name} values are spread: where most of them fall and any unusually high or low values.`, dimIndex: m.index, aggregation: "count", score: 45 - penalty(m) + (m === primary ? 5 : 0) });
  }
  const seen = new Set<string>();
  const charts = out
    .sort((a, b) => b.score - a.score)
    .filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)))
    .slice(0, options.limit ?? 6);
  return { charts, assessments };
}

function dateSpanDays(values: CellValue[]): number {
  let min = "";
  let max = "";
  for (const v of values) {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(v)) continue;
    const d = v.slice(0, 10);
    if (!min || d < min) min = d;
    if (!max || d > max) max = d;
  }
  if (!min) return 0;
  return (Date.parse(max) - Date.parse(min)) / 86_400_000;
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));
const rowsWord = (n: number) => (n === 1 ? "row" : "rows");
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "0%");

/** One factual sentence describing a computed chart. */
export function describeGroups(spec: ChartSpec, res: GroupResult, measureName?: string): string {
  const groups = res.groups.filter((g) => !g.key.startsWith("\u0000other"));
  if (!groups.length) return "No values to compare.";
  const total = res.groups.reduce((s, g) => s + g.value, 0);
  const what = (n: number) => (spec.aggregation === "count" ? rowsWord(n) : (measureName ?? "value"));
  if (spec.kind === "line" || spec.bucket) {
    const first = groups[0]!;
    const last = groups[groups.length - 1]!;
    const peak = groups.reduce((a, b) => (b.value > a.value ? b : a));
    if (groups.length < 2) return `All ${spec.aggregation === "count" ? "rows" : `${what(2)} values`} fall in ${first.label}.`;
    const change = first.value ? Math.round(((last.value - first.value) / Math.abs(first.value)) * 100) : null;
    const direction = change === null ? "" : change === 0 ? `, the same as ${first.label}` : `, ${Math.abs(change)}% ${change > 0 ? "higher" : "lower"} than ${first.label} (${fmt(first.value)})`;
    return `Highest in ${peak.label} (${fmt(peak.value)}). ${last.label}: ${fmt(last.value)}${direction}.`;
  }
  const top = groups[0]!;
  if (spec.aggregation === "count" || spec.aggregation === "sum") {
    const runner = groups[1];
    return `${top.label} leads with ${fmt(top.value)} ${what(top.value)} (${pct(top.value, total)} of the total)${runner ? `, followed by ${runner.label} (${fmt(runner.value)})` : ""}.`;
  }
  return `${top.label} has the highest ${spec.aggregation === "avg" ? "average" : spec.aggregation} ${what(2)}: ${fmt(top.value)}.`;
}

export function describeHistogram(values: number[], name: string): string {
  const s = numericSummary(values);
  if (!s) return `${name} has no numbers to describe.`;
  const bins = histogram(values);
  const busiest = bins.reduce((a, b) => (b.count > a.count ? b : a), bins[0]!);
  return `${name} ranges from ${fmt(s.min)} to ${fmt(s.max)} (average ${fmt(s.mean)}); the most common range is ${busiest.label} with ${fmt(busiest.count)} ${rowsWord(busiest.count)}.`;
}

/** Runs a suggested chart against the data. */
export function computeSpec(spec: ChartSpec, rows: CellValue[][], dimType: ColumnType) {
  if (spec.kind === "histogram") {
    const values = rows.map((r) => r[spec.dimIndex]).filter((v): v is number => typeof v === "number");
    return { kind: "histogram" as const, bins: histogram(values), values };
  }
  const res = groupBy(rows, { index: spec.dimIndex, type: dimType }, spec.measureIndex !== undefined ? { aggregation: spec.aggregation, index: spec.measureIndex } : { aggregation: "count" }, { topN: spec.kind === "donut" ? 7 : 12, dateBucket: spec.bucket });
  return { kind: "groups" as const, res };
}

/** Headline figures for the dashboard. */
export function headlineStats(columns: InsightColumn[], rows: CellValue[][], assessments: ColumnAssessment[]) {
  const stats: Array<{ label: string; value: string; hint?: string }> = [{ label: "Rows", value: fmt(rows.length), hint: `${columns.length} columns` }];
  const measure = assessments.find((a) => a.use === "measure" && AMOUNT_ROLES.has(String(columns[a.index]!.role))) ?? assessments.find((a) => a.use === "measure");
  if (measure) {
    const s = numericSummary(rows.map((r) => r[measure.index] ?? null));
    if (s) {
      stats.push({ label: `Total ${measure.name}`, value: fmt(s.sum), hint: `${fmt(s.count)} values` });
      stats.push({ label: `Average ${measure.name}`, value: fmt(s.mean), hint: `${fmt(s.min)} – ${fmt(s.max)}` });
    }
  }
  const dim = assessments.find((a) => a.use === "dimension");
  if (dim) {
    const res = groupBy(rows, { index: dim.index, type: columns[dim.index]!.type }, { aggregation: "count" });
    const top = res.groups[0];
    if (top) stats.push({ label: `Largest ${dim.name}`, value: top.label, hint: `${fmt(top.value)} rows (${pct(top.value, rows.length)})` });
  }
  const date = assessments.find((a) => a.use === "date");
  if (date && stats.length < 5) {
    const ds = rows.map((r) => r[date.index]).filter((v): v is string => typeof v === "string").map((v) => v.slice(0, 10)).sort();
    if (ds.length) stats.push({ label: `${date.name} range`, value: `${ds[0]} → ${ds[ds.length - 1]}` });
  }
  return stats.slice(0, 4);
}
