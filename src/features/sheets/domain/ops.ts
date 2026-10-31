import { MAX_ROWS, normalizeRange, parseRange, quoteSheetName, rangeName, type CellRef, type Range } from "./address";
import { compareValues, Engine, parseCached } from "./formula/evaluate";
import { FormulaSyntaxError, mapRefs, printFormula } from "./formula/parser";
import { createSheet, eachCell, getCell, internStyle, isEmptyCell, SHEET_LIMITS, styleOf, uniqueSheetName, validateSheetName, withCell, type Cell, type FilterRule, type Sheet, type Style, type Workbook } from "./model";
import { isError, parseInput, valueText, type Value } from "./values";

/*
 * Pure workbook operations: every function returns a new workbook and never
 * mutates its input, so undo/redo is a matter of keeping old versions.
 */

export type OpResult = { wb: Workbook; error?: undefined; note?: string } | { wb?: undefined; error: string; note?: undefined };

const replaceSheet = (wb: Workbook, s: number, sheet: Sheet): Workbook => ({ ...wb, sheets: wb.sheets.map((x, i) => (i === s ? sheet : x)) });

/* ------------------------------- Editing cells ------------------------------ */

/** Sets a cell from typed text. Formulas are checked for syntax; the implied format ("12%") is applied. */
export function setCellInput(wb: Workbook, s: number, row: number, col: number, text: string): OpResult {
  const sheet = wb.sheets[s]!;
  if (text.length > SHEET_LIMITS.maxCellChars) return { error: `A cell can hold at most ${SHEET_LIMITS.maxCellChars.toLocaleString()} characters.` };
  if (row >= SHEET_LIMITS.maxRows || col >= SHEET_LIMITS.maxCols) return { error: `This workbook supports up to ${SHEET_LIMITS.maxRows.toLocaleString()} rows and ${SHEET_LIMITS.maxCols} columns.` };
  const current = getCell(sheet, row, col);
  const style = styleOf(wb, current);
  const parsed = parseInput(text, style.numFmt === "text");
  if (parsed.cell.f !== undefined) {
    const ast = parseCached(parsed.cell.f);
    if (ast instanceof FormulaSyntaxError) return { error: `This formula can't be read: ${ast.message} To enter it as text, start with an apostrophe (').` };
  }
  let next = wb;
  let s0 = current?.s;
  if (parsed.numFmt && (!style.numFmt || style.numFmt === "general")) {
    const interned = internStyle(next, { ...style, numFmt: parsed.numFmt, ...(parsed.currency ? { currency: parsed.currency } : {}) });
    next = interned.wb;
    s0 = interned.index;
  }
  const cell: Cell = { ...parsed.cell, ...(s0 ? { s: s0 } : {}) };
  return { wb: replaceSheet(next, s, withCell(sheet, row, col, cell)) };
}

export type ClearWhat = "contents" | "formats" | "all";

/** Clears a range. Only existing cells are visited, so clearing whole columns is fast. */
export function clearRange(wb: Workbook, s: number, range: Range, what: ClearWhat = "contents"): Workbook {
  const r = normalizeRange(range);
  const sheet = wb.sheets[s]!;
  const cells = { ...sheet.cells };
  for (const rk of Object.keys(cells)) {
    const row = Number(rk);
    if (row < r.r0 || row > r.r1) continue;
    const rowCells = { ...cells[rk] };
    for (const ck of Object.keys(rowCells)) {
      const col = Number(ck);
      if (col < r.c0 || col > r.c1) continue;
      const cell = rowCells[ck]!;
      const next: Cell = what === "all" ? {} : what === "formats" ? { ...cell, s: undefined } : { s: cell.s };
      if (next.v === undefined && next.f === undefined && !next.s) delete rowCells[ck];
      else {
        if (next.s === undefined) delete next.s;
        rowCells[ck] = next;
      }
    }
    if (Object.keys(rowCells).length) cells[rk] = rowCells;
    else delete cells[rk];
  }
  return replaceSheet(wb, s, { ...sheet, cells });
}

/** Merges a style change into every cell of a range (empty cells get a style-only cell). */
export function applyStyle(wb: Workbook, s: number, range: Range, patch: Partial<Style>): OpResult {
  const r = normalizeRange(range);
  const sheet = wb.sheets[s]!;
  // Whole rows/columns: style only the part of the grid that exists.
  const r1 = Math.min(r.r1, sheet.rowCount - 1);
  const c1 = Math.min(r.c1, sheet.colCount - 1);
  if ((r1 - r.r0 + 1) * (c1 - r.c0 + 1) > 200_000) return { error: "That's more than 200,000 cells. Format a smaller range." };
  let next = wb;
  const cache = new Map<number, number>();
  let sh = sheet;
  const cells = { ...sh.cells };
  for (let row = r.r0; row <= r1; row++) {
    const rowCells = { ...(cells[row] ?? {}) };
    for (let col = r.c0; col <= c1; col++) {
      const cell = rowCells[col];
      const from = cell?.s ?? 0;
      let idx = cache.get(from);
      if (idx === undefined) {
        const merged: Style = { ...(next.styles[from] ?? {}), ...patch };
        if (patch.border !== undefined) merged.border = patch.border;
        const res = internStyle(next, merged);
        next = res.wb;
        idx = res.index;
        cache.set(from, idx);
      }
      const updated: Cell = { ...(cell ?? {}), s: idx };
      if (!idx) delete updated.s;
      if (updated.v === undefined && updated.f === undefined && !updated.s) delete rowCells[col];
      else rowCells[col] = updated;
    }
    if (Object.keys(rowCells).length) cells[row] = rowCells;
    else delete cells[row];
  }
  sh = { ...sh, cells };
  return { wb: replaceSheet(next, s, sh) };
}

/* -------------------------- Moving formulas around -------------------------- */

/** Shifts the relative references of a formula, as when copying it (absolute $ parts stay). */
export function shiftFormula(formula: string, dRow: number, dCol: number): string {
  const ast = parseCached(formula);
  if (ast instanceof FormulaSyntaxError) return formula;
  const moved = mapRefs(ast, (ref, _sheet, part) => {
    const row = ref.absRow ? ref.row : ref.row + dRow;
    const col = ref.absCol ? ref.col : ref.col + dCol;
    // Whole-column ranges keep their rows.
    if (part !== "cell" && ref.absRow && (ref.row === 0 || ref.row === MAX_ROWS - 1)) return col < 0 ? null : { ...ref, col };
    return row < 0 || col < 0 || row >= MAX_ROWS ? null : { ...ref, row, col };
  });
  return printFormula(moved);
}

export interface ClipCell {
  cell: Cell | undefined;
  style: Style;
}

export interface Clip {
  /** Source position, for shifting relative references when pasting. */
  origin: { row: number; col: number };
  cells: ClipCell[][];
}

export function copyRange(wb: Workbook, s: number, range: Range): Clip {
  const r = normalizeRange(range);
  const sheet = wb.sheets[s]!;
  const cells: ClipCell[][] = [];
  for (let row = r.r0; row <= r.r1; row++) {
    const line: ClipCell[] = [];
    for (let col = r.c0; col <= r.c1; col++) {
      const cell = getCell(sheet, row, col);
      line.push({ cell: cell ? { ...cell } : undefined, style: styleOf(wb, cell) });
    }
    cells.push(line);
  }
  return { origin: { row: r.r0, col: r.c0 }, cells };
}

/** Pastes cells at (row, col). Formulas shift like a spreadsheet; the target range grows as needed. */
export function pasteClip(wb: Workbook, s: number, row: number, col: number, clip: Clip, options: { valuesOnly?: boolean; engine?: Engine; sourceSheet?: number } = {}): OpResult {
  const h = clip.cells.length;
  const w = clip.cells[0]?.length ?? 0;
  if (row + h > SHEET_LIMITS.maxRows || col + w > SHEET_LIMITS.maxCols) return { error: `Pasting there would go past ${SHEET_LIMITS.maxRows.toLocaleString()} rows or ${SHEET_LIMITS.maxCols} columns.` };
  let next = wb;
  let sheet = next.sheets[s]!;
  const styleCache = new Map<string, number>();
  for (let i = 0; i < h; i++) {
    for (let j = 0; j < w; j++) {
      const src = clip.cells[i]![j]!;
      const key = JSON.stringify(src.style);
      let idx = styleCache.get(key);
      if (idx === undefined) {
        const res = internStyle(next, src.style);
        next = res.wb;
        idx = res.index;
        styleCache.set(key, idx);
      }
      let cell: Cell | undefined;
      if (!src.cell) cell = idx ? { s: idx } : undefined;
      else if (src.cell.f !== undefined && options.valuesOnly && options.engine && options.sourceSheet !== undefined) {
        const v = options.engine.value(options.sourceSheet, clip.origin.row + i, clip.origin.col + j);
        cell = { ...(v === null || isError(v) ? (isError(v) ? { v: v.error } : {}) : { v }), ...(idx ? { s: idx } : {}) };
      } else if (src.cell.f !== undefined) {
        cell = { f: shiftFormula(src.cell.f, row - clip.origin.row, col - clip.origin.col), ...(src.cell.c !== undefined ? { c: src.cell.c } : {}), ...(idx ? { s: idx } : {}) };
      } else cell = { ...(src.cell.v !== undefined ? { v: src.cell.v } : {}), ...(idx ? { s: idx } : {}) };
      sheet = withCell(sheet, row + i, col + j, cell);
    }
  }
  next = replaceSheet(next, s, sheet);
  return limitCheck(next);
}

/**
 * Parses tab/newline-delimited text (what spreadsheets put on the
 * clipboard). Quoted fields may contain tabs, newlines and "" escapes.
 */
export function parseTsv(text: string): string[][] {
  const t = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  if (t === "") return [[""]];
  const rows: string[][] = [];
  let row: string[] = [];
  let i = 0;
  while (i <= t.length) {
    if (t[i] === '"') {
      // Quoted field.
      let j = i + 1;
      let v = "";
      for (;;) {
        if (j >= t.length) {
          // Unclosed quote: treat the field literally.
          v = t.slice(i);
          j = t.length;
          break;
        }
        if (t[j] === '"') {
          if (t[j + 1] === '"') {
            v += '"';
            j += 2;
            continue;
          }
          j++;
          break;
        }
        v += t[j];
        j++;
      }
      // Text after the closing quote (malformed) is kept.
      let k = j;
      while (k < t.length && t[k] !== "\t" && t[k] !== "\n") k++;
      v += t.slice(j, k);
      row.push(v);
      i = k;
    } else {
      let k = i;
      while (k < t.length && t[k] !== "\t" && t[k] !== "\n") k++;
      row.push(t.slice(i, k));
      i = k;
    }
    if (i >= t.length) break;
    if (t[i] === "\t") {
      i++;
      if (i === t.length) {
        row.push("");
        break;
      }
      continue;
    }
    rows.push(row);
    row = [];
    i++;
  }
  rows.push(row);
  return rows;
}

/** Writes rows of typed text starting at (row, col), interpreting each value like typing it. */
export function pasteText(wb: Workbook, s: number, row: number, col: number, rows: string[][]): OpResult {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  if (row + h > SHEET_LIMITS.maxRows || col + w > SHEET_LIMITS.maxCols) return { error: `Pasting there would go past ${SHEET_LIMITS.maxRows.toLocaleString()} rows or ${SHEET_LIMITS.maxCols} columns.` };
  let next = wb;
  let invalid = 0;
  for (let i = 0; i < h; i++) {
    for (let j = 0; j < (rows[i]?.length ?? 0); j++) {
      const text = rows[i]![j]!;
      const res = setCellInput(next, s, row + i, col + j, text);
      if (res.wb) next = res.wb;
      else {
        // Unreadable formulas and over-long text are kept as text rather than lost.
        invalid++;
        const fallback = setCellInput(next, s, row + i, col + j, `'${text.slice(0, SHEET_LIMITS.maxCellChars - 1)}`);
        if (fallback.wb) next = fallback.wb;
      }
    }
  }
  const checked = limitCheck(next);
  if (!checked.wb || !invalid) return checked;
  return { wb: checked.wb, note: `${invalid} value${invalid === 1 ? " was" : "s were"} kept as text because ${invalid === 1 ? "it isn't" : "they aren't"} a valid formula or ${invalid === 1 ? "is" : "are"} too long.` };
}

/** Copies the first row of a range down through the rest of it (formulas shift). */
export function fillDown(wb: Workbook, s: number, range: Range): OpResult {
  const r = normalizeRange(range);
  if (r.r1 === r.r0) return { wb };
  const clip = copyRange(wb, s, { ...r, r1: r.r0 });
  let next = wb;
  for (let row = r.r0 + 1; row <= r.r1; row++) {
    const res = pasteClip(next, s, row, r.c0, clip);
    if (!res.wb) return res;
    next = res.wb;
  }
  return { wb: next };
}

export function fillRight(wb: Workbook, s: number, range: Range): OpResult {
  const r = normalizeRange(range);
  if (r.c1 === r.c0) return { wb };
  const clip = copyRange(wb, s, { ...r, c1: r.c0 });
  let next = wb;
  for (let col = r.c0 + 1; col <= r.c1; col++) {
    const res = pasteClip(next, s, r.r0, col, clip);
    if (!res.wb) return res;
    next = res.wb;
  }
  return { wb: next };
}

export function limitCheck(wb: Workbook): OpResult {
  let n = 0;
  for (const s of wb.sheets) for (const r of Object.values(s.cells)) n += Object.keys(r).length;
  if (n > SHEET_LIMITS.maxCells) return { error: `This would make the workbook larger than ${SHEET_LIMITS.maxCells.toLocaleString()} cells, the limit for working smoothly in the browser.` };
  return { wb };
}

/* ------------------------ Inserting and deleting rows ----------------------- */

type Axis = "row" | "col";

/** Adjusts one reference for an insert (n > 0) or delete (n < 0) at `at`. Null = deleted. */
function adjustRef(ref: CellRef, axis: Axis, at: number, n: number, part: "cell" | "start" | "end"): CellRef | null {
  const k = axis === "row" ? ref.row : ref.col;
  if (n > 0) return k >= at ? { ...ref, [axis]: k + n } : ref;
  const count = -n;
  if (k < at) return ref;
  if (k >= at + count) return { ...ref, [axis]: k - count };
  // Inside the deleted block.
  if (part === "start") return { ...ref, [axis]: at };
  if (part === "end") return at === 0 ? null : { ...ref, [axis]: at - 1 };
  return null;
}

function adjustFormula(formula: string, axis: Axis, at: number, n: number, appliesTo: (sheet: string | undefined) => boolean): string {
  const ast = parseCached(formula);
  if (ast instanceof FormulaSyntaxError) return formula;
  const out = mapRefs(ast, (ref, sheet, part) => {
    if (!appliesTo(sheet)) return ref;
    // Whole-column ranges are not affected by row changes.
    if (axis === "row" && part !== "cell" && ref.absRow && (ref.row === 0 || ref.row === MAX_ROWS - 1)) return ref;
    return adjustRef(ref, axis, at, n, part);
  });
  // A range entirely inside a deleted block collapses (start after end): it becomes #REF!.
  return printFormula(mapRangesCheck(out));
}

/** A range that collapsed (start after end) was deleted entirely: make it #REF!. */
function mapRangesCheck(node: ReturnType<typeof mapRefs>): ReturnType<typeof mapRefs> {
  const walk = (n: typeof node): typeof node => {
    switch (n.type) {
      case "range":
        return n.start.row > n.end.row || n.start.col > n.end.col ? { type: "err", value: "#REF!" } : n;
      case "call":
        return { ...n, args: n.args.map(walk) };
      case "bin":
        return { ...n, left: walk(n.left), right: walk(n.right) };
      case "unary":
      case "percent":
      case "paren":
        return { ...n, arg: walk(n.arg) } as typeof node;
      default:
        return n;
    }
  };
  return walk(node);
}

function shiftKeys<T>(obj: Record<string, T>, at: number, n: number): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(obj)) {
    const i = Number(k);
    if (i < at) out[k] = v;
    else if (n < 0 && i < at - n) continue;
    else out[i + n] = v;
  }
  return out;
}

function shiftRangeText(text: string, axis: Axis, at: number, n: number): string | null {
  const r = parseRange(text);
  if (!r) return text;
  const a = adjustRef({ row: r.r0, col: r.c0, absRow: false, absCol: false }, axis, at, n, "start");
  const b = adjustRef({ row: r.r1, col: r.c1, absRow: false, absCol: false }, axis, at, n, "end");
  if (!a || !b || a.row > b.row || a.col > b.col) return null;
  return rangeName({ r0: a.row, c0: a.col, r1: b.row, c1: b.col });
}

/** Inserts (n > 0) or deletes (n < 0) rows/columns at `at`, updating formulas on every sheet. */
export function shiftAxis(wb: Workbook, s: number, axis: Axis, at: number, n: number): OpResult {
  const target = wb.sheets[s]!;
  if (n > 0 && (axis === "row" ? target.rowCount + n > SHEET_LIMITS.maxRows : target.colCount + n > SHEET_LIMITS.maxCols)) {
    return { error: axis === "row" ? `A sheet can have at most ${SHEET_LIMITS.maxRows.toLocaleString()} rows.` : `A sheet can have at most ${SHEET_LIMITS.maxCols} columns.` };
  }
  const targetName = target.name.toLowerCase();
  const sheets = wb.sheets.map((sheet, i) => {
    const same = i === s;
    const applies = (name: string | undefined) => (name === undefined ? same : name.toLowerCase() === targetName);
    let cells: Sheet["cells"] = {};
    if (same && axis === "row") cells = shiftKeys(sheet.cells, at, n);
    else if (same && axis === "col") for (const [rk, row] of Object.entries(sheet.cells)) {
      const shifted = shiftKeys(row, at, n);
      if (Object.keys(shifted).length) cells[rk] = shifted;
    }
    else cells = sheet.cells;
    // Update formulas that point at the changed sheet.
    let changed = false;
    const updated: Sheet["cells"] = {};
    for (const [rk, row] of Object.entries(cells)) {
      let rowOut = row;
      for (const [ck, cell] of Object.entries(row)) {
        if (cell.f === undefined) continue;
        const f = adjustFormula(cell.f, axis, at, n, applies);
        if (f !== cell.f) {
          if (rowOut === row) rowOut = { ...row };
          rowOut[ck] = { ...cell, f };
          changed = true;
        }
      }
      updated[rk] = rowOut;
    }
    let next: Sheet = { ...sheet, cells: changed ? updated : cells };
    if (same) {
      if (axis === "row") {
        next = { ...next, rowCount: Math.max(1, next.rowCount + n), rowHeights: shiftKeys(next.rowHeights, at, n), frozenRows: next.frozenRows > at ? Math.max(at, next.frozenRows + n) : next.frozenRows };
      } else {
        next = {
          ...next,
          colCount: Math.max(1, next.colCount + n),
          colWidths: shiftKeys(next.colWidths, at, n),
          hiddenCols: next.hiddenCols.flatMap((c) => (c < at ? [c] : n < 0 && c < at - n ? [] : [c + n])),
          frozenCols: next.frozenCols > at ? Math.max(at, next.frozenCols + n) : next.frozenCols,
        };
      }
      if (next.filter) {
        const text = shiftRangeText(rangeName(next.filter.range), axis, at, n);
        const range = text ? parseRange(text) : null;
        next = { ...next, filter: range ? { range, rules: axis === "col" ? shiftKeys(next.filter.rules, at, n) : next.filter.rules } : null };
      }
      next = { ...next, charts: next.charts.flatMap((c) => {
        const range = shiftRangeText(c.range, axis, at, n);
        return range ? [{ ...c, range }] : [];
      }) };
    }
    return next;
  });
  return { wb: { ...wb, sheets } };
}

export const insertRows = (wb: Workbook, s: number, at: number, n = 1) => shiftAxis(wb, s, "row", at, n);
export const deleteRows = (wb: Workbook, s: number, at: number, n = 1) => shiftAxis(wb, s, "row", at, -n);
export const insertCols = (wb: Workbook, s: number, at: number, n = 1) => shiftAxis(wb, s, "col", at, n);
export const deleteCols = (wb: Workbook, s: number, at: number, n = 1) => shiftAxis(wb, s, "col", at, -n);

/* ------------------------------ Sheet layout ------------------------------ */

export function setColWidth(wb: Workbook, s: number, cols: number[], width: number): Workbook {
  const sheet = wb.sheets[s]!;
  const colWidths = { ...sheet.colWidths };
  for (const c of cols) colWidths[c] = Math.max(24, Math.min(800, Math.round(width)));
  return replaceSheet(wb, s, { ...sheet, colWidths });
}

export function setRowHeight(wb: Workbook, s: number, rows: number[], height: number): Workbook {
  const sheet = wb.sheets[s]!;
  const rowHeights = { ...sheet.rowHeights };
  for (const r of rows) rowHeights[r] = Math.max(16, Math.min(400, Math.round(height)));
  return replaceSheet(wb, s, { ...sheet, rowHeights });
}

export function hideCols(wb: Workbook, s: number, cols: number[], hidden: boolean): Workbook {
  const sheet = wb.sheets[s]!;
  const set = new Set(sheet.hiddenCols);
  for (const c of cols) {
    if (hidden) set.add(c);
    else set.delete(c);
  }
  return replaceSheet(wb, s, { ...sheet, hiddenCols: [...set].sort((a, b) => a - b) });
}

export function freeze(wb: Workbook, s: number, rows: number, cols: number): Workbook {
  const sheet = wb.sheets[s]!;
  return replaceSheet(wb, s, { ...sheet, frozenRows: Math.max(0, Math.min(rows, 50)), frozenCols: Math.max(0, Math.min(cols, 20)) });
}

/* --------------------------------- Sheets --------------------------------- */

/** Rewrites sheet names inside formulas on every sheet (rename → new name, delete → #REF!). */
function rewriteSheetRefs(wb: Workbook, from: string, to: string | null): Workbook {
  const lower = from.toLowerCase();
  const sheets = wb.sheets.map((sheet) => {
    let changed = false;
    const cells: Sheet["cells"] = {};
    for (const [rk, row] of Object.entries(sheet.cells)) {
      let out = row;
      for (const [ck, cell] of Object.entries(row)) {
        if (cell.f === undefined || !cell.f.toLowerCase().includes(lower.replace(/'/g, "''"))) continue;
        const ast = parseCached(cell.f);
        if (ast instanceof FormulaSyntaxError) continue;
        const next = printFormula(mapRefs(ast, (ref) => ref, (name) => (name !== undefined && name.toLowerCase() === lower ? to : name)));
        if (next !== cell.f) {
          if (out === row) out = { ...row };
          out[ck] = { ...cell, f: next };
          changed = true;
        }
      }
      cells[rk] = out;
    }
    return changed ? { ...sheet, cells } : sheet;
  });
  return { ...wb, sheets };
}

export function addSheet(wb: Workbook, name?: string): OpResult {
  if (wb.sheets.length >= SHEET_LIMITS.maxSheets) return { error: `A workbook can have at most ${SHEET_LIMITS.maxSheets} sheets.` };
  const sheet = createSheet(uniqueSheetName(wb, name ?? `Sheet${wb.sheets.length + 1}`));
  return { wb: { ...wb, sheets: [...wb.sheets, sheet], activeSheet: wb.sheets.length } };
}

export function renameSheet(wb: Workbook, s: number, name: string): OpResult {
  const problem = validateSheetName(wb, name, s);
  if (problem) return { error: problem };
  const old = wb.sheets[s]!.name;
  const renamed = replaceSheet(wb, s, { ...wb.sheets[s]!, name: name.trim() });
  return { wb: rewriteSheetRefs(renamed, old, name.trim()) };
}

export function duplicateSheet(wb: Workbook, s: number): OpResult {
  if (wb.sheets.length >= SHEET_LIMITS.maxSheets) return { error: `A workbook can have at most ${SHEET_LIMITS.maxSheets} sheets.` };
  const src = wb.sheets[s]!;
  const copy: Sheet = { ...structuredClone(src), id: createSheet("x").id, name: uniqueSheetName(wb, `${src.name.slice(0, 24)} copy`), charts: src.charts.map((c) => ({ ...c, id: `${c.id}-copy-${Date.now()}` })) };
  const sheets = [...wb.sheets];
  sheets.splice(s + 1, 0, copy);
  return limitCheck({ ...wb, sheets, activeSheet: s + 1 });
}

export function moveSheet(wb: Workbook, from: number, to: number): Workbook {
  if (to < 0 || to >= wb.sheets.length || from === to) return wb;
  const sheets = [...wb.sheets];
  const [moved] = sheets.splice(from, 1);
  sheets.splice(to, 0, moved!);
  const activeId = wb.sheets[wb.activeSheet]?.id;
  return { ...wb, sheets, activeSheet: Math.max(0, sheets.findIndex((x) => x.id === activeId)) };
}

export function deleteSheet(wb: Workbook, s: number): OpResult {
  if (wb.sheets.length <= 1) return { error: "A workbook needs at least one sheet." };
  const name = wb.sheets[s]!.name;
  const sheets = wb.sheets.filter((_, i) => i !== s);
  const next = { ...wb, sheets, activeSheet: Math.min(wb.activeSheet >= s && wb.activeSheet > 0 ? wb.activeSheet - 1 : wb.activeSheet, sheets.length - 1) };
  return { wb: rewriteSheetRefs(next, name, null) };
}

/* ------------------------------ Sort and filter ------------------------------ */

/**
 * Sorts the rows of a range by one column. Blanks always go last. Rows move
 * whole (with formats); formulas are shifted by the distance their row moved.
 */
export function sortRange(wb: Workbook, s: number, range: Range, byCol: number, ascending: boolean, hasHeader: boolean, engine: Engine = new Engine(wb)): Workbook {
  const r = normalizeRange(range);
  const start = hasHeader ? r.r0 + 1 : r.r0;
  if (start >= r.r1) return wb;
  const sheet = wb.sheets[s]!;
  const rows = Array.from({ length: r.r1 - start + 1 }, (_, i) => start + i);
  const keyOf = (row: number) => engine.value(s, row, byCol);
  const keyed = rows.map((row) => ({ row, key: keyOf(row) }));
  keyed.sort((a, b) => {
    const blankA = a.key === null || a.key === "";
    const blankB = b.key === null || b.key === "";
    if (blankA || blankB) return blankA === blankB ? a.row - b.row : blankA ? 1 : -1;
    const ea = isError(a.key);
    const eb = isError(b.key);
    if (ea || eb) return ea === eb ? a.row - b.row : ea ? 1 : -1;
    const c = compareValues(a.key, b.key);
    return c === 0 ? a.row - b.row : ascending ? c : -c;
  });
  const cells = { ...sheet.cells };
  const original = keyed.map(({ row }) => sheet.cells[row]);
  keyed.forEach(({ row: fromRow }, i) => {
    const toRow = start + i;
    const src = original[i];
    const rowCells = { ...(cells[toRow] ?? {}) };
    for (let c = r.c0; c <= r.c1; c++) delete rowCells[c];
    if (src) {
      for (const [ck, cell] of Object.entries(src)) {
        const c = Number(ck);
        if (c < r.c0 || c > r.c1) continue;
        rowCells[ck] = cell.f !== undefined ? { ...cell, f: shiftFormula(cell.f, toRow - fromRow, 0) } : cell;
      }
    }
    if (Object.keys(rowCells).length) cells[toRow] = rowCells;
    else delete cells[toRow];
  });
  return replaceSheet(wb, s, { ...sheet, cells });
}

/** The value type used by type filters. Dates are numbers shown with a date format. */
export function valueType(v: Value, isDate: boolean): "number" | "text" | "boolean" | "date" | "blank" | "error" {
  if (v === null || v === "") return "blank";
  if (isError(v)) return "error";
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "number") return isDate ? "date" : "number";
  return "text";
}

/** Row indexes hidden by the sheet's filter. */
export function filteredRows(wb: Workbook, s: number, engine: Engine): Set<number> {
  const sheet = wb.sheets[s]!;
  const hidden = new Set<number>();
  const f = sheet.filter;
  if (!f) return hidden;
  const rules = Object.entries(f.rules);
  if (!rules.length) return hidden;
  const last = Math.min(f.range.r1, sheet.rowCount - 1);
  for (let row = f.range.r0 + 1; row <= last; row++) {
    for (const [ck, rule] of rules) {
      const col = Number(ck);
      const v = engine.value(s, row, col);
      const st = styleOf(wb, getCell(sheet, row, col));
      if (!matchesRule(v, rule, st.numFmt === "date" || st.numFmt === "datetime", st)) {
        hidden.add(row);
        break;
      }
    }
  }
  return hidden;
}

export function matchesRule(v: Value, rule: FilterRule, isDate: boolean, style: Style = {}): boolean {
  const t = valueType(v, isDate);
  switch (rule.kind) {
    case "blank":
      return t === "blank";
    case "nonblank":
      return t !== "blank";
    case "type":
      return t === rule.type;
    case "values":
      return rule.values.includes(valueText(v, style));
  }
}

export function setFilter(wb: Workbook, s: number, range: Range | null): Workbook {
  const sheet = wb.sheets[s]!;
  return replaceSheet(wb, s, { ...sheet, filter: range ? { range: normalizeRange(range), rules: {} } : null });
}

export function setFilterRule(wb: Workbook, s: number, col: number, rule: FilterRule | null): Workbook {
  const sheet = wb.sheets[s]!;
  if (!sheet.filter) return wb;
  const rules = { ...sheet.filter.rules };
  if (rule) rules[col] = rule;
  else delete rules[col];
  return replaceSheet(wb, s, { ...sheet, filter: { ...sheet.filter, rules } });
}

/** Distinct display values in a filter column (for the value checklist). */
export function filterValues(wb: Workbook, s: number, col: number, engine: Engine, limit = 1000): { values: string[]; truncated: boolean } {
  const sheet = wb.sheets[s]!;
  const f = sheet.filter;
  if (!f) return { values: [], truncated: false };
  const set = new Set<string>();
  const last = Math.min(f.range.r1, sheet.rowCount - 1);
  for (let row = f.range.r0 + 1; row <= last; row++) {
    set.add(valueText(engine.value(s, row, col), styleOf(wb, getCell(sheet, row, col))));
    if (set.size > limit) return { values: [...set].sort(), truncated: true };
  }
  return { values: [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), truncated: false };
}

/* ------------------------------ Find & replace ------------------------------ */

export interface FindOptions {
  matchCase: boolean;
  wholeCell: boolean;
  /** Search formulas' text instead of their results. */
  inFormulas: boolean;
  allSheets: boolean;
}

export interface Match {
  sheet: number;
  row: number;
  col: number;
  text: string;
}

function matcher(query: string, o: Pick<FindOptions, "matchCase" | "wholeCell">) {
  const q = o.matchCase ? query : query.toLowerCase();
  return (text: string) => {
    const t = o.matchCase ? text : text.toLowerCase();
    return o.wholeCell ? t === q : t.includes(q);
  };
}

export function findAll(wb: Workbook, active: number, query: string, o: FindOptions, engine: Engine, limit = 10_000): Match[] {
  if (!query) return [];
  const test = matcher(query, o);
  const out: Match[] = [];
  const sheets = o.allSheets ? wb.sheets.map((_, i) => i) : [active];
  for (const s of sheets) {
    for (const [row, col, cell] of eachCell(wb.sheets[s]!)) {
      if (isEmptyCell(cell)) continue;
      const text = o.inFormulas && cell.f !== undefined ? `=${cell.f}` : valueText(engine.value(s, row, col), styleOf(wb, cell));
      if (test(text)) {
        out.push({ sheet: s, row, col, text });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

/**
 * Replaces text in constant text cells (and, with `inFormulas`, inside
 * formulas). Numbers, dates and formula results are not rewritten.
 */
export function replaceAll(wb: Workbook, active: number, query: string, replacement: string, o: FindOptions): { wb: Workbook; count: number; skipped: number } {
  if (!query) return { wb, count: 0, skipped: 0 };
  const flags = o.matchCase ? "g" : "gi";
  const re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);
  let count = 0;
  let skipped = 0;
  let next = wb;
  const sheets = o.allSheets ? wb.sheets.map((_, i) => i) : [active];
  for (const s of sheets) {
    let sheet = next.sheets[s]!;
    for (const [row, col, cell] of eachCell(sheet)) {
      if (cell.f !== undefined) {
        if (!o.inFormulas) continue;
        const text = cell.f;
        const replaced = o.wholeCell ? (matcher(query, o)(`=${text}`) ? replacement.replace(/^=/, "") : text) : text.replace(re, replacement);
        if (replaced === text) continue;
        if (parseCached(replaced) instanceof FormulaSyntaxError) {
          skipped++;
          continue;
        }
        sheet = withCell(sheet, row, col, { ...cell, f: replaced });
        count++;
        continue;
      }
      if (typeof cell.v !== "string") continue;
      const replaced = o.wholeCell ? (matcher(query, o)(cell.v) ? replacement : cell.v) : cell.v.replace(re, replacement);
      if (replaced === cell.v) continue;
      sheet = withCell(sheet, row, col, { ...cell, v: replaced });
      count++;
    }
    next = replaceSheet(next, s, sheet);
  }
  return { wb: next, count, skipped };
}

/** Parses "B12", "Sheet2!A1", "'Q1 Sales'!C3:D9" for Go to. */
export function parseGoTo(wb: Workbook, active: number, text: string): { sheet: number; range: Range } | null {
  const t = text.trim();
  const m = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(t);
  const sheetName = m ? (m[1]?.replace(/''/g, "'") ?? m[2]) : undefined;
  const ref = m ? m[3]! : t;
  const sheet = sheetName === undefined ? active : wb.sheets.findIndex((s) => s.name.toLowerCase() === sheetName.toLowerCase());
  if (sheet < 0) return null;
  const range = parseRange(ref);
  return range ? { sheet, range } : null;
}

export function sheetRef(wb: Workbook, s: number, range: Range): string {
  return `${quoteSheetName(wb.sheets[s]!.name)}!${rangeName(range)}`;
}
