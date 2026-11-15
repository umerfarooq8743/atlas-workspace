# Toolnest catalog

> Generated from the source registries by `npm run docs:catalog`. Do not edit by hand.

**113 tools** in 7 categories · **43 resume templates** · **29 banner templates** · **11 banner sizes**

Everything runs in the browser. Nothing is uploaded.

## Contents

- [Product areas](#product-areas)
- [Tools](#tools)
  - [Text & Writing](#text--writing) (30)
  - [JSON & Data](#json--data) (19)
  - [HTML & CSS](#html--css) (19)
  - [Developer Tools](#developer-tools) (29)
  - [PDF & Files](#pdf--files) (21)
  - [Image & Design](#image--design) (12)
  - [Everyday Calculators](#everyday-calculators) (12)
- [Resume templates](#resume-templates)
- [Banner templates](#banner-templates)
- [Banner sizes](#banner-sizes)
- [Notepad & Code editor](#notepad--code-editor)
- [Smart Data Import & Insights](#smart-data-import--insights)
- [Sheets](#sheets)
- [Writer](#writer)

## Product areas

| Area | What it is for | Start here |
| --- | --- | --- |
| **Career** | A structured resume builder with 40+ original templates, live pagination, quality checks and PDF export. | Resume builder `/resume/?new=1`<br>Template gallery `/resume/templates/`<br>Resume → LinkedIn banner `/banners/?from=resume` |
| **Developer** | JSON, YAML, TypeScript, regex, JWT, cron, hashes, UUIDs and more, with real parsers instead of fragile regex. | JSON Formatter `/tools/json/json-formatter/`<br>Regex Tester `/tools/developer/regex-tester/`<br>JSON to TypeScript `/tools/json/json-to-typescript/` |
| **Writing** | Case conversion, word counts, diffs, Markdown conversion and a cleaner for text pasted from PDFs and Word. | Word Counter `/tools/text/word-counter/`<br>Text Compare `/tools/text/text-diff/`<br>Text Cleaner `/tools/text/text-cleaner/` |
| **Design** | Banner Studio with 25+ editable templates, plus image compression, cropping, favicons, QR codes and palettes. | Banner Studio `/banners/`<br>Image Compressor `/tools/image/image-compressor/`<br>Favicon Generator `/tools/image/favicon-generator/` |
| **PDF & Files** | Convert PDF, Word, Excel and CSV files, extract PDF tables, and merge, split, optimise and watermark PDFs. | Writer `/writer/`<br>Sheets `/sheets/`<br>Excel & CSV import `/data-import/`<br>PDF to Word `/tools/pdf/pdf-to-docx/`<br>Merge PDFs `/tools/pdf/pdf-merge/`<br>Excel to CSV `/tools/pdf/xlsx-to-csv/` |
| **Everyday** | Percentages, loans, dates, units, time zones, a Pomodoro timer and Markdown notes for daily work. | Notepad & code editor `/notes/`<br>Unit Converter `/tools/productivity/unit-converter/`<br>Pomodoro Timer `/tools/productivity/pomodoro-timer/` |

## Tools

Each tool lives at `/tools/<category>/<slug>/`. 🆕 = added in the current release, ⭐ = popular. A tool may also appear in other categories ("Also in").

### Text & Writing

Change case, clean up pasted text, count words, compare drafts and convert Markdown, instantly in your browser.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **Case Converter** ⭐ | Convert text between 17 cases: UPPER, lower, Title, Sentence, camelCase, snake_case, kebab-case and more. | `/tools/text/case-converter/` | — |
| 2 | **Word & Character Counter** ⭐ | Count characters, words, sentences, lines and paragraphs, with reading time and top words. | `/tools/text/word-counter/` | — |
| 3 | **Text Compare & Diff** ⭐ | Compare two texts line by line, word by word or character by character. | `/tools/text/text-diff/` | Developer |
| 4 | **Find & Replace** | Search and replace text with plain matching or regular expressions. | `/tools/text/find-replace/` | — |
| 5 | **Trim Whitespace** | Remove leading, trailing and repeated whitespace from text. | `/tools/text/trim-whitespace/` | — |
| 6 | **Remove Duplicate Lines** | Delete repeated lines while keeping the original order. | `/tools/text/remove-duplicate-lines/` | — |
| 7 | **Sort Lines** | Sort lines alphabetically, naturally, by length, or shuffle them. | `/tools/text/sort-lines/` | — |
| 8 | **Remove Empty Lines** | Strip blank lines, or collapse runs of blank lines into one. | `/tools/text/remove-empty-lines/` | — |
| 9 | **Reverse Text** | Reverse characters (emoji-safe), words or line order. | `/tools/text/reverse-text/` | — |
| 10 | **Add Line Numbers** | Prefix each line with a number, with custom start, padding and separator. | `/tools/text/add-line-numbers/` | — |
| 11 | **Add Prefix & Suffix** | Add text to the start and/or end of every line. | `/tools/text/prefix-suffix/` | — |
| 12 | **Normalize Line Endings** | Convert between LF, CRLF and CR line endings. | `/tools/text/normalize-line-endings/` | — |
| 13 | **Tabs ↔ Spaces** | Convert tabs to spaces or leading spaces to tabs. | `/tools/text/tabs-spaces/` | — |
| 14 | **Extract Unique Words** | List every distinct word with optional counts and sorting. | `/tools/text/unique-words/` | — |
| 15 | **Slug Generator** | Create clean, URL-friendly slugs, with accent transliteration. | `/tools/text/slug-generator/` | Developer |
| 16 | **Unicode Inspector** | Inspect every character: code point, name category, UTF-8 and UTF-16 encoding. | `/tools/text/unicode-inspector/` | — |
| 17 | **Lorem Ipsum Generator** | Generate placeholder paragraphs, sentences or words. | `/tools/text/lorem-ipsum/` | — |
| 18 | **HTML to Markdown** 🆕 | Convert HTML into clean Markdown: headings, lists, links, tables and code blocks. | `/tools/text/html-to-markdown/` | HTML & CSS |
| 19 | **Markdown to HTML** 🆕 | Convert GitHub-flavoured Markdown to sanitised HTML you can paste anywhere. | `/tools/text/markdown-to-html/` | HTML & CSS |
| 20 | **Markdown to Plain Text** 🆕 | Strip Markdown formatting and keep readable plain text. | `/tools/text/markdown-to-text/` | — |
| 21 | **Text Cleaner** 🆕 | Fix text pasted from PDFs and Word: straighten quotes, normalise dashes and spaces, remove invisible characters. | `/tools/text/text-cleaner/` | — |
| 22 | **Slug to Text** 🆕 | Turn slugs, file names and camelCase identifiers back into readable words. | `/tools/text/slug-to-text/` | — |

### JSON & Data

Format, validate, explore, query, diff and convert JSON to and from CSV, YAML and TypeScript.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **JSON Formatter** ⭐ | Pretty-print JSON with custom indentation and optional key sorting. | `/tools/json/json-formatter/` | — |
| 2 | **JSON Validator** ⭐ | Validate JSON and pinpoint syntax errors by line and column. | `/tools/json/json-validator/` | — |
| 3 | **JSON Minifier** | Remove whitespace from JSON to make it as compact as possible. | `/tools/json/json-minifier/` | — |
| 4 | **JSON Viewer** | Read JSON with highlighting and a structural summary: types, depth and size. | `/tools/json/json-viewer/` | — |
| 5 | **JSON Tree Explorer** | Browse JSON as a collapsible tree, search keys and copy paths. | `/tools/json/json-tree/` | — |
| 6 | **JSON to CSV** | Convert an array of JSON objects into CSV, flattening nested fields. | `/tools/json/json-to-csv/` | — |
| 7 | **CSV to JSON** | Parse CSV into JSON with header detection and type inference. | `/tools/json/csv-to-json/` | — |
| 8 | **JSON to YAML** | Convert JSON into clean, readable YAML. | `/tools/json/json-to-yaml/` | — |
| 9 | **YAML to JSON** | Convert YAML documents into JSON. | `/tools/json/yaml-to-json/` | — |
| 10 | **JSON Path Query** | Query JSON with path expressions such as $.users[*].email. | `/tools/json/json-path/` | — |
| 11 | **JSON Diff** | Structurally compare two JSON documents and list added, removed and changed values. | `/tools/json/json-diff/` | — |
| 12 | **JSON Schema Validator** | Validate JSON data against a JSON Schema (draft-07 and 2019-09+ keywords). | `/tools/json/json-schema-validator/` | — |
| 13 | **JSON Escape / Unescape** | Escape text into a JSON string literal or unescape it back. | `/tools/json/json-escape/` | — |
| 14 | **JSON Array ↔ Object** | Turn arrays into keyed objects, objects into entry arrays, and more. | `/tools/json/json-array-object/` | — |
| 15 | **JSON to TypeScript** 🆕 | Generate TypeScript interfaces or types from a JSON sample, with optional and nullable fields inferred. | `/tools/json/json-to-typescript/` | Developer |

### HTML & CSS

Format and minify markup and styles, preview snippets safely, and generate gradients and shadows.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **HTML Entity Encoder / Decoder** | Escape special characters as HTML entities, or decode entities back to text. | `/tools/web/html-entities/` | Text |
| 2 | **HTML Formatter** ⭐ | Beautify HTML with consistent indentation using Prettier. | `/tools/web/html-formatter/` | — |
| 3 | **HTML Minifier** | Remove comments and collapse whitespace in HTML. | `/tools/web/html-minifier/` | — |
| 4 | **HTML Preview** | Render HTML in an isolated, script-free sandbox.<br>_Note: Scripts never run: the preview frame is sandboxed without script permission._ | `/tools/web/html-preview/` | — |
| 5 | **HTML Sanitizer Preview** | See what DOMPurify removes from untrusted HTML and preview the cleaned result.<br>_Note: Client-side sanitisation helps preview content but is not a substitute for server-side output encoding and a Content Security Policy._ | `/tools/web/html-sanitizer/` | — |
| 6 | **CSS Formatter** | Beautify CSS, SCSS and Less with Prettier. | `/tools/web/css-formatter/` | — |
| 7 | **CSS Minifier** | Strip comments and whitespace from CSS safely. | `/tools/web/css-minifier/` | — |
| 8 | **Color Converter** ⭐ | Convert colours between HEX, RGB, HSL, HSV and CMYK, and check contrast. | `/tools/web/color-converter/` | Developer |
| 9 | **CSS Gradient Generator** | Design linear, radial and conic gradients visually and copy the CSS. | `/tools/web/gradient-generator/` | — |
| 10 | **Box Shadow Generator** | Layer box shadows visually and copy the CSS. | `/tools/web/box-shadow-generator/` | — |
| 11 | **Flexbox & Grid Playground** | Experiment with flexbox and grid properties and copy the CSS. | `/tools/web/flex-grid-helper/` | — |
| 12 | **CSS Unit Converter** | Convert between px, rem, em, pt, %, vw, vh, cm, mm and in. | `/tools/web/css-unit-converter/` | — |
| 13 | **HTML/CSS Snippet Playground** | Write HTML and CSS side by side with a live sandboxed preview. | `/tools/web/snippet-preview/` | — |

### Developer Tools

Encoders, decoders, generators, parsers and formatters for everyday engineering work.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **JavaScript / TypeScript Formatter** ⭐ | Format JavaScript, TypeScript, JSX and TSX with Prettier. | `/tools/developer/js-formatter/` | — |
| 2 | **URL Encoder / Decoder** | Percent-encode or decode text and inspect URL components. | `/tools/developer/url-encoder/` | Text |
| 3 | **Base64 Encoder / Decoder** ⭐ | Encode and decode Base64 (UTF-8 safe), including URL-safe Base64 and files. | `/tools/developer/base64/` | — |
| 4 | **JWT Decoder** | Decode a JSON Web Token's header and payload and inspect its claims.<br>_Note: Decoding does not verify the signature. Never trust a token's contents without server-side verification._ | `/tools/developer/jwt-decoder/` | — |
| 5 | **UUID Generator** | Generate UUID v4 and time-ordered v7 identifiers in bulk. | `/tools/developer/uuid-generator/` | — |
| 6 | **Hash Generator** | Compute SHA-1, SHA-256, SHA-384, SHA-512 and MD5 digests of text or files.<br>_Note: A fast hash is not a password-storage scheme. Use a dedicated algorithm such as Argon2 or bcrypt on a server for passwords._ | `/tools/developer/hash-generator/` | — |
| 7 | **Unix Timestamp Converter** | Convert Unix timestamps (seconds or milliseconds) to dates and back. | `/tools/developer/timestamp-converter/` | — |
| 8 | **Date & Time Converter** | Convert dates between time zones and formats such as ISO 8601 and RFC 2822. | `/tools/developer/datetime-converter/` | — |
| 9 | **Regex Tester** ⭐ | Test regular expressions with live match highlighting and capture groups. | `/tools/developer/regex-tester/` | — |
| 10 | **Markdown Preview** | Write GitHub-flavoured Markdown with a live, sanitised preview. | `/tools/developer/markdown-preview/` | Text |
| 11 | **XML Formatter & Validator** | Validate XML and format or minify it. | `/tools/developer/xml-formatter/` | — |
| 12 | **SQL Formatter** | Format SQL for PostgreSQL, MySQL, SQLite, T-SQL and more. | `/tools/developer/sql-formatter/` | — |
| 13 | **Password Generator** 🆕 ⭐ | Create strong passwords and passphrases with a secure random generator and see their entropy. | `/tools/developer/password-generator/` | — |
| 14 | **ULID & Nano ID Generator** 🆕 | Generate sortable ULIDs or compact Nano IDs with custom alphabets, and decode ULID timestamps. | `/tools/developer/id-generator/` | — |
| 15 | **Cron Expression Helper** 🆕 | Explain a cron expression in plain English and preview its next run times. | `/tools/developer/cron-helper/` | — |
| 16 | **Semantic Version Compare** 🆕 | Compare and sort semantic versions and test them against ranges like ^1.2.0. | `/tools/developer/semver-compare/` | — |
| 17 | **URL & Query String Parser** 🆕 | Break a URL into its parts and edit query parameters in a table. | `/tools/developer/url-parser/` | HTML & CSS |
| 18 | **HTTP Header Inspector** 🆕 | Paste request or response headers to read them, explain them and spot missing security headers.<br>_Note: Toolnest only analyses the text you paste. It never sends a request to any server._ | `/tools/developer/http-headers/` | HTML & CSS |
| 19 | **.env Parser** 🆕 | Validate dotenv files, find duplicate keys and convert them to JSON, with secrets masked. | `/tools/developer/env-parser/` | — |
| 20 | **.gitignore Generator** 🆕 | Build a .gitignore from templates for languages, frameworks, editors and operating systems. | `/tools/developer/gitignore-generator/` | — |

### PDF & Files

Convert between PDF, Word, Excel, CSV and text, extract tables from PDFs, merge, split, optimise and watermark PDFs, and check what a file really is.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **ZIP Archive Creator & Extractor** | Create ZIP bundles, inspect archive contents and download individual files privately in your browser.<br>_Note: Up to 200 input files / 25 MB. ZIP inspection is limited to 1,000 entries / 64 MB expanded. Encrypted ZIPs, ZIP64, RAR and 7z are unsupported._ | `/tools/pdf/zip-archive/` | — |
| 2 | **Batch File Renamer** | Preview safe bulk filenames with prefixes, suffixes, literal replacements and numbering; download renamed copies in a ZIP.<br>_Note: Original files are never changed. Extensions are preserved; unsafe names are cleaned and collisions numbered. Up to 200 files / 25 MB total._ | `/tools/pdf/batch-file-renamer/` | Everyday |
| 3 | **Merge PDFs** 🆕 ⭐ | Combine several PDFs into one file in the order you choose.<br>_Note: Password-protected PDFs cannot be processed. Very large files may exceed browser memory._ | `/tools/pdf/pdf-merge/` | — |
| 4 | **Split & Extract PDF Pages** 🆕 | Extract or reorder page ranges into a new PDF, or split a document every N pages.<br>_Note: Password-protected PDFs cannot be processed._ | `/tools/pdf/pdf-split/` | — |
| 5 | **Rotate PDF Pages** 🆕 | Rotate all or selected PDF pages by 90 or 180 degrees. | `/tools/pdf/pdf-rotate/` | — |
| 6 | **Add Page Numbers to PDF** 🆕 | Stamp page numbers like “Page 3 of 10” in any corner of a PDF. | `/tools/pdf/pdf-page-numbers/` | — |
| 7 | **PDF Watermark** 🆕 | Add a diagonal text watermark such as DRAFT or CONFIDENTIAL to every page. | `/tools/pdf/pdf-watermark/` | — |
| 8 | **Images to PDF** 🆕 ⭐ | Turn photos and screenshots into a single PDF, one image per page. | `/tools/pdf/image-to-pdf/` | Image |
| 9 | **PDF Metadata Viewer & Editor** 🆕 | Inspect page sizes and document properties, and edit a PDF's title, author and keywords. | `/tools/pdf/pdf-metadata/` | — |
| 10 | **Text to PDF** 🆕 | Create a clean, paginated PDF from plain text. | `/tools/pdf/text-to-pdf/` | Text |
| 11 | **CSV Viewer & Cleaner** 🆕 | View CSV as a sortable, filterable table, validate it and remove empty or duplicate rows. | `/tools/pdf/csv-viewer/` | JSON |
| 12 | **PDF to Word (DOCX)** 🆕 ⭐ | Turn a text-based PDF into an editable Word document with headings, paragraphs, lists and tables rebuilt.<br>_Note: Exact visual fidelity is not guaranteed: layout is rebuilt from text positions. Scanned PDFs need OCR, which Toolnest does not have._ | `/tools/pdf/pdf-to-docx/` | Text |
| 13 | **Word to PDF** 🆕 ⭐ | Convert a .docx document to PDF with headings, lists, tables, links and images, choosing page size and margins.<br>_Note: Word's exact fonts, headers/footers and page layout are not reproduced; the PDF uses a clean, consistent style._ | `/tools/pdf/docx-to-pdf/` | Text |
| 14 | **Word to Plain Text** 🆕 | Extract the text of a .docx file, keeping list markers and tab-separated tables. | `/tools/pdf/docx-to-text/` | Text |
| 15 | **Text to Word (DOCX)** 🆕 | Create a Word document from pasted text or a .txt file, optionally turning # lines into headings and - lines into lists. | `/tools/pdf/txt-to-docx/` | Text |
| 16 | **Excel to CSV** 🆕 ⭐ | Export one or more Excel sheets as CSV with your choice of delimiter, BOM and formula-injection protection.<br>_Note: Formulas and macros are never run: the values Excel saved are used._ | `/tools/pdf/xlsx-to-csv/` | JSON |
| 17 | **CSV to Excel** 🆕 ⭐ | Turn CSV into a real Excel workbook, with numbers, dates and TRUE/FALSE as typed cells and IDs kept as text. | `/tools/pdf/csv-to-xlsx/` | JSON |
| 18 | **Excel & CSV to PDF** 🆕 | Print spreadsheets to PDF with orientation, margins, fit-to-width or custom scaling, and a repeated header row. | `/tools/pdf/spreadsheet-to-pdf/` | — |
| 19 | **PDF Table Extractor** 🆕 | Find tables in a PDF and download them as CSV or Excel.<br>_Note: Works on PDFs with selectable text. Tables in scanned pages or images need OCR, which Toolnest does not have._ | `/tools/pdf/pdf-table-extractor/` | JSON |
| 20 | **Optimise PDF** 🆕 | Shrink PDFs losslessly by compressing their structure and removing unused data, with an honest before/after size.<br>_Note: Lossless only: images are not re-compressed, so files made mostly of photos may not get much smaller._ | `/tools/pdf/pdf-optimize/` | — |
| 21 | **File Inspector & Validator** 🆕 | Find out what a file really is from its contents, check its size, pages or sheets, and spot misleading extensions. | `/tools/pdf/file-inspector/` | Developer |

### Image & Design

Compress, crop, resize and convert images, make favicons and QR codes, and look up social image sizes.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **QR Code Generator** ⭐ | Create QR codes for links, text, Wi-Fi and contacts; export PNG or SVG. | `/tools/image/qr-generator/` | Developer |
| 2 | **Image Converter** ⭐ | Convert images between PNG, JPEG and WebP with quality control. | `/tools/image/image-converter/` | — |
| 3 | **Image Resizer** | Resize images by pixels or percentage while keeping the aspect ratio. | `/tools/image/image-resizer/` | — |
| 4 | **Image to Base64** | Encode images as Base64 data URIs for CSS or HTML. | `/tools/image/image-to-base64/` | Developer |
| 5 | **Colour Palette Extractor** | Extract the dominant colours from an image. | `/tools/image/palette-extractor/` | — |
| 6 | **SVG Optimizer** 🆕 | Shrink SVG files by removing editor metadata, comments and scripts, with a safe preview. | `/tools/image/svg-optimizer/` | HTML & CSS |
| 7 | **Image Compressor** 🆕 ⭐ | Reduce image file size with a quality slider and side-by-side comparison. | `/tools/image/image-compressor/` | — |
| 8 | **Image Cropper** 🆕 | Crop images freely or to fixed ratios such as 1:1, 16:9 and 4:5. | `/tools/image/image-cropper/` | — |
| 9 | **Favicon Generator** 🆕 | Create favicon.ico, Apple touch and manifest icons from one image. | `/tools/image/favicon-generator/` | HTML & CSS |
| 10 | **SVG to PNG** 🆕 | Render SVG code or files to PNG, JPEG or WebP at any scale. | `/tools/image/svg-to-png/` | — |
| 11 | **Social Media Image Sizes** 🆕 | Reference sizes for LinkedIn, YouTube, X, Facebook and Instagram, with one-click designs in Banner Studio. | `/tools/image/social-image-sizes/` | — |

### Everyday Calculators

Percentages, discounts, loans, dates, units, world clocks, timers and random pickers for daily tasks.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **Percentage Calculator** 🆕 ⭐ | Work out X% of Y, what percent one number is of another, and percentage change. | `/tools/productivity/percentage-calculator/` | — |
| 2 | **Discount Calculator** 🆕 | Find the sale price and savings, including stacked discounts and sales tax. | `/tools/productivity/discount-calculator/` | — |
| 3 | **Tip & Split Bill Calculator** 🆕 | Calculate the tip and split a bill evenly between people. | `/tools/productivity/tip-calculator/` | — |
| 4 | **Loan Calculator** 🆕 | Monthly payment, total interest and amortisation schedule for a fixed-rate loan. | `/tools/productivity/loan-calculator/` | — |
| 5 | **Date Calculator** 🆕 | Days between dates, business days, adding or subtracting time, and exact age. | `/tools/productivity/date-calculator/` | — |
| 6 | **Unit Converter** 🆕 ⭐ | Convert length, weight, temperature, volume, area, speed, time and data units. | `/tools/productivity/unit-converter/` | — |
| 7 | **File Size Converter** 🆕 | Convert between bytes, KB, MB, GB and their binary KiB, MiB and GiB equivalents. | `/tools/productivity/data-size-converter/` | Developer |
| 8 | **World Clock & Time Zone Planner** 🆕 | See the time across cities and plan meetings with working-hours hints. | `/tools/productivity/world-clock/` | Developer |
| 9 | **Pomodoro Timer** 🆕 | Focus sessions and breaks with configurable durations and an audible alert. | `/tools/productivity/pomodoro-timer/` | — |
| 10 | **Stopwatch & Countdown** 🆕 | A precise stopwatch with laps and a countdown timer with an alert. | `/tools/productivity/stopwatch-timer/` | — |
| 11 | **Random Number & Picker** 🆕 | Generate random numbers without repeats or pick winners from a list fairly. | `/tools/productivity/random-picker/` | — |

## Resume templates

All templates render the same resume data through one renderer and paginator, so switching never loses content. ATS = a simple single-column structure that applicant tracking systems read reliably. Pick one at `/resume/templates/` or open one directly with `/resume/?template=<id>`.

| # | Template | Description | Layout | Categories | ATS | Fonts | Good for |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Classic Professional** (`classic`) | Centred serif header and ruled sections. Timeless and conservative. | Single column | Professional, ATS-friendly, Corporate & finance | ✅ | source-serif / source-serif | lawyer, accountant, administrator, civil service |
| 2 | **Modern Minimal** (`modern`) | Generous whitespace, crisp sans-serif type and a single accent colour. | Single column | Modern, Minimal, ATS-friendly | ✅ | inter / inter | product manager, analyst, operations, generalist |
| 3 | **Executive** (`executive`) | Authoritative display serif headings with a strong rule for senior roles. | Single column | Executive, Professional, ATS-friendly | ✅ | playfair / inter | director, vice president, head of, chief |
| 4 | **Compact** (`compact`) | Dense side-label layout that fits more experience on each page. | Single column | Compact, ATS-friendly, Professional | ✅ | plex-sans / plex-sans | consultant, engineer, senior individual contributor |
| 5 | **Creative** (`creative`) | Bold colour sidebar with your name, contacts and skills. | Two columns, left sidebar with name | Creative & design, Two-column | — | manrope / manrope | designer, illustrator, content creator, marketing |
| 6 | **Technical** (`technical`) | Monospace accents and skill chips designed for engineers. | Single column | Tech & engineering, ATS-friendly | ✅ | jetbrains / plex-sans | software engineer, devops, sre, data engineer |
| 7 | **Elegant Editorial** (`editorial`) | Magazine-inspired italic serif display and centred small-caps headings. | Single column | Elegant, Creative & design, ATS-friendly | ✅ | playfair / lora | writer, editor, communications, publishing |
| 8 | **Contemporary Two-Column** (`contemporary`) | Main column for experience with a tinted sidebar for skills and details. | Two columns, right sidebar | Modern, Two-column, Professional | — | manrope / inter | product manager, marketing manager, consultant |
| 9 | **Aurora** (`aurora`) | A full-width colour banner for your name with soft pill headings. | Single column | Modern, Creative & design | — | manrope / inter | marketing, customer success, community, product |
| 10 | **Nordic** (`nordic`) | Light, airy type with hairline rules and nothing that isn't needed. | Single column | Minimal, Modern, ATS-friendly | ✅ | geist / geist | designer, researcher, architect, product |
| 11 | **Zen** (`zen`) | Centred, quiet and monochrome. Your experience does the talking. | Single column | Minimal, ATS-friendly | ✅ | inter / inter | any role, career changer, generalist |
| 12 | **Horizon** (`horizon`) | Underlined header with a slim, ruled sidebar for skills and languages. | Two columns, right sidebar | Modern, Two-column | — | manrope / manrope | analyst, project manager, account manager |
| 13 | **Metro** (`metro`) | A dark title band and bold geometric type with confident accents. | Single column | Modern, Creative & design | — | space-grotesk / inter | startup, growth, sales, product |
| 14 | **Meridian** (`meridian`) | Accent bar beside your name and clean rules between sections. | Single column | Professional, Modern, ATS-friendly | ✅ | plex-sans / plex-sans | operations, hr, project manager, analyst |
| 15 | **Keystone** (`keystone`) | A deep navy title band with serif headings for leadership roles. | Single column | Executive, Corporate & finance | — | playfair / inter | general manager, director, operations lead |
| 16 | **Summit** (`summit`) | A framed page, centred capital name and refined serif detailing. | Single column | Executive, Elegant | ✅ | playfair / lora | c-suite, partner, board member |
| 17 | **Slate Corporate** (`slate`) | A thin accent band, split header and underlined headings. Safe for any office. | Single column | Corporate & finance, Professional, ATS-friendly | ✅ | inter / inter | banking, insurance, procurement, administration |
| 18 | **Ledger** (`ledger`) | Conservative serif body with crisp sans headings, built for finance. | Single column | Corporate & finance, Professional, ATS-friendly | ✅ | plex-sans / source-serif | financial analyst, accountant, auditor, investment |
| 19 | **Boardroom** (`boardroom`) | A tinted header panel with bar headings for management profiles. | Single column | Executive, Corporate & finance, Professional | ✅ | inter / source-serif | manager, program manager, consulting manager |
| 20 | **Consultant** (`consultant`) | Overlined section headings and square bullets for crisp, structured stories. | Single column | Corporate & finance, Professional, ATS-friendly | ✅ | plex-sans / inter | management consultant, strategy, business analyst |
| 21 | **Kernel** (`kernel`) | A tidy engineering layout with inline roles, rules and skill chips. | Single column | Tech & engineering, ATS-friendly | ✅ | plex-sans / plex-sans | backend engineer, full-stack developer, platform engineer |
| 22 | **Terminal** (`terminal`) | A dark sidebar with monospace details for developers who ship. | Two columns, left sidebar with name | Tech & engineering, Two-column, Creative & design | — | jetbrains / plex-sans | software engineer, security engineer, open-source maintainer |
| 23 | **Quant** (`quant`) | Bracketed headings and chevron bullets for data scientists and analysts. | Single column | Tech & engineering, ATS-friendly | ✅ | jetbrains / inter | data scientist, machine learning engineer, quantitative analyst |
| 24 | **Vector** (`vector`) | Dot headings and a tinted sidebar, designed for product managers. | Two columns, right sidebar | Two-column, Modern, Tech & engineering | — | manrope / inter | product manager, product owner, technical program manager |
| 25 | **Atelier** (`atelier`) | A charcoal sidebar with your photo, plus bold geometric headings. | Two columns, left sidebar with name, photo | Creative & design, Two-column, With photo | — | space-grotesk / inter | ux designer, art director, brand designer |
| 26 | **Canvas** (`canvas`) | A vivid colour sidebar on the right with a rounded photo and display serif name. | Two columns, right sidebar with name, photo | Creative & design, Two-column, With photo | — | dm-serif / manrope | graphic designer, photographer, social media manager |
| 27 | **Folio** (`folio`) | A side colour strip and an oversized light serif name, like a portfolio cover. | Single column | Creative & design, Elegant | — | instrument / inter | designer, architect, creative director |
| 28 | **Pulse** (`pulse`) | Energetic banner, pill headings and arrow bullets for marketers. | Single column | Creative & design, Modern | — | bebas / inter | marketing manager, brand manager, growth marketer |
| 29 | **Sienna** (`sienna`) | Warm terracotta sidebar holding your name and details, with serif headings. | Two columns, left sidebar with name | Creative & design, Two-column, Elegant | — | dm-serif / manrope | hospitality, interior designer, events, retail |
| 30 | **Monarch** (`monarch`) | Italic display name, centred rules and a hairline frame. | Single column | Elegant, Executive | ✅ | playfair / lora | luxury retail, fashion, public relations |
| 31 | **Linen** (`linen`) | Soft serif text, italic name and understated underlines. | Single column | Elegant, Minimal, ATS-friendly | ✅ | lora / lora | teacher, counsellor, non-profit, writer |
| 32 | **Ivy** (`ivy`) | Traditional academic CV with centred heading rules and serif type. | Single column | Academic & research, ATS-friendly, Professional | ✅ | source-serif / source-serif | professor, lecturer, postdoctoral researcher |
| 33 | **Scholar** (`scholar`) | Overlined headings and a quiet underlined header for publication-heavy CVs. | Single column | Academic & research, ATS-friendly | ✅ | lora / lora | phd candidate, research scientist, academic |
| 34 | **Researcher** (`researcher`) | Sentence-case serif headings and generous spacing for research CVs. | Single column | Academic & research, ATS-friendly | ✅ | source-serif / inter | clinical researcher, scientist, policy researcher |
| 35 | **Graduate** (`graduate`) | Filled heading bands make a short first resume look complete. | Single column | Graduate & entry-level, Modern | — | inter / inter | graduate, intern, career starter |
| 36 | **Campus** (`campus`) | Friendly two-column layout with a ruled sidebar for skills and activities. | Two columns, left sidebar | Graduate & entry-level, Two-column | — | manrope / manrope | student, graduate, trainee |
| 37 | **Intern** (`intern`) | Compact, clean and confident: fits projects and coursework on one page. | Single column | Graduate & entry-level, Compact, ATS-friendly | ✅ | geist / geist | intern, apprentice, junior developer |
| 38 | **Dense** (`dense`) | Side labels and tight spacing to fit a long career on fewer pages. | Single column | Compact, ATS-friendly, Professional | ✅ | inter / inter | senior engineer, consultant, contractor |
| 39 | **Brief** (`brief`) | A one-page workhorse: inline roles, small type and clear rules. | Single column | Compact, ATS-friendly, Minimal | ✅ | inter / inter | any role, sales, operations |
| 40 | **Continental** (`continental`) | A European-style CV with a photo, side labels and full contact details. | Single column, photo | International CV, With photo, Professional | — | source-serif / inter | engineer, nurse, teacher, any role in Europe |
| 41 | **Globe** (`globe`) | International CV with a tinted sidebar, photo and languages up front. | Two columns, left sidebar with name, photo | International CV, Two-column, With photo | — | manrope / inter | hospitality, logistics, translator, international roles |
| 42 | **Harbor** (`harbor`) | A tinted left sidebar, dot headings and calm blue tones. | Two columns, left sidebar | Two-column, Professional, Modern | — | manrope / inter | healthcare, operations, customer success |
| 43 | **Cornerstone** (`corner`) | A geometric corner accent and strong bar headings for confident profiles. | Single column | Modern, Creative & design | — | space-grotesk / inter | sales lead, entrepreneur, business development |

### Template categories

| Category | Templates |
| --- | --- |
| Professional | Classic Professional, Executive, Compact, Contemporary Two-Column, Meridian, Slate Corporate, Ledger, Boardroom, Consultant, Ivy, Dense, Continental, Harbor |
| Modern | Modern Minimal, Contemporary Two-Column, Aurora, Nordic, Horizon, Metro, Meridian, Vector, Pulse, Graduate, Harbor, Cornerstone |
| Executive | Executive, Keystone, Summit, Boardroom, Monarch |
| Minimal | Modern Minimal, Nordic, Zen, Linen, Brief |
| ATS-friendly | Classic Professional, Modern Minimal, Executive, Compact, Technical, Elegant Editorial, Nordic, Zen, Meridian, Slate Corporate, Ledger, Consultant, Kernel, Quant, Linen, Ivy, Scholar, Researcher, Intern, Dense, Brief |
| Tech & engineering | Technical, Kernel, Terminal, Quant, Vector |
| Creative & design | Creative, Elegant Editorial, Aurora, Metro, Terminal, Atelier, Canvas, Folio, Pulse, Sienna, Cornerstone |
| Elegant | Elegant Editorial, Summit, Folio, Sienna, Monarch, Linen |
| Academic & research | Ivy, Scholar, Researcher |
| Graduate & entry-level | Graduate, Campus, Intern |
| Corporate & finance | Classic Professional, Keystone, Slate Corporate, Ledger, Boardroom, Consultant |
| Two-column | Creative, Contemporary Two-Column, Horizon, Terminal, Vector, Atelier, Canvas, Sienna, Campus, Globe, Harbor |
| Compact | Compact, Intern, Dense, Brief |
| International CV | Continental, Globe |
| With photo | Atelier, Canvas, Continental, Globe |

## Banner templates

Every template is made of editable elements (text, shapes, lines) and adapts to any size. "Designed for" is the size it is previewed at by default. Create one at `/banners/?new=1`.

| # | Template | Description | Category | Designed for |
| --- | --- | --- | --- | --- |
| 1 | **Professional** (`professional`) | Deep navy gradient with clear hierarchy and skill chips. | Personal branding | LinkedIn profile banner (1584×396) |
| 2 | **Minimal Light** (`minimal`) | Warm paper background, serif name and a single accent bar. | Minimal & abstract | LinkedIn profile banner (1584×396) |
| 3 | **Bold Gradient** (`gradient`) | Vibrant gradient with oversized, centred type. | Creators | YouTube channel banner (2560×1440) |
| 4 | **Developer** (`developer`) | Dark terminal aesthetic with monospace type and tags. | Personal branding | X / Twitter header (1500×500) |
| 5 | **Event / Promo** (`promo`) | Headline, supporting line and a call-to-action button. | Events | Link preview (Open Graph) (1200×630) |
| 6 | **Personal Spotlight** (`spotlight`) | Light, editorial LinkedIn banner with a bold accent column. | Personal branding | LinkedIn profile banner (1584×396) |
| 7 | **Company Cover** (`company-cover`) | Brand gradient with wordmark and tagline for company pages. | Business | LinkedIn company cover (1128×191) |
| 8 | **Channel Art** (`channel-art`) | Big condensed channel name and upload schedule on a vivid gradient. | Creators | YouTube channel banner (2560×1440) |
| 9 | **Thumbnail Punch** (`thumbnail-punch`) | High-contrast yellow and black thumbnail with a NEW badge. | Creators | YouTube thumbnail (1280×720) |
| 10 | **Dot Matrix** (`dot-matrix`) | Dark header with a grid of dots and a quiet monospace signature. | Personal branding | X / Twitter header (1500×500) |
| 11 | **Split Cover** (`split-cover`) | A colour block beside clean type, made for Facebook and website covers. | Business | Facebook cover (1640×624) |
| 12 | **Quote Card** (`quote-card`) | A big quotation for Instagram, with author and handle. | Creators | Instagram post (square) (1080×1080) |
| 13 | **Story Announcement** (`story-announce`) | Vertical announcement with stacked type and a tap-ready button. | Marketing | Instagram story (1080×1920) |
| 14 | **Portfolio Hero** (`portfolio-hero`) | Website hero with availability pill and a call-to-action. | Personal branding | Website hero banner (1920×640) |
| 15 | **Code Window** (`code-window`) | Developer banner with an editor window that shows off your stack. | Personal branding | LinkedIn profile banner (1584×396) |
| 16 | **Blueprint** (`blueprint`) | Engineering grid lines and monospace type for software engineers. | Personal branding | X / Twitter header (1500×500) |
| 17 | **Freelance Services** (`services`) | List your services with check marks and a booking prompt. | Business | LinkedIn profile banner (1584×396) |
| 18 | **Product Launch** (`product-launch`) | “Introducing” headline, glowing orb and a Now Available pill. | Marketing | Link preview (Open Graph) (1200×630) |
| 19 | **SaaS Release** (`changelog`) | Version announcement with a short changelog for SaaS updates. | Marketing | Link preview (Open Graph) (1200×630) |
| 20 | **Sale Burst** (`sale-burst`) | Discount promo with a bold circular badge for business offers. | Marketing | Instagram post (square) (1080×1080) |
| 21 | **Lesson Card** (`lesson`) | Numbered tips for educational posts and carousels. | Creators | Instagram post (portrait) (1080×1350) |
| 22 | **Webinar** (`webinar`) | Date block, speaker line and a register button for online events. | Events | Link preview (Open Graph) (1200×630) |
| 23 | **Conference** (`conference`) | Oversized dates and venue for meetups, conferences and festivals. | Events | Website hero banner (1920×640) |
| 24 | **Campaign Stripes** (`campaign-stripes`) | Layered colour bands for bold marketing campaigns. | Marketing | Facebook cover (1640×624) |
| 25 | **Agency Wordmark** (`agency-mark`) | Monochrome wordmark with a corner accent for studios and agencies. | Business | LinkedIn company cover (1128×191) |
| 26 | **We're Hiring** (`hiring`) | Startup hiring announcement with open roles as tags. | Business | LinkedIn profile banner (1584×396) |
| 27 | **Pure Type** (`type-only`) | One oversized word and a small caption. Nothing else. | Minimal & abstract | Link preview (Open Graph) (1200×630) |
| 28 | **Abstract Orbs** (`abstract-orbs`) | Overlapping translucent circles with a modest title. | Minimal & abstract | LinkedIn profile banner (1584×396) |
| 29 | **Professional Service** (`trust-service`) | Calm, trustworthy ad for consultants, clinics and accountants. | Business | Facebook cover (1640×624) |

## Banner sizes

| Preset | Platform | Size (px) | Notes |
| --- | --- | --- | --- |
| LinkedIn profile banner | LinkedIn | 1584 × 396 | Your profile photo overlaps the lower-left area; mobile crops the sides. |
| LinkedIn company cover | LinkedIn | 1128 × 191 | — |
| YouTube channel banner | YouTube | 2560 × 1440 | Only the central 1546 × 423 area is visible on every device. |
| YouTube thumbnail | YouTube | 1280 × 720 | Video length badge |
| X / Twitter header | X | 1500 × 500 | Profile photo |
| Facebook cover | Facebook | 1640 × 624 | Mobile visible area |
| Instagram post (square) | Instagram | 1080 × 1080 | — |
| Instagram post (portrait) | Instagram | 1080 × 1350 | — |
| Instagram story | Instagram | 1080 × 1920 | Profile & controls; Reply bar |
| Website hero banner | Web | 1920 × 640 | — |
| Link preview (Open Graph) | Web | 1200 × 630 | — |

## Notepad & Code editor

Open at `/notes/`. Every note can switch between two editors.

| Feature | Markdown note | Code file (Notepad++ style) |
| --- | --- | --- |
| Formatting | Bold, italic, headings, lists, checklists, quotes, links | — |
| Preview | Edit / split / preview | — |
| Line numbers, folding, bracket matching | — | ✅ |
| Syntax highlighting | — | Plain text, Markdown, JavaScript, TypeScript, JSON, HTML, CSS, XML, SQL |
| Find & replace (regex, case, whole word) | — | Ctrl+F / Ctrl+H |
| Go to line | — | Ctrl+G |
| Multi-cursor / column selection | — | Ctrl+click / Alt+drag |
| Line commands | — | Duplicate Ctrl+D, delete Ctrl+L, move Ctrl+Shift+↑↓, comment Ctrl+Q |
| Line operations | — | Sort (A→Z, Z→A, natural, length), reverse, remove duplicates/empty lines, trim, tabs↔spaces, UPPER/lower/Title/iNVERT case, join, number lines |
| View options | — | Word wrap, show whitespace, tab size 2/4/8, zoom 70–200% |
| Files | Download .md / .txt | Open local files, Save as with the right extension, LF / CRLF / CR line endings |
| Status bar | Words, characters, reading time | Ln, Col, selection, lines, length, EOL, UTF-8 |
| Tabs, tags, pin, favourite, trash, backup | ✅ | ✅ |

## Smart Data Import & Insights

Open at `/data-import/`. Files are processed on the device; nothing is uploaded.

| Step | What you can do |
| --- | --- |
| 1. Upload | CSV, TSV, XLSX or XLS up to 25 MB / 100,000 rows / 500 columns. Choose the worksheet, header row and CSV separator; see the original rows unchanged. |
| 2. Profile | Rows, columns, empty rows, duplicate rows, missing cells, quality score; per column: detected type, filled %, distinct values, examples, numeric/date ranges and warnings. |
| 3. Map columns | Include/exclude, rename, change type, date order, required, analyse and role; select all/none/recommended; reset. |
| 4. Review & clean | Trim spaces, remove empty rows, duplicates by identical rows or key columns, handle invalid and missing values, fix cells with undo; before/after counts; problems report. |
| 5. Analyse | Group by any column; count, sum, average, min or max; date buckets; histograms; filter; bar, column, line and donut charts with table views. |
| 6. Import | Confirmation summary and explicit consent; saved to My Documents. Export CSV, Excel, JSON and a summary at any time. |

## Sheets

Open at `/sheets/`. A spreadsheet editor that runs entirely in the browser. It is not a full Microsoft Excel replacement; the supported features are listed here.

**48 supported functions:** `ABS`, `AND`, `AVERAGE`, `AVERAGEIF`, `CONCAT`, `CONCATENATE`, `COUNT`, `COUNTA`, `COUNTBLANK`, `COUNTIF`, `DATE`, `DAY`, `FALSE`, `IF`, `IFERROR`, `INT`, `ISBLANK`, `ISERROR`, `ISNUMBER`, `ISTEXT`, `LEFT`, `LEN`, `LOWER`, `MAX`, `MEDIAN`, `MID`, `MIN`, `MOD`, `MONTH`, `NOT`, `NOW`, `OR`, `POWER`, `PRODUCT`, `PROPER`, `RIGHT`, `ROUND`, `ROUNDDOWN`, `ROUNDUP`, `SQRT`, `SUM`, `SUMIF`, `TODAY`, `TRIM`, `TRUE`, `UPPER`, `VALUE`, `YEAR`.

Operators: `+ - * / ^ & = <> < > <= >=`, unary minus, `%`, parentheses; cell references (`A1`, `$A$1`, `A$1`), ranges (`A1:B9`), whole columns (`A:A`) and other sheets (`Sheet2!A1`, `'Q1 Sales'!A1`). Errors: `#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?`, `#NUM!`, `#N/A`, and `#CIRC!` for circular references.

| Area | What you can do |
| --- | --- |
| Workbooks | Create, rename, duplicate, delete; autosave; listed in My Documents and included in backups. |
| Sheets | Add, rename (formulas follow), duplicate, reorder, delete with confirmation (formulas that used it show #REF!). |
| Editing | Type or use the formula bar; F2; Enter/Tab/arrows; Ctrl+arrows; range selection; copy/cut/paste (tab-separated text from other apps too); fill down/right; undo/redo; right-click menus. |
| Rows & columns | Insert/delete (formulas adjust), resize, fit width, hide/unhide columns, freeze top rows/left columns, add rows. |
| Formatting | Bold, italic, underline, strikethrough, text and fill colour, alignment, wrap, borders; General, Number, Currency, Percent, Date, Date & time and Text formats with decimals. |
| Data | Sort A→Z/Z→A (blanks last, header row kept), filters by values, blank/non-blank or type, find & replace, go to cell. |
| Charts | Column, bar, line and donut charts from a range, updated live, with a table view. |
| Import | CSV/TSV, XLSX, XLS (or a Smart Data Import dataset) as a new workbook or as new sheets. |
| Export | XLSX (values, formulas with results, number formats, widths, hidden columns, filters), CSV (formula-injection protected), PDF, and an Toolnest file that keeps all formatting. |
| Limits | 100,000 rows × 500 columns per sheet, 50 sheets, 500,000 filled cells per workbook, 32,767 characters per cell. |

## Writer

Open at `/writer/`. A Word-style editor that runs in the browser. It is not Microsoft Word and doesn't promise pixel-perfect compatibility.

| Area | What you can do |
| --- | --- |
| Documents | Create, rename, duplicate, delete; autosave; restore unsaved work after a failed save; listed in My Documents and included in backups. |
| Text | Bold, italic, underline, strikethrough, font size, text colour, highlight, alignment, indentation, line spacing; Normal, Heading 1–6, Quote and Code styles. |
| Structure | Bulleted and numbered lists with nesting, tables (rows, columns, header row, merge/split, cell colour, resizing), images (insert, paste, drop, resize, alt text), links (web, email, phone only), page breaks, horizontal lines. |
| Tools | Undo/redo, find & replace, word and character counts, keyboard shortcuts help (Ctrl+/). |
| Page setup | A4 or Letter, portrait or landscape, margins, header and footer text, page numbers, no header/footer on the first page. The editor shows page width and manual breaks; exports decide the other page boundaries. |
| Import | .docx (with an import report of what can't be kept, such as tracked changes, comments, fields, text boxes, columns, equations and macros), .txt and .md. |
| Export | Editable .docx (styles, lists, tables, images, page setup, header/footer with page-number fields), PDF, plain text, and an Toolnest file. |
