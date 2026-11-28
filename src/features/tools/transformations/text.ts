/*
 * Pure text transformations. No DOM access, so everything here is unit
 * tested directly and can run in a worker if ever needed.
 */

/* --------------------------------- Graphemes --------------------------------- */

const segmenter: Intl.Segmenter | null = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** Splits into user-perceived characters, so emoji and accents stay intact. */
export function graphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
  return Array.from(text);
}

/* ------------------------------- Word splitting ------------------------------ */

/**
 * Splits identifiers and prose into words for programming cases.
 * - Separators: whitespace, `_`, `-`, `.`, `/`, `\` and other punctuation.
 * - camelCase boundaries: "fooBar" → foo, Bar
 * - Acronyms: "XMLHttpRequest" → XML, Http, Request; "getHTTPResponse" → get, HTTP, Response
 * - Digits stay attached to the preceding word: "version2Beta" → version2, Beta
 * - Apostrophes inside words are dropped: "don't" → dont
 */
export function splitWords(input: string): string[] {
  const words: string[] = [];
  const chunks = input.replace(/['’]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  for (const chunk of chunks) {
    const parts = chunk.match(/\p{Lu}+(?=\p{Lu}\p{Ll})|\p{Lu}?\p{Ll}+\p{N}*|\p{Lu}+\p{N}*|\p{N}+\p{Ll}*|\p{Lo}+\p{N}*|[\p{L}\p{N}]+/gu);
    if (parts) words.push(...parts);
  }
  return words;
}

const lower = (s: string) => s.toLowerCase();
const upper = (s: string) => s.toUpperCase();
const capitalize = (s: string) => {
  const [first = "", ...rest] = Array.from(s);
  return first.toUpperCase() + rest.join("").toLowerCase();
};
const isAcronym = (w: string) => w.length > 1 && w === w.toUpperCase() && /\p{Lu}/u.test(w);

/* -------------------------------- Case modes --------------------------------- */

export type CaseGroup = "writing" | "code" | "playful";

export const CASE_GROUPS: ReadonlyArray<{ id: CaseGroup; label: string }> = [
  { id: "writing", label: "Writing" },
  { id: "code", label: "Programming" },
  { id: "playful", label: "Playful" },
];

/**
 * Every case style, once. `aliases` are other common names for the same
 * style (e.g. SCREAMING_SNAKE_CASE is CONSTANT_CASE), so no style is listed twice.
 */
export const CASE_MODES = [
  { id: "upper", label: "UPPERCASE", example: "HELLO WORLD", group: "writing", aliases: [] },
  { id: "lower", label: "lowercase", example: "hello world", group: "writing", aliases: [] },
  { id: "title", label: "Title Case", example: "The Lord of the Rings", group: "writing", aliases: [] },
  { id: "sentence", label: "Sentence case", example: "Hello world. Next one.", group: "writing", aliases: [] },
  { id: "capitalized", label: "Capitalized Case", example: "Hello World Of Code", group: "writing", aliases: ["Start Case"] },
  { id: "camel", label: "camelCase", example: "helloWorld", group: "code", aliases: [] },
  { id: "pascal", label: "PascalCase", example: "HelloWorld", group: "code", aliases: ["UpperCamelCase"] },
  { id: "snake", label: "snake_case", example: "hello_world", group: "code", aliases: [] },
  { id: "constant", label: "CONSTANT_CASE", example: "HELLO_WORLD", group: "code", aliases: ["SCREAMING_SNAKE_CASE"] },
  { id: "kebab", label: "kebab-case", example: "hello-world", group: "code", aliases: [] },
  { id: "screaming-kebab", label: "SCREAMING-KEBAB-CASE", example: "HELLO-WORLD", group: "code", aliases: ["COBOL-CASE"] },
  { id: "dot", label: "dot.case", example: "hello.world", group: "code", aliases: [] },
  { id: "path", label: "path/case", example: "hello/world", group: "code", aliases: [] },
  { id: "train", label: "Train-Case", example: "Hello-World", group: "code", aliases: [] },
  { id: "header", label: "Header-Case", example: "X-API-Key", group: "code", aliases: [] },
  { id: "alternating", label: "aLtErNaTiNg cAsE", example: "hElLo wOrLd", group: "playful", aliases: ["Alternating Case"] },
  { id: "inverse", label: "Inverse (swap) case", example: "Hello World → hELLO wORLD", group: "playful", aliases: ["Swap case"] },
  { id: "toggle", label: "tOGGLE cASE", example: "hELLO wORLD", group: "playful", aliases: [] },
] as const satisfies ReadonlyArray<{ id: string; label: string; example: string; group: CaseGroup; aliases: readonly string[] }>;

export type CaseMode = (typeof CASE_MODES)[number]["id"];

export function caseModeLabel(mode: CaseMode): string {
  return CASE_MODES.find((m) => m.id === mode)?.label ?? mode;
}

const SMALL_WORDS = new Set("a an and as at but by en for if in nor of on or per the to v v. vs vs. via up from into onto with over".split(" "));

/** A line written entirely in capitals (a shouted heading) has no real acronyms to keep. */
const hasLowercase = (s: string) => /\p{Ll}/u.test(s);

export function toTitleCase(input: string): string {
  return input
    .split(/(\r?\n)/)
    .map((line) => {
      const tokens = line.split(/(\s+)/);
      const wordIdx = tokens.map((t, i) => (/\S/.test(t) ? i : -1)).filter((i) => i >= 0);
      const first = wordIdx[0];
      const last = wordIdx[wordIdx.length - 1];
      const keepCapitals = hasLowercase(line);
      return tokens
        .map((tok, i) => {
          if (!/\S/.test(tok)) return tok;
          // Preserve acronyms and words with internal capitals (iPhone, McDonald).
          const core = tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
          if (keepCapitals && (isAcronym(core) || /\p{Ll}\p{Lu}/u.test(core))) return tok;
          const prevEndsSentence = i > 0 && /[:.!?]$/.test(tokens[i - 2] ?? "");
          const lowerTok = tok.toLowerCase();
          if (i !== first && i !== last && !prevEndsSentence && SMALL_WORDS.has(core.toLowerCase())) return lowerTok;
          // Capitalise each part of hyphenated words: "state-of-the-art" → "State-Of-The-Art".
          // Only leading punctuation is skipped, so "1st" and "3rd" keep their lowercase suffix.
          return lowerTok.replace(/(^|[-/])([^\p{L}\p{N}]*)(\p{L})/gu, (_m, sep: string, pre: string, ch: string) => sep + pre + ch.toUpperCase());
        })
        .join("");
    })
    .join("");
}

const CLOSING_PUNCTUATION = /["'”’)\]»]/;

/**
 * Lowercases everything, then capitalises the first letter of each sentence.
 * A sentence ends at `.`, `!`, `?` or `…` followed by whitespace (closing quotes
 * and brackets may sit in between), or at a line break, so decimals (3.14),
 * domains (example.com) and abbreviations inside words are left alone.
 */
export function toSentenceCase(input: string): string {
  const lowered = input.toLowerCase();
  let out = "";
  let capitalizeNext = true;
  let afterTerminator = false;
  for (const ch of Array.from(lowered)) {
    if (capitalizeNext && /\p{L}/u.test(ch)) {
      out += ch.toUpperCase();
      capitalizeNext = false;
    } else {
      out += ch;
    }
    if (ch === "\n") {
      capitalizeNext = true;
      afterTerminator = false;
    } else if (/[.!?…]/.test(ch)) {
      afterTerminator = true;
    } else if (/\s/.test(ch)) {
      if (afterTerminator) capitalizeNext = true;
      afterTerminator = false;
    } else if (!(afterTerminator && CLOSING_PUNCTUATION.test(ch))) {
      afterTerminator = false;
    }
  }
  // The standalone pronoun "I" (and I'm, I'll), but not the "i" in "i.e.".
  return out.replace(/(^|[^\p{L}\p{N}])i(?=$|[\s’',!?;:)\]"”]|\.(?!\p{L}))/gu, "$1I");
}

function mapLetters(input: string, fn: (ch: string, letterIndex: number) => string): string {
  let n = 0;
  return Array.from(input)
    .map((ch) => {
      if (!/\p{L}/u.test(ch)) return ch;
      return fn(ch, n++);
    })
    .join("");
}

function joinWords(input: string, transform: (words: string[]) => string): string {
  // Programming cases operate per line so multi-line lists keep their structure.
  return input
    .split(/\r?\n/)
    .map((line) => {
      const words = splitWords(line);
      return words.length ? transform(words) : line.trim();
    })
    .join("\n");
}

export function convertCase(input: string, mode: CaseMode): string {
  switch (mode) {
    case "upper":
      return input.toUpperCase();
    case "lower":
      return input.toLowerCase();
    case "title":
      return toTitleCase(input);
    case "sentence":
      return toSentenceCase(input);
    case "capitalized":
      return input.replace(/[\p{L}\p{N}'’]+/gu, (w) => capitalize(w));
    case "alternating":
      return mapLetters(input, (ch, i) => (i % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase()));
    case "inverse":
      return Array.from(input)
        .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join("");
    case "toggle":
      return input.replace(/[\p{L}\p{N}'’]+/gu, (w) => {
        const [first = "", ...rest] = Array.from(w);
        return first.toLowerCase() + rest.join("").toUpperCase();
      });
    case "camel":
      return joinWords(input, (w) => w.map((x, i) => (i === 0 ? lower(x) : capitalize(x))).join(""));
    case "pascal":
      return joinWords(input, (w) => w.map(capitalize).join(""));
    case "snake":
      return joinWords(input, (w) => w.map(lower).join("_"));
    case "kebab":
      return joinWords(input, (w) => w.map(lower).join("-"));
    case "screaming-kebab":
      return joinWords(input, (w) => w.map(upper).join("-"));
    case "constant":
      return joinWords(input, (w) => w.map(upper).join("_"));
    case "dot":
      return joinWords(input, (w) => w.map(lower).join("."));
    case "path":
      return joinWords(input, (w) => w.map(lower).join("/"));
    case "train":
      return joinWords(input, (w) => w.map(capitalize).join("-"));
    case "header":
      return joinWords(input, (w) => {
        const keepCapitals = w.some(hasLowercase);
        return w.map((x) => (keepCapitals && isAcronym(x) ? x : capitalize(x))).join("-");
      });
  }
}

/* ------------------------------ Line utilities ------------------------------- */

export function splitLines(input: string): string[] {
  return input.split(/\r\n|\r|\n/);
}

export function trimWhitespace(input: string, opts: { lines: boolean; collapse: boolean; tabs: boolean; whole: boolean }): string {
  let out = input;
  if (opts.tabs) out = out.replace(/\t/g, " ");
  if (opts.collapse) out = out.replace(/[^\S\r\n]{2,}/g, " ");
  if (opts.lines) out = splitLines(out).map((l) => l.trim()).join("\n");
  if (opts.whole) out = out.trim();
  return out;
}

export function removeDuplicateLines(input: string, opts: { caseSensitive: boolean; trim: boolean; keepEmpty: boolean }): { output: string; removed: number } {
  const seen = new Set<string>();
  const out: string[] = [];
  let removed = 0;
  for (const line of splitLines(input)) {
    let key = opts.trim ? line.trim() : line;
    if (!opts.caseSensitive) key = key.toLowerCase();
    if (key === "" && opts.keepEmpty) {
      out.push(line);
      continue;
    }
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    out.push(line);
  }
  return { output: out.join("\n"), removed };
}

export type SortMode = "alpha" | "natural" | "length" | "reverse" | "shuffle";

export function sortLines(input: string, opts: { mode: SortMode; descending: boolean; caseSensitive: boolean; removeEmpty: boolean }, random: () => number = Math.random): string {
  let lines = splitLines(input);
  if (opts.removeEmpty) lines = lines.filter((l) => l.trim() !== "");
  const collator = new Intl.Collator(undefined, { numeric: opts.mode === "natural", sensitivity: opts.caseSensitive ? "variant" : "base" });
  switch (opts.mode) {
    case "alpha":
    case "natural":
      lines.sort((a, b) => collator.compare(a, b) || (opts.caseSensitive ? 0 : a.localeCompare(b)));
      break;
    case "length":
      lines.sort((a, b) => a.length - b.length || collator.compare(a, b));
      break;
    case "reverse":
      lines.reverse();
      return lines.join("\n");
    case "shuffle":
      for (let i = lines.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [lines[i], lines[j]] = [lines[j] as string, lines[i] as string];
      }
      return lines.join("\n");
  }
  if (opts.descending) lines.reverse();
  return lines.join("\n");
}

export function removeEmptyLines(input: string, opts: { mode: "all" | "collapse"; whitespaceOnly: boolean }): string {
  const lines = splitLines(input);
  const isEmpty = (l: string) => (opts.whitespaceOnly ? l.trim() === "" : l === "");
  if (opts.mode === "all") return lines.filter((l) => !isEmpty(l)).join("\n");
  const out: string[] = [];
  for (const l of lines) {
    if (isEmpty(l) && out.length && isEmpty(out[out.length - 1] as string)) continue;
    out.push(l);
  }
  return out.join("\n");
}

/** Puts all lines on one line, replacing each line break (and the spaces around it) with one space. */
export function joinLines(input: string): string {
  return input.replace(/[^\S\r\n]*(?:\r\n|\r|\n)+[^\S\r\n]*/g, " ");
}

/** Starts a new line after each sentence (`.`, `!`, `?` or `…` followed by a space). */
export function sentencesToLines(input: string): string {
  return input.replace(/([.!?…]+["'”’)\]»]*)[^\S\r\n]+(?=\S)/g, "$1\n");
}

export function reverseText(input: string, mode: "characters" | "words" | "lines" | "words-per-line"): string {
  switch (mode) {
    case "characters":
      return graphemes(input).reverse().join("");
    case "words":
      return input.split(/(\s+)/).reverse().join("");
    case "lines":
      return splitLines(input).reverse().join("\n");
    case "words-per-line":
      return splitLines(input)
        .map((l) => l.split(/(\s+)/).reverse().join(""))
        .join("\n");
  }
}

export function normalizeLineEndings(input: string, target: "lf" | "crlf" | "cr"): string {
  const eol = target === "crlf" ? "\r\n" : target === "cr" ? "\r" : "\n";
  return input.replace(/\r\n|\r|\n/g, eol);
}

export function detectLineEndings(input: string): { lf: number; crlf: number; cr: number } {
  const crlf = (input.match(/\r\n/g) ?? []).length;
  const cr = (input.match(/\r(?!\n)/g) ?? []).length;
  const lf = (input.match(/(?<!\r)\n/g) ?? []).length;
  return { lf, crlf, cr };
}

export function addLineNumbers(input: string, opts: { start: number; separator: string; pad: boolean; skipEmpty: boolean }): string {
  const lines = splitLines(input);
  const total = opts.start + lines.length - 1;
  const width = opts.pad ? String(total).length : 0;
  let n = opts.start;
  return lines
    .map((l) => {
      if (opts.skipEmpty && l.trim() === "") return l;
      const num = String(n++).padStart(width, " ");
      return `${num}${opts.separator}${l}`;
    })
    .join("\n");
}

export function prefixSuffix(input: string, opts: { prefix: string; suffix: string; skipEmpty: boolean }): string {
  return splitLines(input)
    .map((l) => (opts.skipEmpty && l.trim() === "" ? l : `${opts.prefix}${l}${opts.suffix}`))
    .join("\n");
}

export function tabsToSpaces(input: string, width: number): string {
  // Expands tabs to the next tab stop, column-aware.
  return splitLines(input)
    .map((line) => {
      let out = "";
      for (const ch of line) {
        if (ch === "\t") out += " ".repeat(width - (out.length % width));
        else out += ch;
      }
      return out;
    })
    .join("\n");
}

export function spacesToTabs(input: string, width: number): string {
  // Only converts leading indentation; spaces inside text are left alone.
  return splitLines(input)
    .map((line) => {
      const match = /^[ \t]*/.exec(line);
      const indent = match ? match[0] : "";
      const columns = tabsToSpaces(indent, width).length;
      return "\t".repeat(Math.floor(columns / width)) + " ".repeat(columns % width) + line.slice(indent.length);
    })
    .join("\n");
}

export function uniqueWords(input: string, opts: { caseSensitive: boolean; sort: "none" | "alpha" | "frequency"; withCounts: boolean; minLength: number }): { output: string; count: number } {
  const counts = new Map<string, number>();
  const order: string[] = [];
  for (const raw of input.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []) {
    if (Array.from(raw).length < opts.minLength) continue;
    const key = opts.caseSensitive ? raw : raw.toLowerCase();
    if (!counts.has(key)) order.push(key);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let words = [...order];
  if (opts.sort === "alpha") words.sort((a, b) => a.localeCompare(b));
  if (opts.sort === "frequency") words = words.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b));
  return { output: words.map((w) => (opts.withCounts ? `${w}\t${counts.get(w)}` : w)).join("\n"), count: words.length };
}

/* ---------------------------------- Slugs ------------------------------------ */

const TRANSLITERATE: Record<string, string> = {
  ß: "ss", æ: "ae", Æ: "AE", ø: "o", Ø: "O", œ: "oe", Œ: "OE", ł: "l", Ł: "L", đ: "d", Đ: "D", ð: "d", þ: "th", Þ: "Th", ı: "i", "&": " and ", "@": " at ",
};

export function slugify(input: string, opts: { separator?: "-" | "_"; lowercase?: boolean; maxLength?: number } = {}): string {
  const sep = opts.separator ?? "-";
  let s = Array.from(input)
    .map((ch) => TRANSLITERATE[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "");
  if (opts.lowercase !== false) s = s.toLowerCase();
  s = s.replace(/[^\p{L}\p{N}]+/gu, sep).replace(new RegExp(`^\\${sep}+|\\${sep}+$`, "g"), "");
  if (opts.maxLength && s.length > opts.maxLength) {
    const cutsWord = s[opts.maxLength] !== sep;
    s = s.slice(0, opts.maxLength);
    // Prefer ending on a whole word when one fits.
    const lastSep = s.lastIndexOf(sep);
    if (cutsWord && lastSep > 0) s = s.slice(0, lastSep);
    s = s.replace(new RegExp(`\\${sep}+$`), "");
  }
  return s;
}

/* -------------------------------- HTML entities ------------------------------ */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", euro: "€", pound: "£", yen: "¥", cent: "¢", deg: "°", times: "×", divide: "÷", middot: "·", bull: "•", sect: "§", para: "¶", laquo: "«", raquo: "»", iexcl: "¡", iquest: "¿", eacute: "é", egrave: "è", agrave: "à", aacute: "á", ccedil: "ç", ntilde: "ñ", ouml: "ö", uuml: "ü", auml: "ä", szlig: "ß",
};

export function encodeHtmlEntities(input: string, opts: { mode: "minimal" | "non-ascii" | "all-named"; quotes: boolean }): string {
  const reverse = new Map(Object.entries(NAMED_ENTITIES).map(([k, v]) => [v, k]));
  return Array.from(input)
    .map((ch) => {
      if (ch === "&") return "&amp;";
      if (ch === "<") return "&lt;";
      if (ch === ">") return "&gt;";
      if (opts.quotes && ch === '"') return "&quot;";
      if (opts.quotes && ch === "'") return "&#39;";
      const cp = ch.codePointAt(0) ?? 0;
      if (opts.mode === "all-named" && reverse.has(ch)) return `&${reverse.get(ch)};`;
      if ((opts.mode === "non-ascii" || opts.mode === "all-named") && cp > 126) return `&#${cp};`;
      return ch;
    })
    .join("");
}

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const cp = body[1]?.toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) return match;
      try {
        return String.fromCodePoint(cp);
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? NAMED_ENTITIES[body] ?? match;
  });
}

/* -------------------------------- Find/replace ------------------------------- */

export interface FindReplaceOptions {
  find: string;
  replace: string;
  regex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  multiline: boolean;
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildSearchRegExp(opts: Omit<FindReplaceOptions, "replace">): RegExp {
  let source = opts.regex ? opts.find : escapeRegExp(opts.find);
  if (opts.wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  const flags = `g${opts.caseSensitive ? "" : "i"}${opts.multiline ? "m" : ""}u`;
  return new RegExp(source, flags);
}

export function findReplace(input: string, opts: FindReplaceOptions): { output: string; count: number; error?: string } {
  if (!opts.find) return { output: input, count: 0 };
  let re: RegExp;
  try {
    re = buildSearchRegExp(opts);
  } catch (error) {
    return { output: input, count: 0, error: error instanceof Error ? error.message : "Invalid pattern" };
  }
  let count = 0;
  const output = input.replace(re, (...args) => {
    count++;
    if (!opts.regex) return opts.replace;
    // Support $1…$9, $& and named groups in regex mode.
    const match = args[0] as string;
    const groups = args.slice(1, -2) as Array<string | undefined>;
    const named = (typeof args[args.length - 1] === "object" ? args[args.length - 1] : undefined) as Record<string, string> | undefined;
    return opts.replace.replace(/\$(\d{1,2}|&|<([^>]+)>|\$)/g, (token, ref: string, name?: string) => {
      if (ref === "$") return "$";
      if (ref === "&") return match;
      if (name !== undefined) return named?.[name] ?? "";
      const idx = Number(ref);
      return idx > 0 && idx <= groups.length ? (groups[idx - 1] ?? "") : token;
    });
  });
  return { output, count };
}

/* -------------------------------- Statistics --------------------------------- */

const STOP_WORDS = new Set(
  "a about above after again against all am an and any are as at be because been before being below between both but by can did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours".split(" "),
);

export interface TextStatistics {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  uniqueWords: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  avgWordLength: number;
  readingSeconds: number;
  speakingSeconds: number;
  bytesUtf8: number;
  topWords: Array<{ word: string; count: number; density: number }>;
}

/**
 * A word is a run of letters, combining marks and digits, optionally joined by
 * apostrophes or hyphens ("don't", "state-of-the-art"). Marks are included so
 * scripts such as Hindi and Urdu with diacritics are not split mid-word.
 */
export const WORD_PATTERN = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

export function countWords(input: string): number {
  return input.match(WORD_PATTERN)?.length ?? 0;
}

export interface TextCounts {
  /** User-perceived characters (an emoji or accented letter counts once). */
  characters: number;
  words: number;
  /** 0 for empty text, otherwise the number of line breaks + 1. */
  lines: number;
}

export function textCounts(input: string): TextCounts {
  return { characters: graphemes(input).length, words: countWords(input), lines: input ? splitLines(input).length : 0 };
}

export function textStatistics(input: string): TextStatistics {
  const chars = graphemes(input);
  const words = input.match(WORD_PATTERN) ?? [];
  const lowerWords = words.map((w) => w.toLowerCase());
  const counts = new Map<string, number>();
  for (const w of lowerWords) if (!STOP_WORDS.has(w) && w.length > 2) counts.set(w, (counts.get(w) ?? 0) + 1);
  const sentences = input.trim() ? (input.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? []).filter((s) => /[\p{L}\p{N}]/u.test(s)).length : 0;
  return {
    characters: chars.length,
    charactersNoSpaces: chars.filter((c) => !/\s/.test(c)).length,
    words: words.length,
    uniqueWords: new Set(lowerWords).size,
    sentences,
    paragraphs: input.trim() ? input.trim().split(/\n\s*\n/).filter((p) => p.trim()).length : 0,
    lines: input ? splitLines(input).length : 0,
    avgWordLength: words.length ? words.reduce((s, w) => s + Array.from(w).length, 0) / words.length : 0,
    readingSeconds: Math.round((words.length / 230) * 60),
    speakingSeconds: Math.round((words.length / 130) * 60),
    bytesUtf8: new TextEncoder().encode(input).length,
    topWords: [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([word, count]) => ({ word, count, density: words.length ? count / words.length : 0 })),
  };
}

/* ------------------------------ Unicode inspection --------------------------- */

export interface CodePointInfo {
  char: string;
  codePoint: number;
  hex: string;
  category: string;
  utf8: string;
  utf16: string;
  htmlEntity: string;
  jsEscape: string;
}

const CATEGORY_TESTS: Array<[RegExp, string]> = [
  [/\p{Lu}/u, "Uppercase letter"],
  [/\p{Ll}/u, "Lowercase letter"],
  [/\p{Lt}/u, "Titlecase letter"],
  [/\p{Lm}/u, "Modifier letter"],
  [/\p{Lo}/u, "Other letter"],
  [/\p{Mn}/u, "Non-spacing mark"],
  [/\p{Mc}/u, "Spacing mark"],
  [/\p{Me}/u, "Enclosing mark"],
  [/\p{Nd}/u, "Decimal digit"],
  [/\p{Nl}/u, "Letter number"],
  [/\p{No}/u, "Other number"],
  [/\p{Pc}/u, "Connector punctuation"],
  [/\p{Pd}/u, "Dash punctuation"],
  [/\p{Ps}/u, "Open punctuation"],
  [/\p{Pe}/u, "Close punctuation"],
  [/\p{Pi}/u, "Initial quote"],
  [/\p{Pf}/u, "Final quote"],
  [/\p{Po}/u, "Other punctuation"],
  [/\p{Sm}/u, "Math symbol"],
  [/\p{Sc}/u, "Currency symbol"],
  [/\p{Sk}/u, "Modifier symbol"],
  [/\p{So}/u, "Other symbol"],
  [/\p{Zs}/u, "Space separator"],
  [/\p{Zl}/u, "Line separator"],
  [/\p{Zp}/u, "Paragraph separator"],
  [/\p{Cc}/u, "Control character"],
  [/\p{Cf}/u, "Format character"],
  [/\p{Co}/u, "Private use"],
];

export function unicodeCategory(ch: string): string {
  for (const [re, name] of CATEGORY_TESTS) if (re.test(ch)) return name;
  return "Unassigned or surrogate";
}

export function inspectCodePoints(input: string, limit = 2000): CodePointInfo[] {
  const out: CodePointInfo[] = [];
  const encoder = new TextEncoder();
  for (const ch of input) {
    if (out.length >= limit) break;
    const cp = ch.codePointAt(0) ?? 0;
    const hex = cp.toString(16).toUpperCase().padStart(4, "0");
    const units: string[] = [];
    for (let i = 0; i < ch.length; i++) units.push(ch.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0"));
    out.push({
      char: ch,
      codePoint: cp,
      hex: `U+${hex}`,
      category: unicodeCategory(ch),
      utf8: Array.from(encoder.encode(ch), (b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" "),
      utf16: units.join(" "),
      htmlEntity: `&#x${hex};`,
      jsEscape: cp > 0xffff ? `\\u{${hex}}` : `\\u${hex}`,
    });
  }
  return out;
}

/* -------------------------------- Lorem ipsum -------------------------------- */

const LOREM_WORDS =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis et commodo pharetra est eros bibendum elit nec luctus magna felis sollicitudin mauris integer in mauris eu nibh euismod gravida duis ac tellus et risus vulputate vehicula donec lobortis risus a elit etiam tempor ut ullamcorper ligula eu tempor congue eros est euismod turpis id tincidunt sapien risus a quam maecenas fermentum consequat mi donec fermentum pellentesque malesuada nulla a mi duis sapien sem aliquet nec commodo eget consequat quis neque aliquam faucibus".split(
    " ",
  );

/** Small deterministic PRNG so "regenerate" is reproducible in tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lorem(opts: { unit: "paragraphs" | "sentences" | "words"; count: number; startWithLorem: boolean; seed: number }): string {
  const rand = mulberry32(opts.seed);
  const word = () => LOREM_WORDS[Math.floor(rand() * LOREM_WORDS.length)] as string;
  const sentence = () => {
    const n = 6 + Math.floor(rand() * 10);
    const words = Array.from({ length: n }, word);
    if (rand() > 0.6 && n > 8) words[Math.floor(n / 2)] += ",";
    const s = words.join(" ");
    return s[0]!.toUpperCase() + s.slice(1) + ".";
  };
  const paragraph = () => Array.from({ length: 3 + Math.floor(rand() * 4) }, sentence).join(" ");
  const count = Math.max(1, Math.min(opts.count, 500));
  let out: string;
  if (opts.unit === "words") out = Array.from({ length: count }, word).join(" ");
  else if (opts.unit === "sentences") out = Array.from({ length: count }, sentence).join(" ");
  else out = Array.from({ length: count }, paragraph).join("\n\n");
  if (opts.startWithLorem) {
    const intro = "Lorem ipsum dolor sit amet, consectetur adipiscing elit";
    if (opts.unit === "words") {
      const rest = out.split(" ").slice(8);
      out = [...intro.replace(",", "").split(" ").slice(0, count), ...rest].slice(0, count).join(" ");
    } else out = `${intro}. ${out.slice(out.indexOf(" ") + 1).replace(/^\w/, (c) => c.toUpperCase())}`;
  }
  return out;
}
