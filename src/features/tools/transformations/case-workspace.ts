/*
 * State for the Case Converter workspace: an original text, a target case and
 * an editable output with undo/redo. Pure functions only (no React, no DOM),
 * so every rule below is unit tested directly.
 *
 * The rule that protects manual work:
 *   - While the output still equals the last conversion ("live"), changing the
 *     original text or the case style converts again automatically.
 *   - As soon as the output differs from that conversion ("edited"), nothing
 *     overwrites it except an explicit Regenerate (or Reset output), and both
 *     can be undone.
 */

import { historyReducer, type HistoryState } from "@/hooks/use-history";
import { convertCase, findReplace, joinLines, removeDuplicateLines, removeEmptyLines, sentencesToLines, splitLines, trimWhitespace, type CaseMode } from "./text";

export const OUTPUT_HISTORY_LIMIT = 150;
/** Typing pauses longer than this start a new undo step. */
export const TYPING_COALESCE_MS = 900;

export interface Conversion {
  source: string;
  mode: CaseMode;
  output: string;
}

export interface CaseWorkspaceState {
  source: string;
  mode: CaseMode;
  /** `history.present` is the text in the output editor. */
  history: HistoryState<string>;
  /** The most recent conversion written to the output. */
  generated: Conversion;
}

export type CaseWorkspaceAction =
  | { type: "source"; value: string }
  | { type: "mode"; mode: CaseMode }
  /** Typing in the output; consecutive keystrokes share one undo step. */
  | { type: "edit"; value: string; now: number }
  /** A toolbar operation, clear or find & replace; always its own undo step. */
  | { type: "replace"; value: string; now: number }
  | { type: "regenerate"; now: number }
  | { type: "undo" }
  | { type: "redo" };

export type CaseWorkspaceStatus = "live" | "edited" | "stale";

export function initCaseWorkspace(source: string, mode: CaseMode): CaseWorkspaceState {
  const output = convertCase(source, mode);
  return { source, mode, generated: { source, mode, output }, history: { past: [], present: output, future: [], lastGroup: null, lastAt: 0 } };
}

export const outputOf = (state: CaseWorkspaceState): string => state.history.present;

/** The output no longer equals the last conversion (typed in, cleaned up, cleared…). */
export function isEdited(state: CaseWorkspaceState): boolean {
  return state.history.present !== state.generated.output;
}

/** The original text or case style changed after the last conversion. */
export function isStale(state: CaseWorkspaceState): boolean {
  return state.generated.source !== state.source || state.generated.mode !== state.mode;
}

export function workspaceStatus(state: CaseWorkspaceState): CaseWorkspaceStatus {
  if (!isEdited(state)) return "live";
  return isStale(state) ? "stale" : "edited";
}

function record(state: CaseWorkspaceState, value: string, now: number, group?: string): HistoryState<string> {
  return historyReducer(state.history, { type: "set", updater: () => value, group, now, coalesceMs: TYPING_COALESCE_MS, limit: OUTPUT_HISTORY_LIMIT });
}

/** Live mode: an untouched output follows the original text without adding undo steps. */
function settle(state: CaseWorkspaceState): CaseWorkspaceState {
  if (isEdited(state) || !isStale(state)) return state;
  const output = convertCase(state.source, state.mode);
  return { ...state, generated: { source: state.source, mode: state.mode, output }, history: { ...state.history, present: output, lastGroup: null } };
}

export function caseWorkspaceReducer(state: CaseWorkspaceState, action: CaseWorkspaceAction): CaseWorkspaceState {
  switch (action.type) {
    case "source":
      return action.value === state.source ? state : settle({ ...state, source: action.value });
    case "mode":
      return action.mode === state.mode ? state : settle({ ...state, mode: action.mode });
    case "edit": {
      const history = record(state, action.value, action.now, "typing");
      return history === state.history ? state : { ...state, history };
    }
    case "replace": {
      const history = record(state, action.value, action.now);
      return history === state.history ? state : { ...state, history };
    }
    case "regenerate": {
      const output = convertCase(state.source, state.mode);
      return { ...state, generated: { source: state.source, mode: state.mode, output }, history: record(state, output, action.now) };
    }
    case "undo":
    case "redo": {
      const history = historyReducer(state.history, action);
      return history === state.history ? state : settle({ ...state, history });
    }
  }
}

/* ------------------------------ Selection editing ----------------------------- */

export interface TextSelection {
  start: number;
  end: number;
}

export interface EditResult {
  text: string;
  /** Where the selection should be afterwards. */
  selection: TextSelection;
  changed: boolean;
}

const clamp = (n: number, max: number) => Math.min(Math.max(0, Math.trunc(n) || 0), max);

/**
 * Applies `fn` to the selected text, or to the whole text when nothing is
 * selected. The replaced text stays selected so another action can follow.
 */
export function applyToSelection(text: string, selection: TextSelection, fn: (value: string) => string): EditResult {
  const a = clamp(selection.start, text.length);
  const b = clamp(selection.end, text.length);
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  if (start === end) {
    const next = fn(text);
    const caret = Math.min(start, next.length);
    return { text: next, selection: { start: caret, end: caret }, changed: next !== text };
  }
  const original = text.slice(start, end);
  const replaced = fn(original);
  return { text: text.slice(0, start) + replaced + text.slice(end), selection: { start, end: start + replaced.length }, changed: replaced !== original };
}

/** The region of `next` that differs from `prev` (common prefix and suffix removed). Used to place the caret after undo/redo. */
export function changedRange(prev: string, next: string): TextSelection {
  let start = 0;
  const max = Math.min(prev.length, next.length);
  while (start < max && prev.charCodeAt(start) === next.charCodeAt(start)) start++;
  let suffix = 0;
  while (suffix < max - start && prev.charCodeAt(prev.length - 1 - suffix) === next.charCodeAt(next.length - 1 - suffix)) suffix++;
  return { start, end: next.length - suffix };
}

/* ------------------------------ Output operations ----------------------------- */

export type OutputOperationId = "trim" | "collapse-spaces" | "remove-empty-lines" | "remove-duplicate-lines" | "join-lines" | "sentence-lines";

export interface OutputOperation {
  id: OutputOperationId;
  label: string;
  description: string;
  run: (value: string) => string;
}

/** Reuses the same transformations as the standalone Text & Writing tools. */
export const OUTPUT_OPERATIONS: readonly OutputOperation[] = [
  { id: "trim", label: "Trim whitespace", description: "Remove spaces at the start and end of every line", run: (v) => trimWhitespace(v, { lines: true, collapse: false, tabs: false, whole: true }) },
  { id: "collapse-spaces", label: "Remove extra spaces", description: "Turn runs of spaces and tabs into one space", run: (v) => trimWhitespace(v, { lines: false, collapse: true, tabs: false, whole: false }) },
  { id: "remove-empty-lines", label: "Remove empty lines", description: "Delete blank and whitespace-only lines", run: (v) => removeEmptyLines(v, { mode: "all", whitespaceOnly: true }) },
  { id: "remove-duplicate-lines", label: "Remove duplicate lines", description: "Keep the first copy of each line; blank lines stay", run: (v) => removeDuplicateLines(v, { caseSensitive: true, trim: false, keepEmpty: true }).output },
  { id: "join-lines", label: "Join lines", description: "Replace line breaks with spaces", run: joinLines },
  { id: "sentence-lines", label: "One sentence per line", description: "Start a new line after each sentence", run: sentencesToLines },
];

const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
const lineCount = (v: string) => (v ? splitLines(v).length : 0);

/** Short feedback for a completed operation, e.g. "Removed 3 lines". */
export function describeChange(before: string, after: string): string {
  if (before === after) return "Nothing to change";
  const lines = lineCount(after) - lineCount(before);
  if (lines < 0) return `Removed ${plural(-lines, "line")}`;
  if (lines > 0) return `Split into ${plural(lineCount(after), "line")}`;
  const chars = after.length - before.length;
  if (chars < 0) return `Removed ${plural(-chars, "character")}`;
  if (chars > 0) return `Added ${plural(chars, "character")}`;
  return "Updated";
}

export interface ReplaceRequest {
  find: string;
  replace: string;
  caseSensitive: boolean;
  wholeWord: boolean;
}

/** Plain-text find & replace in the selection (or everything). Regular expressions live in the Find & Replace tool, where they run in a worker. */
export function replaceInText(text: string, selection: TextSelection, request: ReplaceRequest): { result: EditResult; count: number } {
  let count = 0;
  const result = applyToSelection(text, selection, (value) => {
    const r = findReplace(value, { ...request, regex: false, multiline: false });
    count = r.count;
    return r.output;
  });
  return { result, count };
}
