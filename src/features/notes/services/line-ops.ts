/*
 * Notepad++-style line operations. Pure functions over text so they can be
 * applied to a selection (or the whole note) and unit tested.
 */

export type LineOp =
  | "sort-asc"
  | "sort-desc"
  | "sort-natural"
  | "sort-length"
  | "reverse"
  | "dedupe"
  | "remove-empty"
  | "trim-trailing"
  | "trim-both"
  | "join"
  | "uppercase"
  | "lowercase"
  | "titlecase"
  | "invert-case"
  | "number"
  | "tabs-to-spaces"
  | "spaces-to-tabs";

export const LINE_OPS: Array<{ id: LineOp; label: string; group: "Sort" | "Clean up" | "Case" | "Other" }> = [
  { id: "sort-asc", label: "Sort lines A → Z", group: "Sort" },
  { id: "sort-desc", label: "Sort lines Z → A", group: "Sort" },
  { id: "sort-natural", label: "Sort lines naturally (2 before 10)", group: "Sort" },
  { id: "sort-length", label: "Sort lines by length", group: "Sort" },
  { id: "reverse", label: "Reverse line order", group: "Sort" },
  { id: "dedupe", label: "Remove duplicate lines", group: "Clean up" },
  { id: "remove-empty", label: "Remove empty lines", group: "Clean up" },
  { id: "trim-trailing", label: "Trim trailing spaces", group: "Clean up" },
  { id: "trim-both", label: "Trim leading and trailing spaces", group: "Clean up" },
  { id: "tabs-to-spaces", label: "Tabs → spaces", group: "Clean up" },
  { id: "spaces-to-tabs", label: "Leading spaces → tabs", group: "Clean up" },
  { id: "uppercase", label: "UPPERCASE", group: "Case" },
  { id: "lowercase", label: "lowercase", group: "Case" },
  { id: "titlecase", label: "Title Case", group: "Case" },
  { id: "invert-case", label: "iNVERT cASE", group: "Case" },
  { id: "join", label: "Join lines", group: "Other" },
  { id: "number", label: "Number lines", group: "Other" },
];

const collator = new Intl.Collator(undefined, { sensitivity: "base" });
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Applies a line operation. Line endings are normalised to "\n" in the result. */
export function applyLineOp(text: string, op: LineOp, tabSize = 4): string {
  const lines = text.split(/\r\n|\r|\n/);
  switch (op) {
    case "sort-asc":
      return [...lines].sort(collator.compare).join("\n");
    case "sort-desc":
      return [...lines].sort((a, b) => collator.compare(b, a)).join("\n");
    case "sort-natural":
      return [...lines].sort(natural.compare).join("\n");
    case "sort-length":
      return [...lines].sort((a, b) => a.length - b.length).join("\n");
    case "reverse":
      return [...lines].reverse().join("\n");
    case "dedupe": {
      const seen = new Set<string>();
      return lines.filter((l) => (seen.has(l) ? false : (seen.add(l), true))).join("\n");
    }
    case "remove-empty":
      return lines.filter((l) => l.trim() !== "").join("\n");
    case "trim-trailing":
      return lines.map((l) => l.replace(/[ \t]+$/, "")).join("\n");
    case "trim-both":
      return lines.map((l) => l.trim()).join("\n");
    case "join":
      return lines.map((l) => l.trim()).filter(Boolean).join(" ");
    case "uppercase":
      return text.toUpperCase();
    case "lowercase":
      return text.toLowerCase();
    case "titlecase":
      return text.toLowerCase().replace(/(^|[\s\-_/(["'])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
    case "invert-case":
      return [...text].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");
    case "number": {
      const width = String(lines.length).length;
      return lines.map((l, i) => `${String(i + 1).padStart(width, " ")}. ${l}`).join("\n");
    }
    case "tabs-to-spaces":
      return text.replace(/\t/g, " ".repeat(tabSize));
    case "spaces-to-tabs":
      return lines.map((l) => l.replace(/^ +/, (m) => "\t".repeat(Math.floor(m.length / tabSize)) + " ".repeat(m.length % tabSize))).join("\n");
  }
}

export type LineEnding = "LF" | "CRLF" | "CR";

/** Dominant line ending of a text (LF when there are no line breaks). */
export function detectLineEnding(text: string): LineEnding {
  const crlf = (text.match(/\r\n/g) ?? []).length;
  const cr = (text.match(/\r(?!\n)/g) ?? []).length;
  const lf = (text.match(/(?<!\r)\n/g) ?? []).length;
  if (crlf > lf && crlf >= cr) return "CRLF";
  if (cr > lf && cr > crlf) return "CR";
  return "LF";
}

export function convertLineEndings(text: string, to: LineEnding): string {
  const normalized = text.replace(/\r\n|\r/g, "\n");
  return to === "LF" ? normalized : normalized.replace(/\n/g, to === "CRLF" ? "\r\n" : "\r");
}

/** Line (1-based) and column (1-based, counting code points) of an offset. */
export function cursorPosition(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, Math.min(offset, text.length)));
  const lines = before.split(/\r\n|\r|\n/);
  return { line: lines.length, column: [...lines[lines.length - 1]!].length + 1 };
}

/** Languages offered for code notes, with file extensions for downloads. */
export const NOTE_LANGUAGES = [
  { id: "plain", label: "Plain text", ext: "txt" },
  { id: "markdown", label: "Markdown", ext: "md" },
  { id: "javascript", label: "JavaScript", ext: "js" },
  { id: "typescript", label: "TypeScript", ext: "ts" },
  { id: "json", label: "JSON", ext: "json" },
  { id: "html", label: "HTML", ext: "html" },
  { id: "css", label: "CSS", ext: "css" },
  { id: "xml", label: "XML", ext: "xml" },
  { id: "sql", label: "SQL", ext: "sql" },
] as const;

export type NoteLanguage = (typeof NOTE_LANGUAGES)[number]["id"];

/** Guesses a language from a file name, for opened files. */
export function languageFromFilename(name: string): NoteLanguage {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, NoteLanguage> = { md: "markdown", markdown: "markdown", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript", json: "json", html: "html", htm: "html", css: "css", xml: "xml", svg: "xml", sql: "sql" };
  return map[ext] ?? "plain";
}
