import { duplicateGroups, isEmptyRow, profileColumn, qualityScore, surplusRows, type ColumnProfile, type QualityScore } from "./profile";
import type { CellValue, ColumnType, DateOrder, RawCell, SemanticRole, SourceTable } from "./types";
import { convertValue, isBlank } from "./values";

/*
 * The cleaning pipeline. The source table is never modified: every step is
 * described by plain configuration (column settings, cleaning options and
 * cell edits) and the cleaned dataset is recomputed from the source. Undo
 * and reset therefore only change configuration.
 */

export interface ColumnConfig {
  id: string;
  /** Keep this column in the imported dataset. */
  include: boolean;
  /** Offer this column in charts and summaries. */
  analyze: boolean;
  name: string;
  type: ColumnType;
  dateOrder: DateOrder;
  required: boolean;
  role: SemanticRole;
}

export interface CleaningConfig {
  trimWhitespace: boolean;
  removeEmptyRows: boolean;
  duplicates: { mode: "keep" | "exact" | "key"; keys: string[]; keep: "first" | "last" };
  /** What to do with rows missing a value in a required column. */
  missingRequired: "flag" | "drop-row";
  /** What to do with values that don't match their column type. */
  invalidValues: "flag" | "blank" | "drop-row";
}

/** Manual cell corrections keyed by `${sourceRowIndex}:${columnId}`. */
export type CellEdits = Record<string, RawCell>;

export const DEFAULT_CLEANING: CleaningConfig = {
  trimWhitespace: true,
  removeEmptyRows: true,
  duplicates: { mode: "keep", keys: [], keep: "first" },
  missingRequired: "flag",
  invalidValues: "flag",
};

/** Initial column settings from the profile. Recommendations are suggestions only; users can change everything. */
export function defaultColumnConfigs(profiles: ColumnProfile[]): ColumnConfig[] {
  return profiles.map((p) => ({
    id: p.id,
    include: true,
    analyze: p.nonEmpty > 0,
    name: p.label,
    type: p.inferredType,
    dateOrder: p.dateOrderHint ?? "auto",
    required: false,
    role: p.role,
  }));
}

/** Columns recommended for import: not empty and not almost entirely blank. */
export function recommendedColumnIds(profiles: ColumnProfile[], rowCount: number): string[] {
  return profiles.filter((p) => p.nonEmpty > 0 && (rowCount === 0 || p.missing / rowCount < 0.95)).map((p) => p.id);
}

export interface CellResult {
  value: CellValue;
  valid: boolean;
  problem?: string;
  edited?: boolean;
}

export interface CleanRow {
  /** Index of the row in the source table (for edits and error reports). */
  source: number;
  cells: CellResult[];
  issues: number;
}

export interface CellIssue {
  source: number;
  columnId: string;
  column: string;
  value: string;
  problem: string;
}

export interface PipelineResult {
  columns: ColumnConfig[];
  rows: CleanRow[];
  issues: CellIssue[];
  counts: {
    sourceRows: number;
    sourceColumns: number;
    emptyRemoved: number;
    duplicatesRemoved: number;
    invalidRowsRemoved: number;
    missingRequiredRemoved: number;
    finalRows: number;
    finalColumns: number;
    blankedInvalid: number;
    trimmedCells: number;
    editedCells: number;
  };
  emptyRows: number;
  duplicateGroups: number[][];
  quality: QualityScore;
}

export function validateConfigs(columns: ColumnConfig[]): string[] {
  const errors: string[] = [];
  const included = columns.filter((c) => c.include);
  if (!included.length) errors.push("Select at least one column to import.");
  const names = new Map<string, number>();
  for (const c of included) {
    const key = c.name.trim().toLowerCase();
    if (!key) errors.push("Every imported column needs a name.");
    names.set(key, (names.get(key) ?? 0) + 1);
  }
  for (const [name, n] of names) if (name && n > 1) errors.push(`Two imported columns are both called “${name}”. Rename one of them.`);
  return [...new Set(errors)];
}

/** Runs the whole pipeline. Pure: same inputs always give the same output. */
export function runPipeline(table: SourceTable, columns: ColumnConfig[], cleaning: CleaningConfig, edits: CellEdits = {}): PipelineResult {
  const byId = new Map(table.columns.map((c) => [c.id, c]));
  const active = columns.filter((c) => c.include && byId.has(c.id));
  const activeIdx = active.map((c) => byId.get(c.id)!.index);

  let trimmedCells = 0;
  let editedCells = 0;
  // 1. Working copy of raw values for the selected columns, with edits and trimming applied.
  const working: Array<{ source: number; raw: RawCell[]; edited: boolean[] }> = table.rows.map((row, r) => {
    const raw: RawCell[] = [];
    const edited: boolean[] = [];
    active.forEach((c, j) => {
      const key = `${r}:${c.id}`;
      let v: RawCell = key in edits ? edits[key]! : (row[activeIdx[j]!] ?? null);
      if (key in edits) editedCells++;
      if (cleaning.trimWhitespace && typeof v === "string") {
        const t = v.replace(/\s+/g, " ").trim();
        if (t !== v) trimmedCells++;
        v = t;
      }
      raw.push(v);
      edited.push(key in edits);
    });
    return { source: r, raw, edited };
  });

  // 2. Empty rows.
  const allIdx = active.map((_, j) => j);
  const emptyRows = working.filter((w) => isEmptyRow(w.raw, allIdx)).length;
  let rows = cleaning.removeEmptyRows ? working.filter((w) => !isEmptyRow(w.raw, allIdx)) : working;
  const emptyRemoved = working.length - rows.length;

  // 3. Duplicates (exact = all selected columns; key = chosen key columns).
  const keyIdx = cleaning.duplicates.mode === "key" ? cleaning.duplicates.keys.map((k) => active.findIndex((c) => c.id === k)).filter((i) => i >= 0) : allIdx;
  const groups = duplicateGroups(rows.map((w) => w.raw), keyIdx).map((g) => g.map((i) => rows[i]!.source));
  let duplicatesRemoved = 0;
  if (cleaning.duplicates.mode !== "keep" && keyIdx.length) {
    const drop = new Set<number>();
    for (const g of groups) {
      const keep = cleaning.duplicates.keep === "first" ? g[0]! : g[g.length - 1]!;
      g.forEach((s) => s !== keep && drop.add(s));
    }
    duplicatesRemoved = drop.size;
    rows = rows.filter((w) => !drop.has(w.source));
  }

  // 4. Typed conversion, invalid values and required fields.
  const issues: CellIssue[] = [];
  let invalidRowsRemoved = 0;
  let missingRequiredRemoved = 0;
  let blankedInvalid = 0;
  const out: CleanRow[] = [];
  for (const w of rows) {
    let invalidInRow = false;
    let missingRequired = false;
    const cells: CellResult[] = w.raw.map((v, j) => {
      const col = active[j]!;
      const c = convertValue(v, col.type, col.dateOrder);
      if (!c.valid) {
        invalidInRow = true;
        if (cleaning.invalidValues === "blank") {
          blankedInvalid++;
          return { value: null, valid: true, edited: w.edited[j], problem: `Cleared: ${c.problem}` };
        }
        return { value: c.value, valid: false, problem: c.problem, edited: w.edited[j] };
      }
      if (col.required && isBlank(v)) {
        missingRequired = true;
        return { value: null, valid: false, problem: "Required value is missing", edited: w.edited[j] };
      }
      return { value: c.value, valid: true, edited: w.edited[j] };
    });
    if (invalidInRow && cleaning.invalidValues === "drop-row") {
      invalidRowsRemoved++;
      continue;
    }
    if (missingRequired && cleaning.missingRequired === "drop-row") {
      missingRequiredRemoved++;
      continue;
    }
    let rowIssues = 0;
    cells.forEach((cell, j) => {
      if (!cell.valid) {
        rowIssues++;
        issues.push({ source: w.source, columnId: active[j]!.id, column: active[j]!.name, value: cell.value === null ? "" : String(cell.value), problem: cell.problem ?? "Invalid value" });
      }
    });
    out.push({ source: w.source, cells, issues: rowIssues });
  }

  // 5. Quality on the result.
  const cells = out.length * active.length;
  let filled = 0;
  let valid = 0;
  for (const r of out)
    for (const c of r.cells)
      if (c.value !== null && c.value !== "") {
        filled++;
        if (c.valid) valid++;
      }
  const remainingDupes = duplicateGroups(out.map((r) => r.cells.map((c) => c.value)), allIdx);
  const quality = qualityScore({ cells, filled, valid, rows: out.length, duplicateSurplus: surplusRows(remainingDupes) });

  return {
    columns: active,
    rows: out,
    issues,
    counts: {
      sourceRows: table.rows.length,
      sourceColumns: table.columns.length,
      emptyRemoved,
      duplicatesRemoved,
      invalidRowsRemoved,
      missingRequiredRemoved,
      finalRows: out.length,
      finalColumns: active.length,
      blankedInvalid,
      trimmedCells,
      editedCells,
    },
    emptyRows,
    duplicateGroups: groups,
    quality,
  };
}

/** Profiles every source column using the current type/date-order choices. */
export function profileTable(table: SourceTable, columns?: ColumnConfig[]): ColumnProfile[] {
  const byId = new Map((columns ?? []).map((c) => [c.id, c]));
  return table.columns.map((col) => {
    const cfg = byId.get(col.id);
    return profileColumn(table, col, cfg ? { type: cfg.type, dateOrder: cfg.dateOrder } : undefined);
  });
}
