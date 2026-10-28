import type { EditorLanguage } from "@/components/editors/code-editor";
import type { ExportFormat } from "@/lib/export/download";
import { formatSql, prettierFormat, SQL_DIALECTS } from "../transformations/formatters";
import {
  convertArrayObject,
  csvToJson,
  describeParseError,
  escapeJsonString,
  formatJson,
  jsonToCsv,
  jsonToYaml,
  minifyJson,
  unescapeJsonString,
  yamlToJson,
  type ArrayObjectMode,
} from "../transformations/json";
import {
  addLineNumbers,
  decodeHtmlEntities,
  detectLineEndings,
  encodeHtmlEntities,
  normalizeLineEndings,
  prefixSuffix,
  removeDuplicateLines,
  removeEmptyLines,
  reverseText,
  slugify,
  sortLines,
  spacesToTabs,
  tabsToSpaces,
  trimWhitespace,
  uniqueWords,
  type SortMode,
} from "../transformations/text";
import { decodeUrl, encodeUrl } from "../transformations/dev";
import { formatXml, minifyXml } from "../transformations/dev";
import { minifyCss, minifyHtml } from "../transformations/web";
import { formatBytes } from "@/lib/utils";
import { cleanText, htmlToMarkdown, jsonToTypeScript, markdownToPlainText, slugToText } from "../transformations/parsers";

/* -------------------------------- Definition types -------------------------- */

export type OptionSpec =
  | { type: "select"; key: string; label: string; options: Array<{ value: string; label: string }>; default: string }
  | { type: "segmented"; key: string; label: string; options: Array<{ value: string; label: string }>; default: string }
  | { type: "boolean"; key: string; label: string; default: boolean; hint?: string }
  | { type: "number"; key: string; label: string; default: number; min?: number; max?: number; step?: number }
  | { type: "text"; key: string; label: string; default: string; placeholder?: string; width?: string };

export type OptionValues = Record<string, string | number | boolean>;

export interface TransformResult {
  output: string;
  error?: { message: string; line?: number };
  /** Short status shown under the output, e.g. "Removed 3 duplicates". */
  info?: string;
}

export interface TransformDefinition {
  slug: string;
  inputLabel?: string;
  outputLabel?: string;
  inputLanguage: EditorLanguage;
  outputLanguage?: EditorLanguage;
  placeholder?: string;
  sample: string;
  options?: OptionSpec[];
  run: (input: string, options: OptionValues) => TransformResult | Promise<TransformResult>;
  download?: { filename: string; format: ExportFormat };
  upload?: string;
}

const opt = {
  str: (o: OptionValues, k: string) => String(o[k] ?? ""),
  num: (o: OptionValues, k: string) => Number(o[k] ?? 0),
  bool: (o: OptionValues, k: string) => Boolean(o[k]),
};

const SAMPLE_LINES = "banana\napple\nCherry\napple\n\n  date  \nbanana\nitem10\nitem2";
const SAMPLE_JSON = JSON.stringify({ name: "Atlas Workspace", version: 1, private: true, tags: ["resume", "tools", "notes"], owner: { name: "Zoë", city: "Kraków" }, stats: { tools: 60, templates: 8 } });
const SAMPLE_ROWS = JSON.stringify(
  [
    { id: 1, name: "Ana López", email: "ana@example.com", address: { city: "Madrid", country: "ES" }, skills: ["Go", "SQL"] },
    { id: 2, name: "Kenji Takahashi", email: "kenji@example.com", address: { city: "Osaka", country: "JP" }, skills: ["Rust"] },
    { id: 3, name: "Zoë Okafor", email: "zoe@example.com", address: { city: "Lagos", country: "NG" }, skills: [] },
  ],
  null,
  2,
);

/* ---------------------------------- Definitions ----------------------------- */

export const TRANSFORM_DEFINITIONS: TransformDefinition[] = [
  {
    slug: "trim-whitespace",
    inputLanguage: "plain",
    sample: "   Leading spaces\nTrailing spaces     \n\tTabs\tand    multiple     spaces   ",
    options: [
      { type: "boolean", key: "lines", label: "Trim each line", default: true },
      { type: "boolean", key: "collapse", label: "Collapse repeated spaces", default: true },
      { type: "boolean", key: "tabs", label: "Tabs → spaces", default: false },
      { type: "boolean", key: "whole", label: "Trim start & end", default: true },
    ],
    run: (input, o) => ({ output: trimWhitespace(input, { lines: opt.bool(o, "lines"), collapse: opt.bool(o, "collapse"), tabs: opt.bool(o, "tabs"), whole: opt.bool(o, "whole") }) }),
  },
  {
    slug: "remove-duplicate-lines",
    inputLanguage: "plain",
    sample: SAMPLE_LINES,
    options: [
      { type: "boolean", key: "caseSensitive", label: "Case sensitive", default: true },
      { type: "boolean", key: "trim", label: "Ignore surrounding spaces", default: true },
      { type: "boolean", key: "keepEmpty", label: "Keep empty lines", default: false },
    ],
    run: (input, o) => {
      const r = removeDuplicateLines(input, { caseSensitive: opt.bool(o, "caseSensitive"), trim: opt.bool(o, "trim"), keepEmpty: opt.bool(o, "keepEmpty") });
      return { output: r.output, info: `Removed ${r.removed} duplicate line${r.removed === 1 ? "" : "s"}` };
    },
  },
  {
    slug: "sort-lines",
    inputLanguage: "plain",
    sample: SAMPLE_LINES,
    options: [
      {
        type: "select",
        key: "mode",
        label: "Sort by",
        default: "natural",
        options: [
          { value: "natural", label: "Natural (item2 before item10)" },
          { value: "alpha", label: "Alphabetical" },
          { value: "length", label: "Line length" },
          { value: "reverse", label: "Reverse order" },
          { value: "shuffle", label: "Shuffle" },
        ],
      },
      { type: "boolean", key: "descending", label: "Descending", default: false },
      { type: "boolean", key: "caseSensitive", label: "Case sensitive", default: false },
      { type: "boolean", key: "removeEmpty", label: "Remove empty lines", default: true },
    ],
    run: (input, o) => ({ output: sortLines(input, { mode: opt.str(o, "mode") as SortMode, descending: opt.bool(o, "descending"), caseSensitive: opt.bool(o, "caseSensitive"), removeEmpty: opt.bool(o, "removeEmpty") }) }),
  },
  {
    slug: "remove-empty-lines",
    inputLanguage: "plain",
    sample: "First paragraph\n\n\n\nSecond paragraph\n   \nThird",
    options: [
      { type: "segmented", key: "mode", label: "Mode", default: "all", options: [{ value: "all", label: "Remove all" }, { value: "collapse", label: "Collapse runs" }] },
      { type: "boolean", key: "whitespaceOnly", label: "Treat whitespace-only lines as empty", default: true },
    ],
    run: (input, o) => ({ output: removeEmptyLines(input, { mode: opt.str(o, "mode") as "all" | "collapse", whitespaceOnly: opt.bool(o, "whitespaceOnly") }) }),
  },
  {
    slug: "reverse-text",
    inputLanguage: "plain",
    sample: "Hello, world! 👋🏽 Café\nSecond line here",
    options: [
      {
        type: "segmented",
        key: "mode",
        label: "Reverse",
        default: "characters",
        options: [
          { value: "characters", label: "Characters" },
          { value: "words", label: "Words" },
          { value: "words-per-line", label: "Words per line" },
          { value: "lines", label: "Lines" },
        ],
      },
    ],
    run: (input, o) => ({ output: reverseText(input, opt.str(o, "mode") as "characters") }),
  },
  {
    slug: "add-line-numbers",
    inputLanguage: "plain",
    sample: "alpha\nbeta\n\ngamma\ndelta",
    options: [
      { type: "number", key: "start", label: "Start at", default: 1, min: -100000, max: 1000000 },
      { type: "text", key: "separator", label: "Separator", default: ". ", width: "w-20" },
      { type: "boolean", key: "pad", label: "Pad numbers", default: true },
      { type: "boolean", key: "skipEmpty", label: "Skip empty lines", default: false },
    ],
    run: (input, o) => ({ output: addLineNumbers(input, { start: opt.num(o, "start"), separator: opt.str(o, "separator"), pad: opt.bool(o, "pad"), skipEmpty: opt.bool(o, "skipEmpty") }) }),
  },
  {
    slug: "prefix-suffix",
    inputLanguage: "plain",
    sample: "apple\nbanana\ncherry",
    options: [
      { type: "text", key: "prefix", label: "Prefix", default: "'", width: "w-28" },
      { type: "text", key: "suffix", label: "Suffix", default: "',", width: "w-28" },
      { type: "boolean", key: "skipEmpty", label: "Skip empty lines", default: true },
    ],
    run: (input, o) => ({ output: prefixSuffix(input, { prefix: opt.str(o, "prefix"), suffix: opt.str(o, "suffix"), skipEmpty: opt.bool(o, "skipEmpty") }) }),
  },
  {
    slug: "normalize-line-endings",
    inputLanguage: "plain",
    sample: "Windows line\r\nUnix line\nOld Mac line\rEnd",
    options: [{ type: "segmented", key: "target", label: "Convert to", default: "lf", options: [{ value: "lf", label: "LF (Unix/macOS)" }, { value: "crlf", label: "CRLF (Windows)" }, { value: "cr", label: "CR (classic Mac)" }] }],
    run: (input, o) => {
      const d = detectLineEndings(input);
      return { output: normalizeLineEndings(input, opt.str(o, "target") as "lf"), info: `Input had ${d.lf} LF, ${d.crlf} CRLF and ${d.cr} CR line endings` };
    },
    download: { filename: "normalized", format: "txt" },
  },
  {
    slug: "tabs-spaces",
    inputLanguage: "plain",
    sample: "function hello() {\n\tif (true) {\n\t\treturn 'tabs';\n\t}\n}",
    options: [
      { type: "segmented", key: "direction", label: "Direction", default: "to-spaces", options: [{ value: "to-spaces", label: "Tabs → spaces" }, { value: "to-tabs", label: "Leading spaces → tabs" }] },
      { type: "number", key: "width", label: "Tab width", default: 4, min: 1, max: 16 },
    ],
    run: (input, o) => ({ output: opt.str(o, "direction") === "to-tabs" ? spacesToTabs(input, Math.max(1, opt.num(o, "width"))) : tabsToSpaces(input, Math.max(1, opt.num(o, "width"))) }),
  },
  {
    slug: "unique-words",
    inputLanguage: "plain",
    sample: "The quick brown fox jumps over the lazy dog. The dog sleeps; the fox runs.",
    options: [
      { type: "select", key: "sort", label: "Order", default: "frequency", options: [{ value: "frequency", label: "Most frequent first" }, { value: "alpha", label: "Alphabetical" }, { value: "none", label: "First appearance" }] },
      { type: "boolean", key: "withCounts", label: "Show counts", default: true },
      { type: "boolean", key: "caseSensitive", label: "Case sensitive", default: false },
      { type: "number", key: "minLength", label: "Min length", default: 1, min: 1, max: 50 },
    ],
    run: (input, o) => {
      const r = uniqueWords(input, { caseSensitive: opt.bool(o, "caseSensitive"), sort: opt.str(o, "sort") as "alpha", withCounts: opt.bool(o, "withCounts"), minLength: opt.num(o, "minLength") });
      return { output: r.output, info: `${r.count} unique words` };
    },
  },
  {
    slug: "slug-generator",
    inputLanguage: "plain",
    inputLabel: "Titles (one per line)",
    sample: "Crème Brûlée Recipes for Beginners!\n10 Tips & Tricks for Next.js in 2026\nŁódź — a city guide",
    options: [
      { type: "segmented", key: "separator", label: "Separator", default: "-", options: [{ value: "-", label: "hyphen-case" }, { value: "_", label: "under_score" }] },
      { type: "boolean", key: "lowercase", label: "Lowercase", default: true },
      { type: "number", key: "maxLength", label: "Max length (0 = none)", default: 0, min: 0, max: 500 },
    ],
    run: (input, o) => ({
      output: input
        .split(/\r?\n/)
        .map((l) => slugify(l, { separator: opt.str(o, "separator") as "-", lowercase: opt.bool(o, "lowercase"), maxLength: opt.num(o, "maxLength") || undefined }))
        .join("\n"),
    }),
  },
  {
    slug: "html-entities",
    inputLanguage: "plain",
    sample: `<a href="/search?q=café&lang=en">Tom & Jerry's "Best" — 2 > 1 © 2026</a>`,
    options: [
      { type: "segmented", key: "direction", label: "Direction", default: "encode", options: [{ value: "encode", label: "Encode" }, { value: "decode", label: "Decode" }] },
      { type: "select", key: "mode", label: "Encode", default: "minimal", options: [{ value: "minimal", label: "Only & < > (and quotes)" }, { value: "non-ascii", label: "Also non-ASCII as &#…;" }, { value: "all-named", label: "Prefer named entities" }] },
      { type: "boolean", key: "quotes", label: "Escape quotes", default: true },
    ],
    run: (input, o) => ({ output: opt.str(o, "direction") === "decode" ? decodeHtmlEntities(input) : encodeHtmlEntities(input, { mode: opt.str(o, "mode") as "minimal", quotes: opt.bool(o, "quotes") }) }),
  },
  {
    slug: "url-encoder",
    inputLanguage: "plain",
    sample: "https://example.com/search?q=résumé tips & tricks&page=2#section 3",
    options: [
      { type: "segmented", key: "direction", label: "Direction", default: "encode", options: [{ value: "encode", label: "Encode" }, { value: "decode", label: "Decode" }] },
      {
        type: "select",
        key: "mode",
        label: "Mode",
        default: "component",
        options: [
          { value: "component", label: "Component (encodeURIComponent)" },
          { value: "uri", label: "Full URL (encodeURI)" },
          { value: "form", label: "Form data (spaces as +)" },
        ],
      },
      { type: "boolean", key: "perLine", label: "Each line separately", default: false },
    ],
    run: (input, o) => {
      const fn = opt.str(o, "direction") === "decode" ? decodeUrl : encodeUrl;
      const mode = opt.str(o, "mode") as "component";
      try {
        return { output: opt.bool(o, "perLine") ? input.split(/\r?\n/).map((l) => fn(l, mode)).join("\n") : fn(input, mode) };
      } catch {
        return { output: "", error: { message: "Malformed percent-encoding: the input contains an invalid % sequence." } };
      }
    },
  },

  /* ---------------------------------- JSON ---------------------------------- */
  {
    slug: "json-formatter",
    inputLanguage: "json",
    outputLanguage: "json",
    sample: SAMPLE_JSON,
    upload: ".json,application/json,text/plain",
    options: [
      { type: "segmented", key: "indent", label: "Indent", default: "2", options: [{ value: "2", label: "2 spaces" }, { value: "4", label: "4 spaces" }, { value: "tab", label: "Tab" }] },
      { type: "boolean", key: "sortKeys", label: "Sort keys", default: false },
    ],
    run: (input, o) => {
      const r = formatJson(input, { indent: opt.str(o, "indent") as "2", sortKeys: opt.bool(o, "sortKeys") });
      return r.error ? { output: "", error: { message: describeParseError(r.error), line: r.error.line } } : { output: r.output, info: "Valid JSON" };
    },
    download: { filename: "formatted", format: "json" },
  },
  {
    slug: "json-minifier",
    inputLanguage: "json",
    outputLanguage: "json",
    sample: JSON.stringify(JSON.parse(SAMPLE_JSON), null, 2),
    upload: ".json,application/json,text/plain",
    run: (input) => {
      const r = minifyJson(input);
      return r.error ? { output: "", error: { message: describeParseError(r.error), line: r.error.line } } : { output: r.output, info: `Saved ${formatBytes(r.saved ?? 0)} (${input.length ? Math.round(((r.saved ?? 0) / input.length) * 100) : 0}%)` };
    },
    download: { filename: "minified", format: "json" },
  },
  {
    slug: "json-to-csv",
    inputLanguage: "json",
    outputLanguage: "plain",
    outputLabel: "CSV",
    sample: SAMPLE_ROWS,
    upload: ".json,application/json",
    options: [
      { type: "select", key: "delimiter", label: "Delimiter", default: ",", options: [{ value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }, { value: "|", label: "Pipe" }] },
      { type: "boolean", key: "flatten", label: "Flatten nested objects", default: true },
      { type: "select", key: "arrays", label: "Arrays", default: "join", options: [{ value: "join", label: "Join values with ;" }, { value: "json", label: "Keep as JSON" }] },
      { type: "boolean", key: "header", label: "Header row", default: true },
    ],
    run: (input, o) => {
      const r = jsonToCsv(input, { delimiter: opt.str(o, "delimiter") as ",", flatten: opt.bool(o, "flatten"), arrays: opt.str(o, "arrays") as "json", header: opt.bool(o, "header") });
      return r.error ? { output: "", error: { message: r.error } } : { output: r.output, info: `${r.rows} rows × ${r.columns} columns` };
    },
    download: { filename: "data", format: "csv" },
  },
  {
    slug: "csv-to-json",
    inputLanguage: "plain",
    inputLabel: "CSV",
    outputLanguage: "json",
    sample: 'id,name,email,active,score\n1,"López, Ana",ana@example.com,true,92.5\n2,Kenji Takahashi,kenji@example.com,false,88\n3,"Zoë ""Z"" Okafor",zoe@example.com,true,',
    upload: ".csv,text/csv,text/plain,.tsv",
    options: [
      { type: "boolean", key: "header", label: "First row is header", default: true },
      { type: "select", key: "delimiter", label: "Delimiter", default: "auto", options: [{ value: "auto", label: "Auto-detect" }, { value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }, { value: "|", label: "Pipe" }] },
      { type: "boolean", key: "dynamicTyping", label: "Convert numbers & booleans", default: true },
    ],
    run: (input, o) => {
      const r = csvToJson(input, { header: opt.bool(o, "header"), delimiter: opt.str(o, "delimiter") as "auto", dynamicTyping: opt.bool(o, "dynamicTyping"), indent: 2 });
      if (r.error) return { output: "", error: { message: r.error } };
      return { output: r.output, info: r.warnings?.length ? `${r.rows} rows · ${r.warnings[0]}` : `${r.rows} rows` };
    },
    download: { filename: "data", format: "json" },
  },
  {
    slug: "json-to-yaml",
    inputLanguage: "json",
    outputLanguage: "yaml",
    outputLabel: "YAML",
    sample: SAMPLE_JSON,
    upload: ".json,application/json",
    options: [
      { type: "number", key: "indent", label: "Indent", default: 2, min: 1, max: 8 },
      { type: "boolean", key: "sortKeys", label: "Sort keys", default: false },
    ],
    run: (input, o) => {
      const r = jsonToYaml(input, { indent: opt.num(o, "indent"), sortKeys: opt.bool(o, "sortKeys") });
      return r.error ? { output: "", error: { message: r.error } } : { output: r.output };
    },
    download: { filename: "data", format: "yaml" },
  },
  {
    slug: "yaml-to-json",
    inputLanguage: "yaml",
    inputLabel: "YAML",
    outputLanguage: "json",
    sample: "service: atlas\nversion: 2\nfeatures:\n  - resumes\n  - notes\nlimits:\n  maxUploadMb: 15\n  private: true\nreleased: 2026-01-15\n",
    upload: ".yaml,.yml,text/yaml,text/plain",
    options: [{ type: "number", key: "indent", label: "Indent", default: 2, min: 0, max: 8 }],
    run: (input, o) => {
      const r = yamlToJson(input, { indent: opt.num(o, "indent") });
      return r.error ? { output: "", error: { message: r.error } } : { output: r.output };
    },
    download: { filename: "data", format: "json" },
  },
  {
    slug: "json-escape",
    inputLanguage: "plain",
    outputLanguage: "plain",
    sample: 'Line one\nHe said "hello" \\ goodbye\tTabbed — ünïcødé',
    options: [
      { type: "segmented", key: "direction", label: "Direction", default: "escape", options: [{ value: "escape", label: "Escape" }, { value: "unescape", label: "Unescape" }] },
      { type: "boolean", key: "quotes", label: "Wrap in quotes", default: false },
    ],
    run: (input, o) => {
      if (opt.str(o, "direction") === "escape") return { output: escapeJsonString(input, opt.bool(o, "quotes")) };
      const r = unescapeJsonString(input);
      return r.error ? { output: "", error: { message: r.error } } : { output: r.output };
    },
  },
  {
    slug: "json-array-object",
    inputLanguage: "json",
    outputLanguage: "json",
    sample: JSON.stringify([{ id: "u1", name: "Ana" }, { id: "u2", name: "Kenji" }], null, 2),
    options: [
      {
        type: "select",
        key: "mode",
        label: "Conversion",
        default: "array-to-object",
        options: [
          { value: "array-to-object", label: "Array of objects → object keyed by field" },
          { value: "object-to-entries", label: "Object → array of {key, value}" },
          { value: "entries-to-object", label: "Entries → object" },
          { value: "object-to-values", label: "Object → array of values" },
          { value: "object-to-keys", label: "Object → array of keys" },
          { value: "array-to-indexed", label: "Array → object keyed by index" },
        ],
      },
      { type: "text", key: "keyField", label: "Key field", default: "id", width: "w-28" },
    ],
    run: (input, o) => {
      const r = convertArrayObject(input, opt.str(o, "mode") as ArrayObjectMode, opt.str(o, "keyField"));
      return r.error ? { output: "", error: { message: r.error } } : { output: r.output };
    },
  },

  /* ------------------------------- HTML & CSS ------------------------------- */
  {
    slug: "html-formatter",
    inputLanguage: "html",
    outputLanguage: "html",
    sample: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Atlas</title><style>body{margin:0;font-family:system-ui}</style></head><body><main class="wrap"><h1>Hello</h1><p>A <strong>local-first</strong> workspace.</p><ul><li>Resumes</li><li>Tools</li></ul></main><script>console.log("hi")</script></body></html>',
    upload: ".html,.htm,text/html",
    options: [
      { type: "number", key: "tabWidth", label: "Indent", default: 2, min: 1, max: 8 },
      { type: "number", key: "printWidth", label: "Line width", default: 100, min: 40, max: 200 },
    ],
    run: (input, o) => prettierFormat(input, "html", { tabWidth: opt.num(o, "tabWidth"), printWidth: opt.num(o, "printWidth") }),
    download: { filename: "formatted", format: "html" },
  },
  {
    slug: "html-minifier",
    inputLanguage: "html",
    outputLanguage: "html",
    sample: "<!-- Page header -->\n<div class=\"card\">\n    <h2>   Title   </h2>\n    <p>Some <b>bold</b>   <i>text</i>.</p>\n    <pre>\n  preformatted   text\n    </pre>\n</div>",
    upload: ".html,.htm,text/html",
    options: [
      { type: "boolean", key: "removeComments", label: "Remove comments", default: true },
      { type: "boolean", key: "collapseWhitespace", label: "Collapse whitespace", default: true },
    ],
    run: (input, o) => {
      const output = minifyHtml(input, { removeComments: opt.bool(o, "removeComments"), collapseWhitespace: opt.bool(o, "collapseWhitespace") });
      return { output, info: `Saved ${formatBytes(Math.max(0, input.length - output.length))}` };
    },
    download: { filename: "minified", format: "html" },
  },
  {
    slug: "css-formatter",
    inputLanguage: "css",
    outputLanguage: "css",
    sample: ".card{display:flex;gap:1rem;padding:1.5rem;border-radius:12px;background:linear-gradient(135deg,#0f6e78,#14b8a6)}@media (max-width:640px){.card{flex-direction:column}}.card:hover>.title{color:#fff;text-decoration:underline}",
    upload: ".css,.scss,.less,text/css",
    options: [
      { type: "segmented", key: "parser", label: "Syntax", default: "css", options: [{ value: "css", label: "CSS" }, { value: "scss", label: "SCSS" }, { value: "less", label: "Less" }] },
      { type: "number", key: "tabWidth", label: "Indent", default: 2, min: 1, max: 8 },
    ],
    run: (input, o) => prettierFormat(input, opt.str(o, "parser") as "css", { tabWidth: opt.num(o, "tabWidth") }),
    download: { filename: "formatted", format: "css" },
  },
  {
    slug: "css-minifier",
    inputLanguage: "css",
    outputLanguage: "css",
    sample: "/* Card component */\n.card {\n  display: flex;\n  padding: 1.5rem ;\n  content: \"a  ;  b\";\n  background: url( images/bg.png );\n}\n\n@media (max-width: 640px) {\n  .card { flex-direction: column; }\n}\n/*! License: MIT */",
    upload: ".css,text/css",
    options: [{ type: "boolean", key: "keepLicense", label: "Keep /*! license */ comments", default: true }],
    run: (input, o) => {
      const output = minifyCss(input, { keepLicense: opt.bool(o, "keepLicense") });
      return { output, info: `Saved ${formatBytes(Math.max(0, input.length - output.length))}` };
    },
    download: { filename: "minified", format: "css" },
  },

  /* -------------------------------- Developer ------------------------------- */
  {
    slug: "js-formatter",
    inputLanguage: "typescript",
    outputLanguage: "typescript",
    sample: "interface User{id:number;name:string}\nconst greet=(u:User)=>{if(!u){return null}return `Hello ${u.name}`}\nexport default function App(){const users:User[]=[{id:1,name:'Ana'}];return <ul>{users.map(u=><li key={u.id}>{greet(u)}</li>)}</ul>}",
    upload: ".js,.jsx,.ts,.tsx,.mjs,.cjs,text/javascript",
    options: [
      { type: "segmented", key: "parser", label: "Language", default: "typescript", options: [{ value: "typescript", label: "TypeScript / TSX" }, { value: "babel", label: "JavaScript / JSX" }] },
      { type: "number", key: "tabWidth", label: "Indent", default: 2, min: 1, max: 8 },
      { type: "boolean", key: "semi", label: "Semicolons", default: true },
      { type: "boolean", key: "singleQuote", label: "Single quotes", default: false },
    ],
    run: (input, o) => prettierFormat(input, opt.str(o, "parser") as "typescript", { tabWidth: opt.num(o, "tabWidth"), semi: opt.bool(o, "semi"), singleQuote: opt.bool(o, "singleQuote") }),
    download: { filename: "formatted", format: "js" },
  },
  {
    slug: "xml-formatter",
    inputLanguage: "xml",
    outputLanguage: "xml",
    sample: '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="bk101"><author>Gambardella, Matthew</author><title>XML Developer&apos;s Guide</title><price>44.95</price><!-- edition --><notes><![CDATA[Contains <markup> & more]]></notes></book><book id="bk102"/></catalog>',
    upload: ".xml,.svg,text/xml,application/xml",
    options: [
      { type: "segmented", key: "mode", label: "Mode", default: "format", options: [{ value: "format", label: "Format" }, { value: "minify", label: "Minify" }] },
      { type: "number", key: "indent", label: "Indent", default: 2, min: 1, max: 8 },
    ],
    run: (input, o) => {
      const r = opt.str(o, "mode") === "minify" ? minifyXml(input) : formatXml(input, " ".repeat(opt.num(o, "indent")));
      return r.error ? { output: "", error: { message: r.error } } : { output: r.output, info: "Well-formed XML" };
    },
    download: { filename: "formatted", format: "xml" },
  },
  {
    slug: "sql-formatter",
    inputLanguage: "sql",
    outputLanguage: "sql",
    sample: "select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.created_at > '2026-01-01' and u.active = true group by u.id, u.name having count(o.id) > 3 order by orders desc limit 20;",
    upload: ".sql,text/plain",
    options: [
      { type: "select", key: "dialect", label: "Dialect", default: "postgresql", options: SQL_DIALECTS.map((d) => ({ value: d.value, label: d.label })) },
      { type: "select", key: "keywordCase", label: "Keywords", default: "upper", options: [{ value: "upper", label: "UPPERCASE" }, { value: "lower", label: "lowercase" }, { value: "preserve", label: "Preserve" }] },
      { type: "number", key: "tabWidth", label: "Indent", default: 2, min: 1, max: 8 },
    ],
    run: (input, o) => formatSql(input, { dialect: opt.str(o, "dialect"), tabWidth: opt.num(o, "tabWidth"), keywordCase: opt.str(o, "keywordCase") as "upper" }),
    download: { filename: "query", format: "sql" },
  },
  {
    slug: "json-to-typescript",
    inputLanguage: "json",
    outputLanguage: "typescript",
    inputLabel: "JSON sample",
    outputLabel: "TypeScript",
    sample: SAMPLE_ROWS,
    upload: ".json,application/json",
    options: [
      { type: "text", key: "rootName", label: "Root name", default: "Root", width: "8rem" },
      { type: "segmented", key: "kind", label: "Declare as", default: "interface", options: [{ value: "interface", label: "interface" }, { value: "type", label: "type" }] },
      { type: "boolean", key: "optionalNulls", label: "null → optional", default: false },
      { type: "boolean", key: "readonly", label: "readonly", default: false },
    ],
    run: (input, o) => {
      const r = jsonToTypeScript(input, { rootName: opt.str(o, "rootName"), useType: opt.str(o, "kind") === "type", optionalNulls: opt.bool(o, "optionalNulls"), readonly: opt.bool(o, "readonly") });
      if (r.error) return { output: "", error: { message: r.error } };
      const count = (r.output.match(/^export /gm) ?? []).length;
      return { output: r.output, info: `${count} declaration${count === 1 ? "" : "s"} inferred from the sample` };
    },
    download: { filename: "types", format: "ts" },
  },
  {
    slug: "html-to-markdown",
    inputLanguage: "html",
    outputLanguage: "markdown",
    sample: [
      "<h1>Release notes</h1>",
      '<p>Atlas now converts <strong>HTML</strong> to <em>Markdown</em> locally. Read the <a href="https://example.com/docs" title="Docs">docs</a>.</p>',
      "<ul><li>Headings &amp; lists</li><li>Links and <code>inline code</code><ul><li>Nested items</li></ul></li></ul>",
      '<pre><code class="language-js">const ok = true;</code></pre>',
      "<table><tr><th>Format</th><th>Supported</th></tr><tr><td>Tables</td><td>Yes</td></tr></table>",
    ].join("\n"),
    upload: ".html,.htm,text/html",
    run: (input) => {
      if (!input.trim()) return { output: "" };
      return { output: htmlToMarkdown(input), info: "Scripts, styles and javascript: links are dropped" };
    },
    download: { filename: "converted", format: "md" },
  },
  {
    slug: "markdown-to-html",
    inputLanguage: "markdown",
    outputLanguage: "html",
    sample: ["# Weekly update", "", "Shipped **three** features and fixed _two_ bugs.", "", "- [x] Resume templates", "- [ ] Banner exports", "", "| Area | Status |", "| --- | --- |", "| Tools | Done |", "", "```ts", 'const greeting = "hello";', "```", ""].join("\n"),
    upload: ".md,.markdown,text/markdown,text/plain",
    options: [{ type: "boolean", key: "sanitize", label: "Sanitise output (DOMPurify)", default: true }],
    run: async (input, o) => {
      const { marked } = await import("marked");
      let html = await marked.parse(input, { gfm: true, async: true });
      if (opt.bool(o, "sanitize")) {
        const { default: DOMPurify } = await import("dompurify");
        html = DOMPurify.sanitize(html);
      }
      return { output: `${html.trim()}\n` };
    },
    download: { filename: "document", format: "html" },
  },
  {
    slug: "markdown-to-text",
    inputLanguage: "markdown",
    sample: ["## Meeting notes", "", "**Decision:** ship the _new_ homepage.", "", "1. Review [the draft](https://example.com)", "2. Run `npm test`", "", "> Remember to back up your workspace.", ""].join("\n"),
    upload: ".md,.markdown,text/markdown,text/plain",
    run: (input) => ({ output: markdownToPlainText(input) }),
    download: { filename: "plain", format: "txt" },
  },
  {
    slug: "text-cleaner",
    inputLanguage: "plain",
    sample: "“Smart quotes”, en–dashes and em—dashes…\nNon breaking spaces and zero​width characters copied from a PDF.",
    options: [
      { type: "boolean", key: "smartQuotes", label: "Straighten quotes", default: true },
      { type: "boolean", key: "dashes", label: "Dashes → hyphen", default: true },
      { type: "boolean", key: "ellipsis", label: "… → ...", default: true },
      { type: "boolean", key: "nbsp", label: "Special spaces → space", default: true },
      { type: "boolean", key: "invisible", label: "Remove invisible characters", default: true },
      { type: "boolean", key: "normalize", label: "Unicode NFC", default: true },
    ],
    run: (input, o) => {
      const r = cleanText(input, { smartQuotes: opt.bool(o, "smartQuotes"), dashes: opt.bool(o, "dashes"), ellipsis: opt.bool(o, "ellipsis"), nbsp: opt.bool(o, "nbsp"), invisible: opt.bool(o, "invisible"), normalize: opt.bool(o, "normalize") });
      return { output: r.output, info: `${r.changes} change${r.changes === 1 ? "" : "s"}` };
    },
  },
  {
    slug: "slug-to-text",
    inputLanguage: "plain",
    sample: "my-first-blog-post\nuser_profile_settings\ngetUserById\nannual-report-2026.pdf",
    options: [{ type: "segmented", key: "mode", label: "Case", default: "sentence", options: [{ value: "sentence", label: "Sentence" }, { value: "title", label: "Title" }, { value: "lower", label: "lower" }] }],
    run: (input, o) => ({ output: slugToText(input, opt.str(o, "mode") as "title") }),
  },
];

export const TRANSFORM_BY_SLUG = new Map(TRANSFORM_DEFINITIONS.map((d) => [d.slug, d]));

export function defaultOptions(def: TransformDefinition): OptionValues {
  return Object.fromEntries((def.options ?? []).map((o) => [o.key, o.default]));
}
