import type { LucideIcon } from "lucide-react";
import {
  ArrowDownAZ,
  ArrowLeftRight,
  Binary,
  Blend,
  Braces,
  Brackets,
  CaseSensitive,
  Clock,
  Code2,
  Columns3,
  Copy,
  Database,
  Eraser,
  Eye,
  FileCode2,
  FileDiff,
  FileJson,
  FileSearch,
  FileText,
  Fingerprint,
  Hash,
  Image as ImageIcon,
  Images,
  KeyRound,
  LayoutGrid,
  Link2,
  ListOrdered,
  ListX,
  Minimize2,
  Palette,
  PanelsTopLeft,
  Pilcrow,
  QrCode,
  Regex,
  Repeat,
  Replace,
  Ruler,
  ScanLine,
  ScanText,
  Shield,
  Sigma,
  Space,
  Sparkles,
  Square,
  Table,
  TreePine,
  Type,
  Undo2,
  WrapText,
  FileType2,
  CalendarClock,
  ShieldCheck,
  SquareCode,
  Layers,
} from "lucide-react";

export const TOOL_CATEGORIES = [
  {
    id: "text",
    name: "Text Converters",
    short: "Text",
    description: "Change case, clean up lines, count words, compare text and more, all instantly in your browser.",
    icon: Type,
  },
  {
    id: "json",
    name: "JSON Tools",
    short: "JSON",
    description: "Format, validate, explore, query, diff and convert JSON to and from CSV and YAML.",
    icon: Braces,
  },
  {
    id: "web",
    name: "HTML & CSS Tools",
    short: "HTML & CSS",
    description: "Format and minify markup and styles, preview snippets safely, and generate gradients and shadows.",
    icon: Code2,
  },
  {
    id: "developer",
    name: "Developer Tools",
    short: "Developer",
    description: "Encoders, decoders, generators and formatters for everyday engineering work.",
    icon: SquareCode,
  },
  {
    id: "image",
    name: "Image & Export Tools",
    short: "Image",
    description: "Convert, resize and inspect images locally, and generate QR codes and colour palettes.",
    icon: ImageIcon,
  },
] as const;

export type ToolCategoryId = (typeof TOOL_CATEGORIES)[number]["id"];

export interface ToolMeta {
  slug: string;
  name: string;
  description: string;
  category: ToolCategoryId;
  /** Additional categories where this tool is listed. */
  alsoIn?: ToolCategoryId[];
  keywords: string[];
  icon: LucideIcon;
  popular?: boolean;
  /** Notes rendered on the tool page (limitations, security caveats). */
  note?: string;
}

export const TOOLS: ToolMeta[] = [
  /* --------------------------------- Text --------------------------------- */
  { slug: "case-converter", name: "Case Converter", category: "text", icon: CaseSensitive, popular: true, description: "Convert text between 17 cases: UPPER, lower, Title, Sentence, camelCase, snake_case, kebab-case and more.", keywords: ["uppercase", "lowercase", "title case", "camel", "snake", "kebab", "pascal", "constant", "slug"] },
  { slug: "word-counter", name: "Word & Character Counter", category: "text", icon: Sigma, popular: true, description: "Count characters, words, sentences, lines and paragraphs, with reading time and top words.", keywords: ["count", "characters", "words", "lines", "reading time"] },
  { slug: "text-diff", name: "Text Compare & Diff", category: "text", alsoIn: ["developer"], icon: FileDiff, popular: true, description: "Compare two texts line by line, word by word or character by character.", keywords: ["diff", "compare", "difference", "changes"] },
  { slug: "find-replace", name: "Find & Replace", category: "text", icon: Replace, description: "Search and replace text with plain matching or regular expressions.", keywords: ["search", "replace", "regex", "substitute"] },
  { slug: "trim-whitespace", name: "Trim Whitespace", category: "text", icon: Eraser, description: "Remove leading, trailing and repeated whitespace from text.", keywords: ["trim", "spaces", "clean", "whitespace"] },
  { slug: "remove-duplicate-lines", name: "Remove Duplicate Lines", category: "text", icon: ListX, description: "Delete repeated lines while keeping the original order.", keywords: ["dedupe", "unique", "duplicates", "lines"] },
  { slug: "sort-lines", name: "Sort Lines", category: "text", icon: ArrowDownAZ, description: "Sort lines alphabetically, naturally, by length, or shuffle them.", keywords: ["sort", "alphabetical", "order", "lines"] },
  { slug: "remove-empty-lines", name: "Remove Empty Lines", category: "text", icon: Pilcrow, description: "Strip blank lines, or collapse runs of blank lines into one.", keywords: ["blank", "empty", "lines"] },
  { slug: "reverse-text", name: "Reverse Text", category: "text", icon: Undo2, description: "Reverse characters (emoji-safe), words or line order.", keywords: ["reverse", "backwards", "mirror"] },
  { slug: "add-line-numbers", name: "Add Line Numbers", category: "text", icon: ListOrdered, description: "Prefix each line with a number, with custom start, padding and separator.", keywords: ["number", "lines", "enumerate"] },
  { slug: "prefix-suffix", name: "Add Prefix & Suffix", category: "text", icon: WrapText, description: "Add text to the start and/or end of every line.", keywords: ["prefix", "suffix", "wrap", "lines", "quote"] },
  { slug: "normalize-line-endings", name: "Normalize Line Endings", category: "text", icon: Repeat, description: "Convert between LF, CRLF and CR line endings.", keywords: ["crlf", "lf", "newline", "line endings", "windows", "unix"] },
  { slug: "tabs-spaces", name: "Tabs ↔ Spaces", category: "text", icon: Space, description: "Convert tabs to spaces or leading spaces to tabs.", keywords: ["tabs", "spaces", "indentation"] },
  { slug: "unique-words", name: "Extract Unique Words", category: "text", icon: Sparkles, description: "List every distinct word with optional counts and sorting.", keywords: ["unique", "words", "vocabulary", "frequency"] },
  { slug: "slug-generator", name: "Slug Generator", category: "text", alsoIn: ["developer"], icon: Link2, description: "Create clean, URL-friendly slugs, with accent transliteration.", keywords: ["slug", "url", "permalink", "seo"] },
  { slug: "html-entities", name: "HTML Entity Encoder / Decoder", category: "web", alsoIn: ["text"], icon: Brackets, description: "Escape special characters as HTML entities, or decode entities back to text.", keywords: ["html", "entities", "escape", "unescape", "&amp;"] },
  { slug: "unicode-inspector", name: "Unicode Inspector", category: "text", icon: ScanText, description: "Inspect every character: code point, name category, UTF-8 and UTF-16 encoding.", keywords: ["unicode", "code point", "utf-8", "emoji", "characters"] },
  { slug: "lorem-ipsum", name: "Lorem Ipsum Generator", category: "text", icon: FileText, description: "Generate placeholder paragraphs, sentences or words.", keywords: ["lorem", "ipsum", "placeholder", "dummy text"] },

  /* --------------------------------- JSON --------------------------------- */
  { slug: "json-formatter", name: "JSON Formatter", category: "json", icon: FileJson, popular: true, description: "Pretty-print JSON with custom indentation and optional key sorting.", keywords: ["format", "beautify", "pretty print", "indent"] },
  { slug: "json-validator", name: "JSON Validator", category: "json", icon: ShieldCheck, popular: true, description: "Validate JSON and pinpoint syntax errors by line and column.", keywords: ["validate", "lint", "syntax", "error"] },
  { slug: "json-minifier", name: "JSON Minifier", category: "json", icon: Minimize2, description: "Remove whitespace from JSON to make it as compact as possible.", keywords: ["minify", "compress", "compact"] },
  { slug: "json-viewer", name: "JSON Viewer", category: "json", icon: Eye, description: "Read JSON with highlighting and a structural summary: types, depth and size.", keywords: ["view", "read", "inspect", "stats"] },
  { slug: "json-tree", name: "JSON Tree Explorer", category: "json", icon: TreePine, description: "Browse JSON as a collapsible tree, search keys and copy paths.", keywords: ["tree", "explore", "navigate", "path"] },
  { slug: "json-to-csv", name: "JSON to CSV", category: "json", icon: Table, description: "Convert an array of JSON objects into CSV, flattening nested fields.", keywords: ["csv", "spreadsheet", "excel", "export"] },
  { slug: "csv-to-json", name: "CSV to JSON", category: "json", icon: Columns3, description: "Parse CSV into JSON with header detection and type inference.", keywords: ["csv", "parse", "import", "spreadsheet"] },
  { slug: "json-to-yaml", name: "JSON to YAML", category: "json", icon: FileType2, description: "Convert JSON into clean, readable YAML.", keywords: ["yaml", "yml", "convert"] },
  { slug: "yaml-to-json", name: "YAML to JSON", category: "json", icon: FileCode2, description: "Convert YAML documents into JSON.", keywords: ["yaml", "yml", "convert", "parse"] },
  { slug: "json-path", name: "JSON Path Query", category: "json", icon: FileSearch, description: "Query JSON with path expressions such as $.users[*].email.", keywords: ["jsonpath", "query", "select", "filter"] },
  { slug: "json-diff", name: "JSON Diff", category: "json", icon: ArrowLeftRight, description: "Structurally compare two JSON documents and list added, removed and changed values.", keywords: ["diff", "compare", "changes"] },
  { slug: "json-schema-validator", name: "JSON Schema Validator", category: "json", icon: Shield, description: "Validate JSON data against a JSON Schema (draft-07 and 2019-09+ keywords).", keywords: ["schema", "ajv", "validate", "contract"] },
  { slug: "json-escape", name: "JSON Escape / Unescape", category: "json", icon: Code2, description: "Escape text into a JSON string literal or unescape it back.", keywords: ["escape", "unescape", "string", "quotes"] },
  { slug: "json-array-object", name: "JSON Array ↔ Object", category: "json", icon: Layers, description: "Turn arrays into keyed objects, objects into entry arrays, and more.", keywords: ["array", "object", "entries", "key by", "convert"] },

  /* ------------------------------ HTML & CSS ------------------------------ */
  { slug: "html-formatter", name: "HTML Formatter", category: "web", icon: FileCode2, popular: true, description: "Beautify HTML with consistent indentation using Prettier.", keywords: ["html", "beautify", "format", "indent"] },
  { slug: "html-minifier", name: "HTML Minifier", category: "web", icon: Minimize2, description: "Remove comments and collapse whitespace in HTML.", keywords: ["html", "minify", "compress"] },
  { slug: "html-preview", name: "HTML Preview", category: "web", icon: PanelsTopLeft, description: "Render HTML in an isolated, script-free sandbox.", keywords: ["html", "preview", "render", "sandbox"], note: "Scripts never run: the preview frame is sandboxed without script permission." },
  { slug: "html-sanitizer", name: "HTML Sanitizer Preview", category: "web", icon: ShieldCheck, description: "See what DOMPurify removes from untrusted HTML and preview the cleaned result.", keywords: ["sanitize", "xss", "dompurify", "clean"], note: "Client-side sanitisation helps preview content but is not a substitute for server-side output encoding and a Content Security Policy." },
  { slug: "css-formatter", name: "CSS Formatter", category: "web", icon: Braces, description: "Beautify CSS, SCSS and Less with Prettier.", keywords: ["css", "beautify", "format", "scss", "less"] },
  { slug: "css-minifier", name: "CSS Minifier", category: "web", icon: Minimize2, description: "Strip comments and whitespace from CSS safely.", keywords: ["css", "minify", "compress"] },
  { slug: "color-converter", name: "Color Converter", category: "web", alsoIn: ["developer"], icon: Palette, popular: true, description: "Convert colours between HEX, RGB, HSL, HSV and CMYK, and check contrast.", keywords: ["color", "colour", "hex", "rgb", "hsl", "contrast", "wcag"] },
  { slug: "gradient-generator", name: "CSS Gradient Generator", category: "web", icon: Blend, description: "Design linear, radial and conic gradients visually and copy the CSS.", keywords: ["gradient", "linear", "radial", "background"] },
  { slug: "box-shadow-generator", name: "Box Shadow Generator", category: "web", icon: Square, description: "Layer box shadows visually and copy the CSS.", keywords: ["shadow", "box-shadow", "elevation"] },
  { slug: "flex-grid-helper", name: "Flexbox & Grid Playground", category: "web", icon: LayoutGrid, description: "Experiment with flexbox and grid properties and copy the CSS.", keywords: ["flexbox", "grid", "layout", "align", "justify"] },
  { slug: "css-unit-converter", name: "CSS Unit Converter", category: "web", icon: Ruler, description: "Convert between px, rem, em, pt, %, vw, vh, cm, mm and in.", keywords: ["px", "rem", "em", "units", "convert"] },
  { slug: "snippet-preview", name: "HTML/CSS Snippet Playground", category: "web", icon: Code2, description: "Write HTML and CSS side by side with a live sandboxed preview.", keywords: ["playground", "snippet", "codepen", "preview"] },

  /* ------------------------------- Developer ------------------------------ */
  { slug: "js-formatter", name: "JavaScript / TypeScript Formatter", category: "developer", icon: FileCode2, popular: true, description: "Format JavaScript, TypeScript, JSX and TSX with Prettier.", keywords: ["javascript", "typescript", "prettier", "beautify", "jsx"] },
  { slug: "url-encoder", name: "URL Encoder / Decoder", category: "developer", alsoIn: ["text"], icon: Link2, description: "Percent-encode or decode text and inspect URL components.", keywords: ["url", "encode", "decode", "percent", "query string"] },
  { slug: "base64", name: "Base64 Encoder / Decoder", category: "developer", icon: Binary, popular: true, description: "Encode and decode Base64 (UTF-8 safe), including URL-safe Base64 and files.", keywords: ["base64", "encode", "decode", "btoa", "atob"] },
  { slug: "jwt-decoder", name: "JWT Decoder", category: "developer", icon: KeyRound, description: "Decode a JSON Web Token's header and payload and inspect its claims.", keywords: ["jwt", "token", "decode", "claims", "bearer"], note: "Decoding does not verify the signature. Never trust a token's contents without server-side verification." },
  { slug: "uuid-generator", name: "UUID Generator", category: "developer", icon: Fingerprint, description: "Generate UUID v4 and time-ordered v7 identifiers in bulk.", keywords: ["uuid", "guid", "v4", "v7", "id"] },
  { slug: "hash-generator", name: "Hash Generator", category: "developer", icon: Hash, description: "Compute SHA-1, SHA-256, SHA-384, SHA-512 and MD5 digests of text or files.", keywords: ["hash", "sha256", "sha1", "md5", "checksum", "digest"], note: "A fast hash is not a password-storage scheme. Use a dedicated algorithm such as Argon2 or bcrypt on a server for passwords." },
  { slug: "timestamp-converter", name: "Unix Timestamp Converter", category: "developer", icon: Clock, description: "Convert Unix timestamps (seconds or milliseconds) to dates and back.", keywords: ["unix", "epoch", "timestamp", "time"] },
  { slug: "datetime-converter", name: "Date & Time Converter", category: "developer", icon: CalendarClock, description: "Convert dates between time zones and formats such as ISO 8601 and RFC 2822.", keywords: ["date", "time", "timezone", "iso", "convert"] },
  { slug: "regex-tester", name: "Regex Tester", category: "developer", icon: Regex, popular: true, description: "Test regular expressions with live match highlighting and capture groups.", keywords: ["regex", "regular expression", "match", "test", "pattern"] },
  { slug: "markdown-preview", name: "Markdown Preview", category: "developer", alsoIn: ["text"], icon: FileText, description: "Write GitHub-flavoured Markdown with a live, sanitised preview.", keywords: ["markdown", "md", "preview", "gfm"] },
  { slug: "xml-formatter", name: "XML Formatter & Validator", category: "developer", icon: Code2, description: "Validate XML and format or minify it.", keywords: ["xml", "format", "validate", "pretty"] },
  { slug: "sql-formatter", name: "SQL Formatter", category: "developer", icon: Database, description: "Format SQL for PostgreSQL, MySQL, SQLite, T-SQL and more.", keywords: ["sql", "format", "query", "postgres", "mysql"] },
  { slug: "qr-generator", name: "QR Code Generator", category: "image", alsoIn: ["developer"], icon: QrCode, popular: true, description: "Create QR codes for links, text, Wi-Fi and contacts; export PNG or SVG.", keywords: ["qr", "qrcode", "barcode", "wifi", "vcard"] },

  /* --------------------------------- Image -------------------------------- */
  { slug: "image-converter", name: "Image Converter", category: "image", icon: Images, popular: true, description: "Convert images between PNG, JPEG and WebP with quality control.", keywords: ["convert", "png", "jpg", "jpeg", "webp", "image"] },
  { slug: "image-resizer", name: "Image Resizer", category: "image", icon: ScanLine, description: "Resize images by pixels or percentage while keeping the aspect ratio.", keywords: ["resize", "scale", "dimensions", "image"] },
  { slug: "image-to-base64", name: "Image to Base64", category: "image", alsoIn: ["developer"], icon: Copy, description: "Encode images as Base64 data URIs for CSS or HTML.", keywords: ["base64", "data uri", "inline", "image"] },
  { slug: "palette-extractor", name: "Colour Palette Extractor", category: "image", icon: Palette, description: "Extract the dominant colours from an image.", keywords: ["palette", "colors", "dominant", "extract"] },
];

export const TOOL_BY_SLUG = new Map(TOOLS.map((t) => [t.slug, t]));

export function getCategory(id: ToolCategoryId) {
  return TOOL_CATEGORIES.find((c) => c.id === id)!;
}

export function toolsInCategory(id: ToolCategoryId): ToolMeta[] {
  return TOOLS.filter((t) => t.category === id || t.alsoIn?.includes(id));
}

export function toolHref(tool: Pick<ToolMeta, "slug" | "category">): string {
  return `/tools/${tool.category}/${tool.slug}/`;
}

export function categoryHref(id: ToolCategoryId): string {
  return `/tools/${id}/`;
}

/** Lightweight fuzzy-ish search across names, descriptions and keywords. */
export function searchTools(query: string, list: ToolMeta[] = TOOLS): ToolMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  const terms = q.split(/\s+/);
  return list
    .map((tool) => {
      const hay = `${tool.name} ${tool.description} ${tool.keywords.join(" ")} ${tool.slug}`.toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return null;
      const score = (tool.name.toLowerCase().startsWith(q) ? 10 : 0) + (tool.name.toLowerCase().includes(q) ? 5 : 0) + (tool.keywords.some((k) => k.startsWith(q)) ? 3 : 0) + (tool.popular ? 1 : 0);
      return { tool, score };
    })
    .filter((x): x is { tool: ToolMeta; score: number } => x !== null)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.tool);
}

