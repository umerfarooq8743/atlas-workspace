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
  AppWindow,
  Calculator,
  CalendarDays,
  Combine,
  Crop,
  Dices,
  FileImage,
  FileLock2,
  FileOutput,
  FileSpreadsheet,
  FileStack,
  GitBranch,
  Globe,
  HardDrive,
  Info as InfoIcon,
  KeySquare,
  Landmark,
  ListChecks,
  Network,
  Percent,
  Receipt,
  RotateCw,
  Scaling,
  ScrollText,
  Shapes,
  Shrink,
  SlidersHorizontal,
  Stamp,
  Tag,
  Tags,
  Timer,
  TimerReset,
  Variable,
  Wand2,
  Workflow,
} from "lucide-react";

/**
 * Tool categories. `tone` links each category to a product-area accent
 * colour defined in globals.css (`data-tone`). IDs are part of public URLs,
 * so never rename them.
 */
export const TOOL_CATEGORIES = [
  {
    id: "text",
    name: "Text & Writing",
    short: "Text",
    description: "Change case, clean up pasted text, count words, compare drafts and convert Markdown, instantly in your browser.",
    icon: Type,
    tone: "writing",
  },
  {
    id: "json",
    name: "JSON & Data",
    short: "JSON",
    description: "Format, validate, explore, query, diff and convert JSON to and from CSV, YAML and TypeScript.",
    icon: Braces,
    tone: "dev",
  },
  {
    id: "web",
    name: "HTML & CSS",
    short: "HTML & CSS",
    description: "Format and minify markup and styles, preview snippets safely, and generate gradients and shadows.",
    icon: Code2,
    tone: "dev",
  },
  {
    id: "developer",
    name: "Developer Tools",
    short: "Developer",
    description: "Encoders, decoders, generators, parsers and formatters for everyday engineering work.",
    icon: SquareCode,
    tone: "dev",
  },
  {
    id: "pdf",
    name: "PDF & Files",
    short: "PDF",
    description: "Convert between PDF, Word, Excel, CSV and text, extract tables from PDFs, merge, split, optimise and watermark PDFs, and check what a file really is.",
    icon: FileStack,
    tone: "files",
  },
  {
    id: "image",
    name: "Image & Design",
    short: "Image",
    description: "Compress, crop, resize and convert images, make favicons and QR codes, and look up social image sizes.",
    icon: ImageIcon,
    tone: "design",
  },
  {
    id: "productivity",
    name: "Everyday Calculators",
    short: "Everyday",
    description: "Percentages, discounts, loans, dates, units, world clocks, timers and random pickers for daily tasks.",
    icon: Calculator,
    tone: "productivity",
  },
] as const;

export type ToolTone = "career" | "dev" | "writing" | "design" | "files" | "productivity";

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
  /** Release in which the tool was added; drives the "New" label. */
  added?: string;
  /** The tool has no text input worth saving as a snippet. */
  noSnippets?: boolean;
}

/** Tools added in this release show a "New" badge. */
export const CURRENT_RELEASE = "2026.10";

export const TOOLS: ToolMeta[] = [
  { slug: "zip-archive", name: "ZIP Archive Creator & Extractor", category: "pdf", icon: FileStack, noSnippets: true, added: "2026.11", description: "Create ZIP bundles, inspect archive contents and download individual files privately in your browser.", keywords: ["zip", "archive", "extract", "unzip", "bundle", "compress"], note: "Up to 200 input files / 25 MB. ZIP inspection is limited to 1,000 entries / 64 MB expanded. Encrypted ZIPs, ZIP64, RAR and 7z are unsupported." },
  { slug: "batch-file-renamer", name: "Batch File Renamer", category: "pdf", alsoIn: ["productivity"], icon: Tags, noSnippets: true, added: "2026.11", description: "Preview safe bulk filenames with prefixes, suffixes, literal replacements and numbering; download renamed copies in a ZIP.", keywords: ["rename", "batch", "bulk", "files", "numbering", "prefix", "suffix"], note: "Original files are never changed. Extensions are preserved; unsafe names are cleaned and collisions numbered. Up to 200 files / 25 MB total." },
  /* --------------------------------- Text --------------------------------- */
  { slug: "case-converter", name: "Case Converter", category: "text", icon: CaseSensitive, popular: true, description: "Convert text between 18 case styles (UPPER, lower, Title, Sentence, camelCase, snake_case, kebab-case and more), then keep editing the result with undo, clean-up and find & replace.", keywords: ["uppercase", "lowercase", "title case", "sentence case", "camel", "snake", "kebab", "pascal", "constant", "screaming snake", "screaming kebab", "header case", "alternating", "slug"] },
  { slug: "word-counter", name: "Word & Character Counter", category: "text", icon: Sigma, popular: true, description: "Count characters, words, sentences, lines and paragraphs, with reading time and top words.", keywords: ["count", "characters", "words", "lines", "reading time"] },
  { slug: "text-diff", name: "Text Compare & Diff", category: "text", alsoIn: ["developer"], icon: FileDiff, popular: true, description: "Compare two texts line by line, word by word or character by character, side by side or unified, with similarity, statistics and a downloadable report.", keywords: ["diff", "compare", "difference", "changes", "similarity", "side by side", "unified diff"] },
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
  { slug: "json-schema-validator", name: "JSON Schema Validator", category: "json", icon: Shield, description: "Validate JSON data against JSON Schema draft-07 with common format checks.", keywords: ["schema", "ajv", "validate", "contract"] },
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

  /* ------------------------------ Added 2026.10 ---------------------------- */
  { slug: "json-to-typescript", name: "JSON to TypeScript", category: "json", alsoIn: ["developer"], icon: FileCode2, added: "2026.10", description: "Generate TypeScript interfaces or types from a JSON sample, with optional and nullable fields inferred.", keywords: ["typescript", "interface", "types", "ts", "json"] },
  { slug: "html-to-markdown", name: "HTML to Markdown", category: "text", alsoIn: ["web"], icon: ScrollText, added: "2026.10", description: "Convert HTML into clean Markdown: headings, lists, links, tables and code blocks.", keywords: ["html", "markdown", "convert", "md"] },
  { slug: "markdown-to-html", name: "Markdown to HTML", category: "text", alsoIn: ["web"], icon: FileCode2, added: "2026.10", description: "Convert GitHub-flavoured Markdown to sanitised HTML you can paste anywhere.", keywords: ["markdown", "html", "convert", "gfm"] },
  { slug: "markdown-to-text", name: "Markdown to Plain Text", category: "text", icon: Pilcrow, added: "2026.10", description: "Strip Markdown formatting and keep readable plain text.", keywords: ["markdown", "plain text", "strip", "remove formatting"] },
  { slug: "text-cleaner", name: "Text Cleaner", category: "text", icon: Wand2, added: "2026.10", description: "Fix text pasted from PDFs and Word: straighten quotes, normalise dashes and spaces, remove invisible characters.", keywords: ["clean", "smart quotes", "zero width", "nbsp", "paste", "normalize"] },
  { slug: "slug-to-text", name: "Slug to Text", category: "text", icon: Tag, added: "2026.10", description: "Turn slugs, file names and camelCase identifiers back into readable words.", keywords: ["slug", "unslugify", "words", "camelcase", "title"] },
  { slug: "password-generator", name: "Password Generator", category: "developer", icon: KeySquare, popular: true, added: "2026.10", noSnippets: true, description: "Create strong passwords and passphrases with a secure random generator and see their entropy.", keywords: ["password", "passphrase", "random", "secure", "strong", "diceware"] },
  { slug: "id-generator", name: "ULID & Nano ID Generator", category: "developer", icon: Hash, added: "2026.10", noSnippets: true, description: "Generate sortable ULIDs or compact Nano IDs with custom alphabets, and decode ULID timestamps.", keywords: ["ulid", "nanoid", "id", "unique", "identifier"] },
  { slug: "cron-helper", name: "Cron Expression Helper", category: "developer", icon: Workflow, added: "2026.10", noSnippets: true, description: "Explain a cron expression in plain English and preview its next run times.", keywords: ["cron", "crontab", "schedule", "job", "next run"] },
  { slug: "semver-compare", name: "Semantic Version Compare", category: "developer", icon: GitBranch, added: "2026.10", noSnippets: true, description: "Compare and sort semantic versions and test them against ranges like ^1.2.0.", keywords: ["semver", "version", "compare", "range", "npm"] },
  { slug: "url-parser", name: "URL & Query String Parser", category: "developer", alsoIn: ["web"], icon: Network, added: "2026.10", noSnippets: true, description: "Break a URL into its parts and edit query parameters in a table.", keywords: ["url", "query string", "params", "parse", "search params"] },
  { slug: "http-headers", name: "HTTP Header Inspector", category: "developer", alsoIn: ["web"], icon: InfoIcon, added: "2026.10", noSnippets: true, description: "Paste request or response headers to read them, explain them and spot missing security headers.", keywords: ["http", "headers", "security", "cors", "hsts", "csp"], note: "Toolnest only analyses the text you paste. It never sends a request to any server." },
  { slug: "env-parser", name: ".env Parser", category: "developer", icon: Variable, added: "2026.10", noSnippets: true, description: "Validate dotenv files, find duplicate keys and convert them to JSON, with secrets masked.", keywords: ["env", "dotenv", "environment variables", "config"] },
  { slug: "gitignore-generator", name: ".gitignore Generator", category: "developer", icon: ListChecks, added: "2026.10", noSnippets: true, description: "Build a .gitignore from templates for languages, frameworks, editors and operating systems.", keywords: ["gitignore", "git", "ignore", "node", "python"] },
  { slug: "svg-optimizer", name: "SVG Optimizer", category: "image", alsoIn: ["web"], icon: Shapes, added: "2026.10", noSnippets: true, description: "Shrink SVG files by removing editor metadata, comments and scripts, with a safe preview.", keywords: ["svg", "optimize", "minify", "clean"] },

  { slug: "pdf-merge", name: "Merge PDFs", category: "pdf", icon: Combine, popular: true, added: "2026.10", noSnippets: true, description: "Combine several PDFs into one file in the order you choose.", keywords: ["merge", "combine", "join", "pdf"], note: "Password-protected PDFs cannot be processed. Very large files may exceed browser memory." },
  { slug: "pdf-split", name: "Split & Extract PDF Pages", category: "pdf", icon: FileOutput, added: "2026.10", noSnippets: true, description: "Extract or reorder page ranges into a new PDF, or split a document every N pages.", keywords: ["split", "extract", "pages", "pdf", "reorder"], note: "Password-protected PDFs cannot be processed." },
  { slug: "pdf-rotate", name: "Rotate PDF Pages", category: "pdf", icon: RotateCw, added: "2026.10", noSnippets: true, description: "Rotate all or selected PDF pages by 90 or 180 degrees.", keywords: ["rotate", "pdf", "orientation", "landscape"] },
  { slug: "pdf-page-numbers", name: "Add Page Numbers to PDF", category: "pdf", icon: ListOrdered, added: "2026.10", noSnippets: true, description: "Stamp page numbers like “Page 3 of 10” in any corner of a PDF.", keywords: ["page numbers", "pdf", "number pages", "footer"] },
  { slug: "pdf-watermark", name: "PDF Watermark", category: "pdf", icon: Stamp, added: "2026.10", noSnippets: true, description: "Add a diagonal text watermark such as DRAFT or CONFIDENTIAL to every page.", keywords: ["watermark", "stamp", "pdf", "confidential", "draft"] },
  { slug: "image-to-pdf", name: "Images to PDF", category: "pdf", alsoIn: ["image"], icon: FileImage, popular: true, added: "2026.10", noSnippets: true, description: "Turn photos and screenshots into a single PDF, one image per page.", keywords: ["image to pdf", "jpg to pdf", "png to pdf", "photos", "scan"] },
  { slug: "pdf-metadata", name: "PDF Metadata Viewer & Editor", category: "pdf", icon: FileLock2, added: "2026.10", noSnippets: true, description: "Inspect page sizes and document properties, and edit a PDF's title, author and keywords.", keywords: ["metadata", "properties", "title", "author", "pdf info"] },
  { slug: "text-to-pdf", name: "Text to PDF", category: "pdf", alsoIn: ["text"], icon: FileText, added: "2026.10", noSnippets: true, description: "Create a clean, paginated PDF from plain text.", keywords: ["text to pdf", "txt", "convert", "notes"] },
  { slug: "csv-viewer", name: "CSV Viewer & Cleaner", category: "pdf", alsoIn: ["json"], icon: FileSpreadsheet, added: "2026.10", noSnippets: true, description: "View CSV as a sortable, filterable table, validate it and remove empty or duplicate rows.", keywords: ["csv", "viewer", "table", "clean", "validate", "spreadsheet", "tsv"] },

  { slug: "image-compressor", name: "Image Compressor", category: "image", icon: Shrink, popular: true, added: "2026.10", noSnippets: true, description: "Reduce image file size with a quality slider and side-by-side comparison.", keywords: ["compress", "optimize", "reduce size", "jpeg", "webp", "image"] },
  { slug: "image-cropper", name: "Image Cropper", category: "image", icon: Crop, added: "2026.10", noSnippets: true, description: "Crop images freely or to fixed ratios such as 1:1, 16:9 and 4:5.", keywords: ["crop", "trim", "aspect ratio", "image", "square"] },
  { slug: "favicon-generator", name: "Favicon Generator", category: "image", alsoIn: ["web"], icon: AppWindow, added: "2026.10", noSnippets: true, description: "Create favicon.ico, Apple touch and manifest icons from one image.", keywords: ["favicon", "ico", "icon", "apple touch", "manifest"] },
  { slug: "svg-to-png", name: "SVG to PNG", category: "image", icon: Scaling, added: "2026.10", noSnippets: true, description: "Render SVG code or files to PNG, JPEG or WebP at any scale.", keywords: ["svg", "png", "rasterize", "convert", "export"] },
  { slug: "social-image-sizes", name: "Social Media Image Sizes", category: "image", icon: Tags, added: "2026.10", noSnippets: true, description: "Reference sizes for LinkedIn, YouTube, X, Facebook and Instagram, with one-click designs in Banner Studio.", keywords: ["social media", "sizes", "dimensions", "banner", "cover", "thumbnail"] },

  { slug: "percentage-calculator", name: "Percentage Calculator", category: "productivity", icon: Percent, popular: true, added: "2026.10", noSnippets: true, description: "Work out X% of Y, what percent one number is of another, and percentage change.", keywords: ["percent", "percentage", "change", "increase", "decrease"] },
  { slug: "discount-calculator", name: "Discount Calculator", category: "productivity", icon: Receipt, added: "2026.10", noSnippets: true, description: "Find the sale price and savings, including stacked discounts and sales tax.", keywords: ["discount", "sale", "price", "savings", "tax", "vat"] },
  { slug: "tip-calculator", name: "Tip & Split Bill Calculator", category: "productivity", icon: Calculator, added: "2026.10", noSnippets: true, description: "Calculate the tip and split a bill evenly between people.", keywords: ["tip", "split bill", "restaurant", "share", "gratuity"] },
  { slug: "loan-calculator", name: "Loan Calculator", category: "productivity", icon: Landmark, added: "2026.10", noSnippets: true, description: "Monthly payment, total interest and amortisation schedule for a fixed-rate loan.", keywords: ["loan", "mortgage", "emi", "interest", "amortization", "payment"] },
  { slug: "date-calculator", name: "Date Calculator", category: "productivity", icon: CalendarDays, added: "2026.10", noSnippets: true, description: "Days between dates, business days, adding or subtracting time, and exact age.", keywords: ["date", "days between", "age", "add days", "business days"] },
  { slug: "unit-converter", name: "Unit Converter", category: "productivity", icon: SlidersHorizontal, popular: true, added: "2026.10", noSnippets: true, description: "Convert length, weight, temperature, volume, area, speed, time and data units.", keywords: ["convert", "units", "metric", "imperial", "km", "miles", "kg", "celsius"] },
  { slug: "data-size-converter", name: "File Size Converter", category: "productivity", alsoIn: ["developer"], icon: HardDrive, added: "2026.10", noSnippets: true, description: "Convert between bytes, KB, MB, GB and their binary KiB, MiB and GiB equivalents.", keywords: ["bytes", "kb", "mb", "gb", "mib", "file size", "storage"] },
  { slug: "world-clock", name: "World Clock & Time Zone Planner", category: "productivity", alsoIn: ["developer"], icon: Globe, added: "2026.10", noSnippets: true, description: "See the time across cities and plan meetings with working-hours hints.", keywords: ["world clock", "time zone", "meeting planner", "utc"] },
  { slug: "pomodoro-timer", name: "Pomodoro Timer", category: "productivity", icon: Timer, added: "2026.10", noSnippets: true, description: "Focus sessions and breaks with configurable durations and an audible alert.", keywords: ["pomodoro", "focus", "timer", "productivity", "break"] },
  { slug: "stopwatch-timer", name: "Stopwatch & Countdown", category: "productivity", icon: TimerReset, added: "2026.10", noSnippets: true, description: "A precise stopwatch with laps and a countdown timer with an alert.", keywords: ["stopwatch", "countdown", "timer", "lap"] },
  { slug: "random-picker", name: "Random Number & Picker", category: "productivity", icon: Dices, added: "2026.10", noSnippets: true, description: "Generate random numbers without repeats or pick winners from a list fairly.", keywords: ["random", "number", "picker", "raffle", "lottery", "shuffle"] },

  /* ------------------------- Document conversion (Phase 2) ------------------------ */
  { slug: "pdf-to-docx", name: "PDF to Word (DOCX)", category: "pdf", alsoIn: ["text"], icon: FileType2, popular: true, added: "2026.10", noSnippets: true, description: "Turn a text-based PDF into an editable Word document with headings, paragraphs, lists and tables rebuilt.", keywords: ["pdf to word", "pdf to docx", "convert", "editable", "word"], note: "Exact visual fidelity is not guaranteed: layout is rebuilt from text positions. Scanned PDFs need OCR, which Toolnest does not have." },
  { slug: "docx-to-pdf", name: "Word to PDF", category: "pdf", alsoIn: ["text"], icon: FileOutput, popular: true, added: "2026.10", noSnippets: true, description: "Convert a .docx document to PDF with headings, lists, tables, links and images, choosing page size and margins.", keywords: ["word to pdf", "docx to pdf", "convert", "document"], note: "Word's exact fonts, headers/footers and page layout are not reproduced; the PDF uses a clean, consistent style." },
  { slug: "docx-to-text", name: "Word to Plain Text", category: "pdf", alsoIn: ["text"], icon: ScrollText, added: "2026.10", noSnippets: true, description: "Extract the text of a .docx file, keeping list markers and tab-separated tables.", keywords: ["docx to txt", "word to text", "extract text", "plain text"] },
  { slug: "txt-to-docx", name: "Text to Word (DOCX)", category: "pdf", alsoIn: ["text"], icon: FileText, added: "2026.10", noSnippets: true, description: "Create a Word document from pasted text or a .txt file, optionally turning # lines into headings and - lines into lists.", keywords: ["txt to docx", "text to word", "convert", "create word document"] },
  { slug: "xlsx-to-csv", name: "Excel to CSV", category: "pdf", alsoIn: ["json"], icon: Table, popular: true, added: "2026.10", noSnippets: true, description: "Export one or more Excel sheets as CSV with your choice of delimiter, BOM and formula-injection protection.", keywords: ["xlsx to csv", "excel to csv", "convert", "spreadsheet", "export"], note: "Formulas and macros are never run: the values Excel saved are used." },
  { slug: "csv-to-xlsx", name: "CSV to Excel", category: "pdf", alsoIn: ["json"], icon: FileSpreadsheet, popular: true, added: "2026.10", noSnippets: true, description: "Turn CSV into a real Excel workbook, with numbers, dates and TRUE/FALSE as typed cells and IDs kept as text.", keywords: ["csv to xlsx", "csv to excel", "convert", "spreadsheet"] },
  { slug: "spreadsheet-to-pdf", name: "Excel & CSV to PDF", category: "pdf", icon: Columns3, added: "2026.10", noSnippets: true, description: "Print spreadsheets to PDF with orientation, margins, fit-to-width or custom scaling, and a repeated header row.", keywords: ["excel to pdf", "xlsx to pdf", "csv to pdf", "print", "spreadsheet"] },
  { slug: "pdf-table-extractor", name: "PDF Table Extractor", category: "pdf", alsoIn: ["json"], icon: LayoutGrid, added: "2026.10", noSnippets: true, description: "Find tables in a PDF and download them as CSV or Excel.", keywords: ["pdf to excel", "pdf to csv", "extract tables", "pdf table", "data"], note: "Works on PDFs with selectable text. Tables in scanned pages or images need OCR, which Toolnest does not have." },
  { slug: "pdf-optimize", name: "Optimise PDF", category: "pdf", icon: Minimize2, added: "2026.10", noSnippets: true, description: "Shrink PDFs losslessly by compressing their structure and removing unused data, with an honest before/after size.", keywords: ["compress pdf", "reduce pdf size", "optimize", "smaller pdf"], note: "Lossless only: images are not re-compressed, so files made mostly of photos may not get much smaller." },
  { slug: "file-inspector", name: "File Inspector & Validator", category: "pdf", alsoIn: ["developer"], icon: FileSearch, added: "2026.10", noSnippets: true, description: "Find out what a file really is from its contents, check its size, pages or sheets, and spot misleading extensions.", keywords: ["file type", "file info", "validate", "mime", "extension", "page count"] },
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

export function isNewTool(tool: Pick<ToolMeta, "added">): boolean {
  return tool.added === CURRENT_RELEASE;
}

/** Tools that share a category, ranked by keyword overlap, for "related tools". */
export function relatedTools(slug: string, limit = 4): ToolMeta[] {
  const tool = TOOL_BY_SLUG.get(slug);
  if (!tool) return [];
  const cats = new Set<ToolCategoryId>([tool.category, ...(tool.alsoIn ?? [])]);
  const words = new Set(tool.keywords);
  return TOOLS.filter((t) => t.slug !== slug && (cats.has(t.category) || t.alsoIn?.some((c) => cats.has(c))))
    .map((t) => ({ t, score: t.keywords.filter((k) => words.has(k)).length * 3 + (t.category === tool.category ? 2 : 0) + (t.popular ? 1 : 0) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((x) => x.t);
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

