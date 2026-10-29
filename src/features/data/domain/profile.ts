import type { ColumnSource, ColumnType, DateOrder, RawCell, SemanticRole, SourceTable } from "./types";
import { convertValue, isBlank, parseBooleanValue, parseDateValue, parseNumberValue, rawToText } from "./values";

/*
 * Data profiling. Works on the source table (never modifies it) and is
 * independent of React so every figure the UI shows can be unit tested.
 */

export interface ColumnProfile {
  id: string;
  label: string;
  originalHeader: string;
  headerIssue?: ColumnSource["headerIssue"];
  inferredType: ColumnType;
  /** Share (0–1) of non-empty values that match the inferred type. */
  confidence: number;
  role: SemanticRole;
  nonEmpty: number;
  missing: number;
  distinct: number;
  /** Most frequent values (text form) with counts. */
  top: Array<{ value: string; count: number }>;
  samples: string[];
  /** Non-empty values that don't fit the inferred type. */
  invalid: number;
  ambiguousDates: number;
  /** Day/month order suggested by unambiguous values in this column, if any. */
  dateOrderHint?: Exclude<DateOrder, "auto" | "YMD">;
  leadingZeros: number;
  numeric?: { min: number; max: number; mean: number; median: number; sum: number };
  dateRange?: { min: string; max: string };
  warnings: string[];
}

const ROLE_PATTERNS: Array<[SemanticRole, RegExp]> = [
  ["email", /e-?mail/i],
  ["phone", /phone|mobile|cell|tel\b|whatsapp|contact\s*no/i],
  ["id", /(^|\b|_)(id|code|no\.?|number|sku|ref(erence)?|zip|postal|post\s*code|pin\s*code|cnic|ssn)(\b|_|$)/i],
  ["url", /url|website|link/i],
  ["date", /date|joined|created|updated|dob|birth|time|month|day/i],
  ["status", /status|stage|state(?!ment)/i],
  ["name", /name/i],
  ["amount", /amount|price|cost|revenue|sales|salary|total|value|budget|fee|profit|income|spend/i],
  ["quantity", /qty|quantity|count|units|stock|age|score|rating|hours/i],
  ["location", /city|country|region|location|address|area|province|state/i],
  ["category", /department|dept|category|type|segment|team|source|channel|group|gender|role|title|level|industry/i],
];

export function suggestRole(header: string, type: ColumnType): SemanticRole {
  for (const [role, re] of ROLE_PATTERNS) if (re.test(header)) return role;
  if (type === "date") return "date";
  if (type === "categorical" || type === "boolean") return "category";
  if (type === "decimal") return "amount";
  if (type === "integer") return "quantity";
  return "text";
}

/** Infers a column type from its values. A type is chosen only when ≥90% of values match it. */
export function inferType(values: RawCell[], header = ""): { type: ColumnType; confidence: number; leadingZeros: number; ambiguousDates: number; dateOrderHint?: "DMY" | "MDY" } {
  const filled = values.filter((v) => !isBlank(v));
  const n = filled.length;
  if (!n) return { type: "text", confidence: 0, leadingZeros: 0, ambiguousDates: 0 };
  let bools = 0;
  let numbers = 0;
  let integers = 0;
  let dates = 0;
  let ambiguous = 0;
  let leadingZeros = 0;
  let dmyEvidence = 0;
  let mdyEvidence = 0;
  for (const v of filled) {
    if (typeof v === "string" && /^0\d+$/.test(v.trim())) leadingZeros++;
    if (parseBooleanValue(v) !== null) bools++;
    const num = parseNumberValue(v);
    if (num !== null) {
      numbers++;
      if (Number.isInteger(num)) integers++;
    }
    const d = parseDateValue(typeof v === "string" ? v : "", "auto");
    if (d.iso || d.ambiguous) dates++;
    if (d.ambiguous) ambiguous++;
    if (typeof v === "string") {
      const m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.]\d{4}$/.exec(v.trim());
      if (m) {
        if (Number(m[1]) > 12) dmyEvidence++;
        if (Number(m[2]) > 12) mdyEvidence++;
      }
    }
  }
  const share = (k: number) => k / n;
  const dateOrderHint = dmyEvidence && !mdyEvidence ? "DMY" : mdyEvidence && !dmyEvidence ? "MDY" : undefined;
  const base = { leadingZeros, ambiguousDates: ambiguous, dateOrderHint } as const;
  const identifierLike = /(^|\b|_)(id|code|zip|postal|phone|mobile|cnic|sku)(\b|_|$)/i.test(header);
  if (share(bools) >= 0.9) return { type: "boolean", confidence: share(bools), ...base };
  // Identifiers with leading zeros (or ID-like headers) stay text so 00123 is never turned into 123.
  if (share(numbers) >= 0.9 && !(leadingZeros > 0 || (identifierLike && integers === numbers))) {
    return { type: integers === numbers ? "integer" : "decimal", confidence: share(numbers), ...base };
  }
  if (share(dates) >= 0.9) return { type: "date", confidence: share(dates), ...base };
  const distinct = new Set(filled.map((v) => rawToText(v).trim().toLowerCase())).size;
  const strongest = Math.max(share(bools), share(numbers), share(dates));
  if (strongest >= 0.3 && strongest < 0.9 && !(leadingZeros > 0)) return { type: "mixed", confidence: 1 - strongest, ...base };
  if (n >= 4 && distinct <= Math.min(50, Math.max(2, Math.floor(n * 0.5)))) return { type: "categorical", confidence: 1, ...base };
  return { type: "text", confidence: 1, ...base };
}

function median(sorted: number[]): number {
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m]! : (sorted[m - 1]! + sorted[m]!) / 2;
}

/** Profiles one column, optionally with a user-chosen type and date order. */
export function profileColumn(table: SourceTable, col: ColumnSource, override?: { type?: ColumnType; dateOrder?: DateOrder }): ColumnProfile {
  const values = table.rows.map((r) => r[col.index] ?? null);
  const inferred = inferType(values, col.label);
  const type = override?.type ?? inferred.type;
  const dateOrder = override?.dateOrder ?? "auto";
  const counts = new Map<string, number>();
  const samples: string[] = [];
  let nonEmpty = 0;
  let invalid = 0;
  let ambiguousDates = 0;
  const nums: number[] = [];
  const dates: string[] = [];
  for (const v of values) {
    if (isBlank(v)) continue;
    nonEmpty++;
    const text = rawToText(v).trim();
    counts.set(text, (counts.get(text) ?? 0) + 1);
    if (samples.length < 5 && !samples.includes(text)) samples.push(text);
    const c = convertValue(v, type, dateOrder);
    if (!c.valid) {
      invalid++;
      if (c.problem?.startsWith("Ambiguous")) ambiguousDates++;
    } else if (typeof c.value === "number") nums.push(c.value);
    else if (type === "date" && typeof c.value === "string") dates.push(c.value);
  }
  const warnings: string[] = [];
  if (col.headerIssue === "blank") warnings.push(`The header is blank; it is shown as “${col.label}”.`);
  if (col.headerIssue === "duplicate") warnings.push(`Another column has the same header; this one is shown as “${col.label}” so neither is overwritten.`);
  if (nonEmpty === 0) warnings.push("This column is empty.");
  if (type === "mixed") {
    const numbers = values.filter((v) => !isBlank(v) && parseNumberValue(v) !== null).length;
    const dates = values.filter((v) => !isBlank(v) && parseDateValue(typeof v === "string" ? v : "").iso !== null).length;
    const [kind, count] = numbers >= dates ? ["numbers", numbers] : ["dates", dates];
    warnings.push(`Mixed values: ${count} of ${nonEmpty} are ${kind}. Choose “${kind === "numbers" ? "Decimal number" : "Date"}” in Map columns to flag the rest, or keep it as text.`);
  }
  if (invalid) warnings.push(`${invalid} value${invalid === 1 ? "" : "s"} don't match the ${type} type.`);
  if (ambiguousDates) warnings.push(`${ambiguousDates} date${ambiguousDates === 1 ? " is" : "s are"} ambiguous (e.g. 03/04/2026). Choose day/month/year or month/day/year.`);
  if (inferred.leadingZeros) warnings.push(`${inferred.leadingZeros} value${inferred.leadingZeros === 1 ? " has" : "s have"} leading zeros, so this column is kept as text to preserve them.`);
  let numeric: ColumnProfile["numeric"];
  if (nums.length && (type === "integer" || type === "decimal")) {
    const sorted = [...nums].sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    numeric = { min: sorted[0]!, max: sorted[sorted.length - 1]!, mean: sum / nums.length, median: median(sorted), sum };
  }
  let dateRange: ColumnProfile["dateRange"];
  if (dates.length) {
    const sorted = [...dates].sort();
    dateRange = { min: sorted[0]!, max: sorted[sorted.length - 1]! };
  }
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([value, count]) => ({ value, count }));
  return {
    id: col.id,
    label: col.label,
    originalHeader: col.originalHeader,
    headerIssue: col.headerIssue,
    inferredType: inferred.type,
    confidence: type === inferred.type ? inferred.confidence : nonEmpty ? (nonEmpty - invalid) / nonEmpty : 0,
    role: suggestRole(col.label, inferred.type),
    nonEmpty,
    missing: values.length - nonEmpty,
    distinct: counts.size,
    top,
    samples,
    invalid,
    ambiguousDates,
    dateOrderHint: inferred.dateOrderHint,
    leadingZeros: inferred.leadingZeros,
    numeric,
    dateRange,
    warnings,
  };
}

/* --------------------------------- Duplicates --------------------------------- */

const rowKey = (row: RawCell[], indices: number[], caseSensitive: boolean) =>
  JSON.stringify(indices.map((i) => {
    const t = rawToText(row[i] ?? null).trim();
    return caseSensitive ? t : t.toLowerCase();
  }));

export function isEmptyRow(row: RawCell[], indices?: number[]): boolean {
  return (indices ?? row.map((_, i) => i)).every((i) => isBlank(row[i] ?? null));
}

/**
 * Groups rows that share the same values in `indices` (whole-row duplicates
 * when every column index is passed). Values are compared after trimming;
 * rows whose key columns are all blank are ignored. Returns groups of
 * 0-based row indexes with at least two members.
 */
export function duplicateGroups(rows: RawCell[][], indices: number[], caseSensitive = false): number[][] {
  if (!indices.length) return [];
  const map = new Map<string, number[]>();
  rows.forEach((row, i) => {
    if (isEmptyRow(row, indices)) return;
    const k = rowKey(row, indices, caseSensitive);
    const list = map.get(k);
    if (list) list.push(i);
    else map.set(k, [i]);
  });
  return [...map.values()].filter((g) => g.length > 1);
}

/** Number of rows that would be removed by keeping one row per group. */
export const surplusRows = (groups: number[][]) => groups.reduce((n, g) => n + g.length - 1, 0);

/* ------------------------------- Quality score -------------------------------- */

export interface QualityScore {
  score: number;
  completeness: number;
  validity: number;
  uniqueness: number;
}

/**
 * Overall quality (0–100), documented in the UI:
 *   score = 100 × (0.5 × completeness + 0.3 × validity + 0.2 × uniqueness)
 * completeness = filled cells ÷ all cells (non-empty rows, selected columns)
 * validity     = values matching their column type ÷ filled cells
 * uniqueness   = 1 − surplus duplicate rows ÷ non-empty rows
 */
export function qualityScore(input: { cells: number; filled: number; valid: number; rows: number; duplicateSurplus: number }): QualityScore {
  const completeness = input.cells ? input.filled / input.cells : 1;
  const validity = input.filled ? input.valid / input.filled : 1;
  const uniqueness = input.rows ? 1 - input.duplicateSurplus / input.rows : 1;
  return { score: Math.round(100 * (0.5 * completeness + 0.3 * validity + 0.2 * uniqueness)), completeness, validity, uniqueness };
}
