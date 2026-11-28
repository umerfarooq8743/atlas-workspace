/*
 * Text comparison for the Text Compare & Diff tool. Pure functions: they run
 * on the main thread for small inputs and in `workers/text-diff.worker.ts`
 * for large ones.
 *
 * How it works
 * 1. Both texts are split into lines. Each line gets a comparison key built
 *    from the selected options (case, whitespace). Keys are only used for
 *    matching; the original text is always what is displayed.
 * 2. The keys are aligned with the Myers algorithm (`diff` package, minimal
 *    edit script, i.e. a longest common subsequence). Runs of removed and added
 *    lines form a "change" block; their lines are paired in order so a
 *    modified line appears next to its new version.
 * 3. In word and character modes, each paired line is refined into word or
 *    character segments.
 * 4. Statistics come from the same alignments (see `DiffStats.similarity`).
 *
 * Work is bounded: if two texts need more than `DIFF_LIMITS.maxEdits` edits
 * to align, the alignment stops and the result says so instead of guessing.
 */

import { diffArrays } from "diff";
import { countWords, graphemes, splitLines, WORD_PATTERN } from "./text";

export type DiffMode = "lines" | "words" | "chars";

export interface DiffOptions {
  mode: DiffMode;
  ignoreCase: boolean;
  /** Ignore all whitespace: "a  b", "a b" and "ab" compare equal. */
  ignoreWhitespace: boolean;
  /** Ignore spaces and tabs at the start and end of each line. */
  trimWhitespace: boolean;
  /** Leave empty and whitespace-only lines out of the comparison. */
  ignoreBlankLines: boolean;
}

export const DEFAULT_DIFF_OPTIONS: DiffOptions = { mode: "lines", ignoreCase: false, ignoreWhitespace: false, trimWhitespace: false, ignoreBlankLines: false };

export const DIFF_MODE_LABELS: Record<DiffMode, { label: string; unit: string; units: string }> = {
  lines: { label: "Line by line", unit: "line", units: "lines" },
  words: { label: "Word by word", unit: "word", units: "words" },
  chars: { label: "Character by character", unit: "character", units: "characters" },
};

export const DIFF_LIMITS = {
  /** Per text. Larger inputs are rejected with a message, never truncated. */
  maxChars: 1_000_000,
  maxLines: 50_000,
  /**
   * Maximum edit distance an alignment may explore. Myers' algorithm costs
   * roughly maxEdits² steps on very different texts (about 1 s at 2,000 in a
   * desktop browser), and a comparison runs up to three alignments.
   */
  maxEdits: 2_000,
  /** Line pairs longer than this (both sides together) are not refined into words/characters. */
  maxRefineChars: 10_000,
} as const;

/** Above this many characters (both texts together) the UI compares in a worker. */
export const WORKER_THRESHOLD = 20_000;

export interface Segment {
  text: string;
  type: "equal" | "added" | "removed";
}

export interface DiffLine {
  /** 1-based line number in its original text. */
  no: number;
  text: string;
}

export interface LinePair {
  left: DiffLine;
  right: DiffLine;
}

export type DiffBlock =
  | {
      type: "equal";
      lines: LinePair[];
    }
  | {
      type: "change";
      removed: DiffLine[];
      added: DiffLine[];
      /** For i < min(removed, added): word/character segments of removed[i] and added[i]; null when not refined. */
      refined: Array<{ left: Segment[]; right: Segment[] } | null>;
    };

export interface TextSide {
  characters: number;
  words: number;
  lines: number;
}

export type Similarity =
  /** `matched` units are common to both texts out of `total` = units(original) + units(modified); ratio = 2 × matched ÷ total. */
  | { exact: true; ratio: number; matched: number; total: number }
  /** The texts were too different to align within the limit; the true ratio is strictly below `below`. */
  | { exact: false; below: number; total: number };

export interface DiffStats {
  original: TextSide;
  modified: TextSide;
  addedLines: number;
  removedLines: number;
  /** null when the word alignment exceeded the limit. */
  addedWords: number | null;
  removedWords: number | null;
  /** Number of change blocks (consecutive changed lines count once). */
  changedSections: number;
  /** In units of the selected mode (lines, words or characters). */
  similarity: Similarity;
  identical: boolean;
}

export interface DiffLimits {
  maxEdits: number;
}

export interface DiffResult {
  options: DiffOptions;
  /** The edit limit the alignments used. */
  maxEdits: number;
  blocks: DiffBlock[];
  stats: DiffStats;
  /** True when the line alignment exceeded the limit and all lines are shown as replaced. */
  lineAlignmentLimited: boolean;
}

export class DiffInputError extends Error {}

/* --------------------------------- Tokenising --------------------------------- */

const isBlank = (line: string) => line.trim() === "";
const WS = /^\s+$/;

/** Splits a line into words, whitespace runs and single punctuation/emoji graphemes. */
export function tokenizeWords(text: string): string[] {
  const out: string[] = [];
  const re = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*|\s+|[^\s\p{L}\p{M}\p{N}]+/gu;
  for (const m of text.matchAll(re)) {
    const t = m[0];
    if (/^[\p{L}\p{M}\p{N}]/u.test(t) || WS.test(t)) out.push(t);
    else out.push(...graphemes(t));
  }
  return out;
}

function lineKey(line: string, o: DiffOptions): string {
  let k = line;
  if (o.ignoreWhitespace) k = k.replace(/\s+/g, "");
  else if (o.trimWhitespace) k = k.trim();
  return o.ignoreCase ? k.toLowerCase() : k;
}

function tokenKey(token: string, o: DiffOptions): string {
  if (WS.test(token) && (o.ignoreWhitespace || o.trimWhitespace)) return " ";
  return o.ignoreCase ? token.toLowerCase() : token;
}

/* --------------------------------- Alignment ---------------------------------- */

interface Alignment {
  /** Runs over the two key arrays: kind, start index in a, start index in b, length. */
  runs: Array<{ kind: "equal" | "removed" | "added"; a: number; b: number; count: number }>;
  matched: number;
}

/** Myers alignment of two key arrays; null when more than `maxEdits` edits would be needed. */
export function align(a: readonly string[], b: readonly string[], maxEdits: number = DIFF_LIMITS.maxEdits): Alignment | null {
  const changes = diffArrays(a as string[], b as string[], { maxEditLength: maxEdits });
  if (!changes) return null;
  const runs: Alignment["runs"] = [];
  let ia = 0;
  let ib = 0;
  let matched = 0;
  for (const c of changes) {
    const count = c.count;
    if (c.added) {
      runs.push({ kind: "added", a: ia, b: ib, count });
      ib += count;
    } else if (c.removed) {
      runs.push({ kind: "removed", a: ia, b: ib, count });
      ia += count;
    } else {
      runs.push({ kind: "equal", a: ia, b: ib, count });
      ia += count;
      ib += count;
      matched += count;
    }
  }
  return { runs, matched };
}

function similarityFrom(alignment: Alignment | null, lenA: number, lenB: number, maxEdits: number): Similarity {
  const total = lenA + lenB;
  if (total === 0) return { exact: true, ratio: 1, matched: 0, total: 0 };
  if (!alignment) {
    // Edit distance D > maxEdits, and matched = (total − D) / 2, so ratio = 1 − D/total < 1 − maxEdits/total.
    return { exact: false, below: Math.max(0, 1 - maxEdits / total), total };
  }
  return { exact: true, ratio: (2 * alignment.matched) / total, matched: alignment.matched, total };
}

/* ------------------------------ Line refinement ------------------------------- */

function mergeSegments(segments: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const s of segments) {
    if (!s.text) continue;
    const last = out[out.length - 1];
    if (last && last.type === s.type) last.text += s.text;
    else out.push({ ...s });
  }
  return out;
}

/**
 * Word or character segments for one modified line pair. Whitespace-only
 * changes are shown as unchanged when whitespace is ignored.
 */
export function refineLine(left: string, right: string, options: DiffOptions, maxEdits: number = DIFF_LIMITS.maxEdits): { left: Segment[]; right: Segment[] } | null {
  if (left.length + right.length > DIFF_LIMITS.maxRefineChars) return null;
  const split = options.mode === "chars" ? graphemes : tokenizeWords;
  const ta = split(left);
  const tb = split(right);
  const alignment = align(
    ta.map((t) => tokenKey(t, options)),
    tb.map((t) => tokenKey(t, options)),
    maxEdits,
  );
  if (!alignment) return null;
  const neutral = (text: string) => (options.ignoreWhitespace || options.trimWhitespace) && WS.test(text);
  const l: Segment[] = [];
  const r: Segment[] = [];
  for (const run of alignment.runs) {
    if (run.kind === "equal") {
      l.push({ type: "equal", text: ta.slice(run.a, run.a + run.count).join("") });
      r.push({ type: "equal", text: tb.slice(run.b, run.b + run.count).join("") });
    } else if (run.kind === "removed") {
      const text = ta.slice(run.a, run.a + run.count).join("");
      l.push({ type: neutral(text) ? "equal" : "removed", text });
    } else {
      const text = tb.slice(run.b, run.b + run.count).join("");
      r.push({ type: neutral(text) ? "equal" : "added", text });
    }
  }
  return { left: mergeSegments(l), right: mergeSegments(r) };
}

/* --------------------------------- Comparing ---------------------------------- */

export function validateDiffInput(original: string, modified: string): void {
  for (const [name, text] of [
    ["original", original],
    ["modified", modified],
  ] as const) {
    if (text.length > DIFF_LIMITS.maxChars) throw new DiffInputError(`The ${name} text has ${text.length.toLocaleString("en-US")} characters. The limit is ${DIFF_LIMITS.maxChars.toLocaleString("en-US")} per side.`);
    const lines = text ? splitLines(text).length : 0;
    if (lines > DIFF_LIMITS.maxLines) throw new DiffInputError(`The ${name} text has ${lines.toLocaleString("en-US")} lines. The limit is ${DIFF_LIMITS.maxLines.toLocaleString("en-US")} per side.`);
  }
}

function sideOf(text: string): TextSide {
  return { characters: graphemes(text).length, words: countWords(text), lines: text ? splitLines(text).length : 0 };
}

/** The text that word and character similarity are measured on, after the selected normalisation. */
function comparableText(lines: DiffLine[], o: DiffOptions): string {
  return lines.map((l) => lineKey(l.text, o)).join("\n");
}

function wordUnits(text: string, o: DiffOptions): string[] {
  const words = text.match(WORD_PATTERN) ?? [];
  return o.ignoreCase ? words.map((w) => w.toLowerCase()) : words;
}

function charUnits(text: string, o: DiffOptions): string[] {
  const chars = graphemes(text);
  return o.ignoreWhitespace ? chars.filter((c) => !WS.test(c)) : chars;
}

export function compareTexts(original: string, modified: string, options: DiffOptions = DEFAULT_DIFF_OPTIONS, limits: DiffLimits = DIFF_LIMITS): DiffResult {
  const { maxEdits } = limits;
  validateDiffInput(original, modified);
  const toLines = (text: string): DiffLine[] => (text ? splitLines(text) : []).map((t, i) => ({ no: i + 1, text: t }));
  let left = toLines(original);
  let right = toLines(modified);
  if (options.ignoreBlankLines) {
    left = left.filter((l) => !isBlank(l.text));
    right = right.filter((l) => !isBlank(l.text));
  }

  const lineAlignment = align(
    left.map((l) => lineKey(l.text, options)),
    right.map((l) => lineKey(l.text, options)),
    maxEdits,
  );
  const runs = lineAlignment?.runs ?? [
    ...(left.length ? [{ kind: "removed" as const, a: 0, b: 0, count: left.length }] : []),
    ...(right.length ? [{ kind: "added" as const, a: left.length, b: 0, count: right.length }] : []),
  ];

  const blocks: DiffBlock[] = [];
  let addedLines = 0;
  let removedLines = 0;
  let pending: { removed: DiffLine[]; added: DiffLine[] } | null = null;
  const flush = () => {
    if (!pending) return;
    const pairs = Math.min(pending.removed.length, pending.added.length);
    const refined = options.mode === "lines" ? Array.from({ length: pairs }, () => null) : Array.from({ length: pairs }, (_, i) => refineLine(pending!.removed[i]!.text, pending!.added[i]!.text, options, maxEdits));
    blocks.push({ type: "change", removed: pending.removed, added: pending.added, refined });
    pending = null;
  };
  for (const run of runs) {
    if (run.kind === "equal") {
      flush();
      const lines = Array.from({ length: run.count }, (_, i) => ({ left: left[run.a + i]!, right: right[run.b + i]! }));
      blocks.push({ type: "equal", lines });
    } else {
      pending ??= { removed: [], added: [] };
      if (run.kind === "removed") {
        pending.removed.push(...left.slice(run.a, run.a + run.count));
        removedLines += run.count;
      } else {
        pending.added.push(...right.slice(run.b, run.b + run.count));
        addedLines += run.count;
      }
    }
  }
  flush();

  // Words are compared across the whole text, so re-wrapped paragraphs still match word for word.
  const wa = wordUnits(original, options);
  const wb = wordUnits(modified, options);
  const wordAlignment = align(wa, wb, maxEdits);
  let addedWords: number | null = null;
  let removedWords: number | null = null;
  if (wordAlignment) {
    addedWords = wb.length - wordAlignment.matched;
    removedWords = wa.length - wordAlignment.matched;
  }

  let similarity: Similarity;
  if (options.mode === "lines") {
    similarity = similarityFrom(lineAlignment, left.length, right.length, maxEdits);
  } else if (options.mode === "words") {
    similarity = similarityFrom(wordAlignment, wa.length, wb.length, maxEdits);
  } else {
    const ca = charUnits(comparableText(left, options), options);
    const cb = charUnits(comparableText(right, options), options);
    similarity = similarityFrom(align(ca, cb, maxEdits), ca.length, cb.length, maxEdits);
  }

  const changedSections = blocks.filter((b) => b.type === "change").length;
  return {
    options,
    maxEdits,
    blocks,
    lineAlignmentLimited: lineAlignment === null,
    stats: {
      original: sideOf(original),
      modified: sideOf(modified),
      addedLines,
      removedLines,
      addedWords,
      removedWords,
      changedSections,
      similarity,
      identical: changedSections === 0,
    },
  };
}

/* ------------------------------- Display helpers ------------------------------ */

/**
 * Formats a similarity for display. Non-identical texts never show 100%:
 * the value is rounded down to one decimal place.
 */
export function formatSimilarity(similarity: Similarity): string {
  if (!similarity.exact) return `below ${(Math.floor(similarity.below * 1000) / 10).toFixed(1)}%`;
  if (similarity.ratio === 1) return "100%";
  return `${(Math.floor(similarity.ratio * 1000) / 10).toFixed(1)}%`;
}

export type ViewItem =
  | { kind: "equal"; pair: LinePair }
  | { kind: "collapsed"; count: number; blockIndex: number; from: number }
  | { kind: "change"; block: Extract<DiffBlock, { type: "change" }>; changeIndex: number; blockIndex: number };

/**
 * Turns blocks into display items. With `collapse`, unchanged runs keep only
 * `context` lines next to each change; the rest becomes one "N unchanged
 * lines" item. `expanded` holds block indexes the user chose to show in full.
 */
export function viewItems(blocks: readonly DiffBlock[], opts: { collapse: boolean; context: number; expanded?: ReadonlySet<number> }): ViewItem[] {
  const items: ViewItem[] = [];
  let changeIndex = 0;
  blocks.forEach((block, blockIndex) => {
    if (block.type === "change") {
      items.push({ kind: "change", block, changeIndex: changeIndex++, blockIndex });
      return;
    }
    const n = block.lines.length;
    const first = blockIndex === 0;
    const last = blockIndex === blocks.length - 1;
    const head = first ? 0 : opts.context;
    const tail = last ? 0 : opts.context;
    if (!opts.collapse || opts.expanded?.has(blockIndex) || n <= head + tail + 1 || blocks.length === 1) {
      for (const pair of block.lines) items.push({ kind: "equal", pair });
      return;
    }
    for (const pair of block.lines.slice(0, head)) items.push({ kind: "equal", pair });
    items.push({ kind: "collapsed", count: n - head - tail, blockIndex, from: head });
    for (const pair of block.lines.slice(n - tail)) items.push({ kind: "equal", pair });
  });
  return items;
}

/* ---------------------------------- Report ------------------------------------ */

function optionSummary(o: DiffOptions): string {
  const parts = [o.ignoreCase ? "case ignored" : "case-sensitive"];
  if (o.ignoreWhitespace) parts.push("all whitespace ignored");
  else if (o.trimWhitespace) parts.push("leading/trailing whitespace ignored");
  if (o.ignoreBlankLines) parts.push("blank lines ignored");
  return parts.join(", ");
}

const fmt = (n: number) => n.toLocaleString("en-US");

/** How the similarity figure was obtained, e.g. "2 × 2 common lines ÷ 5 lines in both texts". */
export function similarityExplanation(result: DiffResult): string {
  const s = result.stats.similarity;
  const { units } = DIFF_MODE_LABELS[result.options.mode];
  if (!s.exact) return `more than ${fmt(result.maxEdits)} ${units} differ, so the texts were not aligned exactly`;
  if (s.total === 0) return "both texts are empty";
  return `2 × ${fmt(s.matched)} common ${units} ÷ ${fmt(s.total)} ${units} in both texts`;
}

export function similarityDetail(result: DiffResult): string {
  const s = result.stats.similarity;
  const why = similarityExplanation(result);
  return s.exact && s.total > 0 ? `${formatSimilarity(s)} (${why})` : `${formatSimilarity(s)}: ${why}`;
}

/** A short plain-text summary of the statistics, for the clipboard. */
export function comparisonSummary(result: DiffResult): string {
  const { stats, options } = result;
  const words = (n: number | null) => (n === null ? "too many to count" : fmt(n));
  return [
    `Text comparison (${DIFF_MODE_LABELS[options.mode].label.toLowerCase()}; ${optionSummary(options)})`,
    `Similarity: ${similarityDetail(result)}`,
    `Changed sections: ${fmt(stats.changedSections)}`,
    `Lines: +${fmt(stats.addedLines)} added, −${fmt(stats.removedLines)} removed`,
    `Words: +${words(stats.addedWords)} added, −${words(stats.removedWords)} removed`,
    `Original: ${fmt(stats.original.words)} words, ${fmt(stats.original.characters)} characters, ${fmt(stats.original.lines)} lines`,
    `Modified: ${fmt(stats.modified.words)} words, ${fmt(stats.modified.characters)} characters, ${fmt(stats.modified.lines)} lines`,
  ].join("\n");
}

/**
 * Unified diff (`--- / +++ / @@` hunks with `context` lines). Line numbers refer
 * to the original texts. With normalisation options or ignored blank lines it
 * is a readable report rather than a patch for `patch`.
 */
export function unifiedDiff(result: DiffResult, context = 3): string {
  const out = ["--- Original", "+++ Modified"];
  if (result.stats.identical) {
    out.push("(no differences)");
    return out.join("\n");
  }
  type Line = { prefix: " " | "-" | "+"; text: string; left?: number; right?: number };
  type Hunk = { lines: Line[]; beforeLeft: number; beforeRight: number };
  const hunks: Hunk[] = [];
  // Last line numbers seen so far, for the "-N,0" form when a hunk has no lines on one side.
  let lastLeft = 0;
  let lastRight = 0;
  let current: Hunk = { lines: [], beforeLeft: 0, beforeRight: 0 };
  const push = (line: Line) => {
    if (current.lines.length === 0) current = { lines: [], beforeLeft: lastLeft, beforeRight: lastRight };
    current.lines.push(line);
    if (line.left !== undefined) lastLeft = line.left;
    if (line.right !== undefined) lastRight = line.right;
  };
  for (const item of viewItems(result.blocks, { collapse: true, context })) {
    if (item.kind === "collapsed") {
      if (current.lines.length) hunks.push(current);
      current = { lines: [], beforeLeft: 0, beforeRight: 0 };
      const block = result.blocks[item.blockIndex];
      const skippedLast = block?.type === "equal" ? block.lines[item.from + item.count - 1] : undefined;
      if (skippedLast) {
        lastLeft = skippedLast.left.no;
        lastRight = skippedLast.right.no;
      }
    } else if (item.kind === "equal") {
      push({ prefix: " ", text: item.pair.right.text, left: item.pair.left.no, right: item.pair.right.no });
    } else {
      for (const l of item.block.removed) push({ prefix: "-", text: l.text, left: l.no });
      for (const l of item.block.added) push({ prefix: "+", text: l.text, right: l.no });
    }
  }
  if (current.lines.length) hunks.push(current);
  for (const hunk of hunks) {
    if (!hunk.lines.some((l) => l.prefix !== " ")) continue;
    const range = (key: "left" | "right", before: number) => {
      const lines = hunk.lines.filter((l) => l[key] !== undefined);
      return lines.length ? `${lines[0]![key]},${lines.length}` : `${before},0`;
    };
    out.push(`@@ -${range("left", hunk.beforeLeft)} +${range("right", hunk.beforeRight)} @@`);
    for (const l of hunk.lines) out.push(`${l.prefix}${l.text}`);
  }
  return out.join("\n");
}

/** The downloadable plain-text report: summary, statistics and the unified diff. */
export function diffReport(result: DiffResult, context = 3): string {
  return [
    "Toolnest text comparison report",
    "Generated in your browser. The texts were not uploaded anywhere.",
    "",
    comparisonSummary(result),
    "",
    "Similarity = 2 × units common to both texts ÷ (units in original + units in modified),",
    `where units are ${DIFF_MODE_LABELS[result.options.mode].units} after the options above and common units come from a minimal (Myers) alignment.`,
    result.lineAlignmentLimited ? `\nNote: more than ${fmt(result.maxEdits)} lines differ, so all lines are shown as replaced.` : "",
    "",
    unifiedDiff(result, context),
    "",
  ].join("\n");
}
