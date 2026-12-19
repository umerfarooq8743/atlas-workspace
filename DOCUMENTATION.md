# Toolnest Documentation

The complete project guide: setup, features, architecture, local storage, privacy, testing, deployment and the source-generated product catalog. Audit findings and actual verification evidence are in [AUDIT-REPORT.md](AUDIT-REPORT.md). These are the only two project Markdown documents.

Current baseline: Next.js 16.4.6, React 19.3, TypeScript 5, Tailwind 4, Node 24 and browser IndexedDB version 6. The workspace has 113 tools, 43 resume templates, 20 invoice templates, 523 design studio templates (cards and invitations, certificates, menus, social posts and posters), 29 banner templates, 26 canvas sizes, 10 Intelligence command intents and 7 automation recipes.

## Guide contents

- [Quick start](#quick-start)
- [Deployment](#deployment)
- [SEO and branding](#seo-and-branding)
- [Features](#features)
  - [Invoice Studio](#invoice-studio-invoices)
  - [Design studios: cards, certificates, menus and marketing](#design-studios-cards-certificates-menus-and-marketing)
  - [Designer multi-select and bulk editing](#designer-multi-select-and-bulk-editing)
  - [Case Converter workspace](#case-converter-workspace)
  - [Text Compare & Diff](#text-compare--diff)
- [Architecture](#architecture)
- [Testing](#testing)
- [Privacy and storage limitations](#privacy-and-storage-limitations)
- [Browser support](#browser-support)
- [Intelligence guide](#intelligence-guide)
- [Smart Pattern Discovery](#smart-pattern-discovery)
- [Development instructions](#development-instructions)
- [Full catalog](#full-catalog)

**One workspace. Dozens of powerful tools. Endless possibilities.** A private, local-first productivity platform built with Next.js. It combines:

- **Resume Builder**: structured editing, live paginated preview, **43 original templates** (searchable gallery with categories and favourites, optional photo) and PDF export with selectable text.
- **113 browser-based tools** in seven categories: Text & Writing, JSON & Data, HTML & CSS, Developer, **PDF & Files**, Image & Design and **Everyday Calculators**.
- **Notepad & Code**: Markdown notes, plus a **Notepad++-style code editor** (line numbers, syntax highlighting, find & replace, go to line, multi-cursor, line operations, tabs, LF/CRLF).
- **Banner Studio**: a canvas editor with **29 editable templates** for LinkedIn, YouTube, X, Facebook, Instagram and the web, including banners generated from your resume. The designer supports multi-select, alignment, distribution and bulk property editing.
- **Invoice Studio**: invoices, quotations, receipts and proforma invoices with **20 templates**, your company logo and brand colour, signature, payment QR, tax and discounts, status tracking and print-ready PDF.
- **Card & Invitation Studio**: **359 templates** for business cards, Nikkah, Shaadi, Mehndi and Walima invitations, Eid and Ramadan, birthdays and celebrations, with an optional couple or event photo.
- **Certificate Studio**: **48 templates** for course completion, achievement, training and awards. Each organisation adds its own logo. Bulk mode turns a list of names into one PDF with sequential IDs and verification QR codes.
- **Menu Studio**: **36 restaurant menu templates** (desi, BBQ, café, Chinese, pizza, desserts) for A4, slim DL and 1080p TV menu boards.
- **Marketing Studio**: **40 social posts and 40 posters/flyers** for sales, openings, hiring, events and launches, each pre-filled with sample content you can edit.
- **Writer**: a Word-style document editor with tables, images, page setup, headers/footers and DOCX/PDF/TXT export.
- **Sheets**: a local spreadsheet workspace with formulas, formatting, sorting, filters, charts and CSV/XLSX/PDF import and export.
- **Smart Data Import & Insights**: import CSV and Excel files, profile data quality, choose/rename/retype columns, clean values, get an automatic insights dashboard (Toolnest picks which columns to chart and how, with written findings) and save a tidy dataset.
- **Dashboard** (`/dashboard/`): the workspace home. Quick-start actions, your recent documents, recently used tools, real browser storage usage and the tool categories. It shows only data saved in this browser; a new workspace gets an onboarding state.
- **My Documents**: one library for everything, with full backup and validated import.
- **Toolnest Intelligence**: scan saved work with explainable local rules, review resumes/documents/datasets/workbooks, run predefined commands in Ask Toolnest, and preview safe copy workflows in Automation Studio. No LLM, inference API or uploads. [Feature guide and limits](DOCUMENTATION.md#intelligence-guide).

📚 **Full catalog:** every tool, resume template, banner template, banner size, invoice template and design studio template, with what it does and where to find it, is listed in [full product catalog](DOCUMENTATION.md#full-catalog). It is generated from the source registries with `npm run docs:catalog`, so it is always complete.

There is **no server database, no backend and no account**. Every document is processed and stored in the user's browser.

---

## Quick start

Requirements: Node.js 20.9+ (developed on Node 24) and npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build, exported as static files to `out/` |
| `npm run preview` | Serves `out/` at http://localhost:4173 (same behaviour as static hosting) |
| `npm run lint` | ESLint (Next.js + React Hooks rules) |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Unit and integration tests (Vitest + Testing Library) |
| `npm run test:e2e` | End-to-end tests (Playwright) against the built `out/` folder; run `npm run build` first |
| `npm run test:all` | Everything above in order |
| `npm run docs:catalog` | Updates the generated catalog section of this documentation from the registries |
| `npm run test:mutation` | Stryker mutation testing (see Testing) |
| `npm run test:mutation:studios` | Stryker mutation testing for the Invoice and design studio domain logic |
| `npm run test:mutation:text` | Stryker mutation testing for the Case Converter workspace, case conversion and the Text Compare engine |

`npm run dev` and `npm run build` first copy the pdf.js worker and the Liberation Sans fonts from `node_modules` into `public/vendor/` (`scripts/copy-vendor-assets.mjs`); that folder is git-ignored.

The first E2E run needs a browser: `npx playwright install chromium`.

## Deployment

`npm run build` writes a fully static site to `out/` (`output: "export"` in `next.config.ts`). Deploy it to any static host: Netlify, Vercel (static), Cloudflare Pages, GitHub Pages, S3 + CloudFront, or nginx.

- URLs use trailing slashes (`/tools/json/json-formatter/` → `tools/json/json-formatter/index.html`), so no rewrite rules are needed.
- Serve `404.html` for unknown paths.
- Set `NEXT_PUBLIC_SITE_URL` at build time so canonical URLs, `sitemap.xml` and `robots.txt` point at your domain.

The static export is also an architectural guarantee: it cannot contain API routes, server actions or server-side storage.

## SEO and branding

Everything search engines and social apps need is generated at build time:

| What | Where it comes from | Used by |
| --- | --- | --- |
| Favicon (`favicon.ico` 16/32/48 px, `icon.svg`) | `src/app/` | Browser tabs, Google search results |
| Apple touch icon (180 px) | `src/app/apple-icon.png` | iOS home screen |
| App icons and manifest | `public/icons/`, `src/app/manifest.ts` | Android/desktop "Install app", browser UI colour |
| Share image (1200×630) | `public/og-image.png` | Link previews on WhatsApp, LinkedIn, X, Facebook, Slack |
| Site logo for Google | `public/logo.png` + Organization JSON-LD | Logo next to the site in search results |
| Structured data (JSON-LD) | `src/lib/seo.tsx` | Organization, WebSite, WebApplication, FAQPage (home); WebApplication + breadcrumbs (tools); ItemList (categories) |
| Canonical URLs, titles, descriptions | `pageMetadata()` in each page | Every public page |
| `noindex` | `privatePageMetadata()` | Editors, print view, My Documents, Settings |
| `sitemap.xml`, `robots.txt` | `src/app/sitemap.ts`, `src/app/robots.ts` | Crawlers |

All images are generated from one source, `scripts/brand/logo.svg`. After changing the logo, run `npm run brand`.

**Environment variables** (set them in Vercel → Project → Settings → Environment Variables):

| Variable | Needed? | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Recommended for a custom domain | Absolute URLs for canonicals, share images, sitemap and JSON-LD. On Vercel, the production domain is detected automatically when this isn't set. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Optional | Code from Google Search Console ("HTML tag" method) |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Optional | Code from Bing Webmaster Tools |

After the first deploy: add the site in [Google Search Console](https://search.google.com/search-console), submit `https://your-domain/sitemap.xml`, and check the share preview with a tool such as [opengraph.xyz](https://www.opengraph.xyz/). Google usually takes days to weeks to show a new site's logo and favicon in results.

## Features

### Resume Builder (`/resume/`)
- Three-pane editor: section navigation, forms and a live preview. On small screens it switches between Edit and Preview tabs.
- Sections: contact details, summary, experience, education, skills, projects, certifications, languages, awards, volunteering, publications, courses, references and any number of custom sections. Each can be added, renamed, reordered, hidden or deleted, and so can every entry inside it.
- Autosave with a visible status, undo/redo (Ctrl+Z / Ctrl+Shift+Z), duplicate, rename and delete with confirmation.
- **43 templates** across 15 categories (professional, modern, executive, minimal, ATS-friendly, tech, creative, elegant, academic, graduate, corporate, two-column, compact, international CV, with photo). Each is defined in `src/features/resume/templates/registry.ts` by its layout, structural features and a set of visual "look" traits (header, name, headings, bullets, decoration, sidebar, contacts, photo) styled in `templates.css`, so one renderer and paginator serves every design. Switching templates never changes your content. The gallery (`/resume/templates/`) has search, category filters, sorting and favourites; previews render lazily as you scroll.
- Optional profile photo (resized and cropped locally, stored in the resume document) for templates with a photo treatment; others show initials or nothing.
- Design settings: accent colour, font pairing, text size, line spacing, margins, A4 or US Letter, and date format.
- **Review & tips**: local, rule-based checks (completeness, contact details, date order, consistency, bullet style, repeated words) plus achievement and ATS guidance. It is explicitly *not* AI and makes no guarantees.
- Import and export of resume JSON (versioned, validated).

**PDF export.** The preview and the PDF use the same paginator: content is split into measured blocks (headings stay with their first entry, entry headers stay with their first bullet) and placed on fixed-size pages. Export opens a print view and uses the browser's own print-to-PDF engine, which produces selectable text, embedded fonts, correct Unicode and clickable links. The E2E suite generates real PDFs and checks the page count, A4 size, text including Polish and Japanese characters, the final bullet on the last page, and link annotations. Chrome, Edge and Safari give the most faithful output.

### Tools (`/tools/`)
Every tool is listed once in `src/config/tool-registry.ts` (metadata, category, keywords). Simple input → output tools are defined in `src/features/tools/registry/transform-definitions.ts`; richer ones are lazy-loaded components in `src/features/tools/components/custom/`.

- **Text**: 18 case styles in an editable workspace (see below), word counter, a text compare workspace (see below), find & replace (regex), trim, dedupe, sort, empty lines, reverse, line numbers, prefix/suffix, line endings, tabs/spaces, unique words, slugs, HTML entities, URL encoding, Unicode inspector, lorem ipsum.
- **JSON**: formatter, minifier, validator (line and column errors), viewer, tree explorer, JSON↔CSV, JSON↔YAML, JSONPath (safe, no `eval`), structural diff, JSON Schema (Ajv), escape/unescape, array↔object.
- **HTML & CSS**: HTML/CSS formatters (Prettier), minifiers, sandboxed HTML preview, DOMPurify sanitizer preview, colour converter with WCAG contrast, gradient, box-shadow and flex/grid playgrounds, unit converter, HTML/CSS snippet playground.
- **Developer**: JS/TS formatter, URL, Base64 (UTF-8 safe, files), JWT decoder (decode only, never verifies), UUID v4/v7, hashes (SHA-1/256/384/512, HMAC, legacy MD5), Unix timestamps, time zones, regex tester (Web Worker with a timeout against catastrophic backtracking), Markdown preview, XML, SQL formatter, QR codes.
- **Image & Design**: converter (PNG/JPEG/WebP), compressor, cropper (fixed ratios), resizer, favicon set generator (ICO + PNG), SVG optimiser, SVG → PNG, image→Base64, palette extractor, QR codes, social media size guide that opens Banner Studio at the right size.
- **PDF & Files** (pdf-lib, all local): merge, split/extract/reorder pages, rotate, page numbers, watermark, images → PDF, text → PDF, metadata viewer/editor, CSV viewer & cleaner, plus the **document conversion toolkit** below (PDF ↔ Word, Word → text, text → Word, Excel ↔ CSV, Excel/CSV → PDF, PDF tables → CSV/Excel, lossless PDF optimisation and a file inspector). Password-protected PDFs are rejected with a clear message; there is no OCR.
- **Everyday Calculators**: percentage, discount (stacked + tax), tip & split, loan with amortisation, dates (difference, business days, add/subtract, age), unit and file-size converters, world clock & meeting planner, Pomodoro, stopwatch & countdown, random numbers & picker.
- **Added developer tools**: JSON → TypeScript, password & passphrase generator (unbiased CSPRNG), ULID/Nano ID, cron explainer with next runs, SemVer compare & ranges, URL & query-string editor, HTTP header inspector, `.env` parser, `.gitignore` generator; text tools for HTML ↔ Markdown, Markdown → text, text cleaner and slug → text.

Heavy dependencies (CodeMirror, Prettier, sql-formatter, Ajv, DOMPurify, marked, qrcode) are loaded only on the pages that use them. Any tool's input can be saved as a snippet and reopened later from My Documents.

#### Case Converter workspace
`/tools/text/case-converter/` is a two-panel editor. Logic: `src/features/tools/transformations/text.ts` (case styles) and `case-workspace.ts` (editing state); UI: `components/custom/case-converter.tsx`, `case-style-picker.tsx`, `case-output-toolbar.tsx`.

- **Original text** (left): type, paste, open a local text file or load a sample. The footer shows characters (emoji and accented letters count once), words and lines.
- **Converted text** (right) is a normal, fully editable text area: place the cursor anywhere, type, delete, select, copy, paste, rewrite sentences, or select all and replace everything. Standard shortcuts work.
- **Live and edited states.** While the output is untouched it is *Live*: it follows the original text and the selected style. As soon as you edit it, it becomes *Edited* and nothing overwrites it. If the original or the style changes afterwards, the badge says *Not updated* and the output stays as you left it. **Regenerate** (or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>) converts the original again; **Reset output** in the status bar does the same after edits. Both are undoable. The cursor does not jump while you type; after undo, redo and toolbar actions the cursor or selection is placed on the changed text.
- **Output toolbar**: Undo and Redo (also <kbd>Ctrl</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Y</kbd> inside the output; typing pauses of 0.9 s start a new undo step, up to 150 steps), Select all, **Apply case** (convert the selection or the whole output to the selected style), **Clean up** (trim whitespace, remove extra spaces, remove empty lines, remove duplicate lines, join lines, one sentence per line), **Replace** (plain-text find and replace with match case and whole words), **Stats** (characters with and without spaces, words, unique words, sentences, paragraphs, lines, reading time) and Clear. Toolbar actions work on the selected text, or on the whole output when nothing is selected, and each shows a short result message with Undo. Clean-up and statistics reuse the same functions as the standalone Text & Writing tools. Regular expressions stay in the Find & Replace tool, where they run in a worker.
- **Case styles (18)**, grouped as Writing, Programming and Playful: UPPERCASE, lowercase, Title Case, Sentence case, Capitalized Case, camelCase, PascalCase, snake_case, CONSTANT_CASE (also called SCREAMING_SNAKE_CASE), kebab-case, SCREAMING-KEBAB-CASE, dot.case, path/case, Train-Case, Header-Case, aLtErNaTiNg cAsE (Alternating Case), Inverse (swap) case and tOGGLE cASE. Each style is listed once; other names are shown as aliases in the tooltip. The radio group supports arrow keys, Home and End.
- **Rules**: programming styles split words at spaces, punctuation and capital letters, keep acronyms together (`XMLHttpRequest` → `xml_http_request`) and keep digits with the previous word; each line is converted separately. Title Case keeps small words lowercase except first, last and after a colon, preserves acronyms and brand capitals (NASA, iPhone) unless the whole line is in capitals, and leaves ordinals such as "1st" alone. Sentence case starts a sentence after `.`, `!`, `?` or `…` followed by a space, or after a line break; decimals and domains (3.14, example.com) are not treated as sentence ends, and the pronoun "I" is capitalised. Unicode is supported (ß → SS).
- The **All conversions** list shows every style for texts under 20,000 characters, with Use and Copy buttons.
- Limits: abbreviations such as "e.g." followed by a space start a new sentence in Sentence case. All-capital words in mixed text are treated as acronyms by Title Case. Edits to the output are not saved; **Save snippet** stores the original text only.

#### Text Compare & Diff
`/tools/text/text-diff/` compares an original and a modified text. Engine: `src/features/tools/transformations/text-diff.ts`; worker: `workers/text-diff.worker.ts`; UI: `components/custom/text-diff.tsx`, `diff-view.tsx`, `use-text-compare.ts`.

- **Inputs**: two editable panels (paste, type, open a file, copy, clear) with character, word and line counts. **Swap** exchanges them, **Clear both** empties them (with Undo), **Reset** restores the default settings without touching the texts.
- **Modes**: *Lines*, *Words* and *Characters*. Switching modes never changes the inputs. In every mode, lines are aligned first; in Words and Characters mode, each modified line is then refined to show exactly which words or characters changed. Characters are user-perceived characters, so emoji, skin tones and accents are never split.
- **Options** (used only for matching; the texts are never modified): Match case, Ignore all whitespace, Ignore leading/trailing spaces, Ignore blank lines and Auto-compare (compares 250 ms after you stop typing; when off, **Compare** or <kbd>Ctrl</kbd>+<kbd>Enter</kbd> runs it and a notice says when the result is out of date).
- **Views**: *Side by side* (default on wider screens; changed lines are paired so a modified line sits next to its new version) and *Unified* (default on phones). Line numbers refer to the original texts. Removed text is red with a "−" marker and strikethrough; added text is green with "+" and an underline; lines that match only because of an ignored difference show "≈". Screen readers hear "Removed:" or "Added:" for each changed line.
- **Navigation**: Previous and Next change (<kbd>F7</kbd> and <kbd>Shift</kbd>+<kbd>F7</kbd>) scroll to and focus each change. **Collapse unchanged** hides long unchanged runs behind "Show N unchanged lines" buttons, keeping 0, 1, 3, 5 or 10 context lines around each change. Very long results are shown in pages of 1,500 rows.
- **Statistics**: similarity, changed sections (runs of consecutive changed lines), lines added and removed, words added and removed, and words, characters and lines of each text.
- **Similarity** = 2 × units common to both texts ÷ (units in the original + units in the modified), where units are lines, words or characters depending on the mode, after the selected options. Common units come from a minimal (Myers) alignment, so the figure is exact; it is rounded down to one decimal, so different texts never show 100%. Words are compared across the whole text, so re-wrapped paragraphs still match word for word.
- **Copy summary** copies the statistics as text. **Download report** saves a `.txt` file with the summary, the similarity definition and a unified diff (`---`/`+++`/`@@` hunks with the chosen context). With normalisation options or ignored blank lines the report is a readable record, not a patch for `patch`.
- **Performance and limits**: up to 1,000,000 characters and 50,000 lines per text; larger inputs are rejected with a message, never truncated. Above 20,000 characters (both texts together) the comparison runs in a Web Worker, which is terminated when the inputs change, on Cancel, when you leave the page, or after 15 seconds. An alignment stops after 2,000 edits (Myers' algorithm takes about maxEdits² steps on very different texts, roughly one second at this limit). Then lines are shown as replaced, similarity is shown as an upper bound ("below N%"), and word counts show "—". Line pairs longer than 10,000 characters are not refined into words or characters.

### File organization tools (Phase 5)

- **ZIP Archive Creator & Extractor** (`/tools/pdf/zip-archive/`): create ZIP bundles, inspect entries and download individual files. Reuses the existing guarded ZIP reader and `fflate`; no new dependencies.
- **Batch File Renamer** (`/tools/pdf/batch-file-renamer/`): preview literal replacements, prefixes, suffixes, case changes and numbering; copy names or download renamed copies in a ZIP. Original files are never modified. Extensions are preserved and collisions numbered.
- Processing runs in cancellable web workers with a 30-second deadline. Limits: 200 selected files / 25 MB total; ZIP input up to 25 MB / 1,000 entries / 64 MB expanded / 25 MB per entry. ZIP64, encrypted ZIPs, RAR and 7z are unsupported. A static worker is loaded with the tool for offline operation once loaded.
- Regex Find & Replace now runs in a worker with a 1.5-second deadline. CSV Viewer downloads reuse the existing formula-injection protection for headers and text cells.
- See [Phase 5 audit and inventory](AUDIT-REPORT.md#historical-phase-5-audit) for candidate decisions, canonical implementations, limits and actual verification results, and the subsequent [Phase 6 release report](AUDIT-REPORT.md#historical-phase-6-release-verification).

### Document conversion toolkit (`/tools/pdf/…`)
Ten converters in `src/features/convert/`: typed, React-free services in `domain/` and the UI in `components/`. Everything runs in the browser; nothing is uploaded, and pdf.js, mammoth, docx, SheetJS and fontkit are loaded only by the tool that needs them.

| Tool | How it works | Keeps | Known limits |
| --- | --- | --- | --- |
| PDF → Word (`pdf-to-docx`) | pdf.js reads positioned text; lines, paragraphs, headings (larger text), lists and tables (aligned columns) are rebuilt; written with `docx` | Text, headings, lists, tables, page breaks | **Exact visual fidelity is not guaranteed.** Fonts, colours, images and positions are approximated or dropped. Scanned/image-only PDFs need OCR, which Toolnest does not have: fully scanned files are refused, scanned pages are listed. |
| Word → PDF (`docx-to-pdf`) | mammoth → safe document model → pdf-lib layout with embedded Liberation Sans | Headings, paragraphs, bold/italic/underline, clickable links, lists, tables, PNG/JPEG images | Word's fonts, headers/footers, colours and exact page layout are not reproduced. Characters outside Latin/Greek/Cyrillic (e.g. emoji, CJK, Arabic) become “?” and are counted in a warning. GIF images are left out (reported). |
| Word → text (`docx-to-text`) | mammoth → model → text | Text, list markers, tab-separated tables | Formatting removed; images become `[Image]`. |
| Text → Word (`txt-to-docx`) | Paste or `.txt` (UTF-8 / Windows-1252) → model → `docx` | Every line; blank lines; optional `#` headings and `-`/`1.` lists | Invisible control characters Word cannot store are removed and counted. |
| Excel → CSV (`xlsx-to-csv`) | SheetJS via Smart Data Import's reader | Values, Unicode, quotes, line breaks, ISO dates; one file per sheet | Cell formatting isn't kept (CSV has none). Formulas are never run: the saved values are used. |
| CSV → Excel (`csv-to-xlsx`) | Delimiter detection, encoding fallback; explicit typed cells | Plain numbers, `TRUE`/`FALSE`, ISO dates become typed cells; IDs with leading zeros, phone numbers, currency values stay text | Text starting with `=` is always a text cell, never a formula. Values longer than Excel's 32,767-character cell limit stop the conversion (nothing is cut silently). |
| Excel/CSV → PDF (`spreadsheet-to-pdf`) | pdf-lib grid layout | Every row; header repeated per page; numbers right-aligned | Options: page size, orientation, margins, fit-to-width or 25–200% scaling, gridlines, sheet names. Columns that don't fit continue on following pages (reported); a single cell taller than a page is cut and reported. |
| PDF tables → CSV/Excel (`pdf-table-extractor`) | Aligned-column detection on pdf.js text | Cell text per column; repeated headers optionally removed | Merged or wrapped cells may need tidying; tables in images need OCR. |
| Optimise PDF (`pdf-optimize`) | “Safe” re-save with object streams, or “Rebuild pages” to drop unused objects | Every page, losslessly | Images are never re-compressed. “Rebuild” removes bookmarks, form fields, attachments and document scripts; the tool lists which ones the file has before you choose. A result that isn't smaller is never offered as “optimised”. |
| File inspector (`file-inspector`) | Magic-number detection | Real format, size, PDF version/pages, Word page/word counts (as saved by Word), workbook sheets, image size, text encoding/line endings/delimiter | Flags renamed files, unsafe names and macros, and links to the right converter. |

Safety rules shared by all converters (`domain/detect.ts`, `domain/zip.ts`):
- The format is decided from the file's bytes; a mismatching extension is reported. Empty files and files over the per-tool limit (PDF 100 MB, or 50 MB / 500 pages for text extraction; DOCX/XLSX/CSV 25 MB; TXT 10 MB) are rejected before parsing.
- DOCX/XLSX archives are **inflated under limits before any parser sees them** (5,000 parts, 150 MB per part, 300 MB in total), so ZIP bombs are stopped; header sizes are not trusted, and entries with `../` or absolute paths, encryption or ZIP64 are rejected. Smart Data Import uses the same guard.
- Macros (`vbaProject.bin`) are reported and never run; formulas are never evaluated; mammoth never loads external files; pdf.js never fetches remote resources and doesn't render XFA. Document HTML is parsed with `DOMParser` into a model and rendered as React elements, never injected. Only `http(s)` and `mailto` links survive.
- CSV output prefixes text starting with `=`, `+`, `-`, `@`, tab or CR with an apostrophe (switchable). Download names are sanitised (`../../x.pdf` → `x.pdf`, Windows reserved names, control characters).
- Conversions run one at a time (repeated clicks are ignored); results that arrive after “Choose another” are discarded; progress is shown only where it is real (pages read); object URLs for previews are revoked when the preview disappears.
- The pdf.js worker and the Liberation Sans fonts (SIL OFL) are copied from `node_modules` into `public/vendor/` by `scripts/copy-vendor-assets.mjs` before `dev` and `build`, so they are served from the same origin and always match the installed versions.

### Sheets (`/sheets/`)
A spreadsheet editor in `src/features/sheets/`: React-free domain code in `domain/` (address, model, values, `formula/` parser and evaluator, ops, io, charts, merge), the stored document schema in `schemas/`, and the UI in `components/`. It is deliberately scoped: it is **not** a complete Microsoft Excel replacement, and the supported features are listed below and in [full product catalog](DOCUMENTATION.md#sheets).

- **Formula engine** (`domain/formula/`): an explicit grammar, a hand-written lexer/parser and an interpreter. Formulas are never run with `eval`, `Function` or any JavaScript execution. Supported: arithmetic (`+ - * / ^`, unary minus, `%`), text join `&`, comparisons, relative and absolute references (`A1`, `$A$1`), ranges, whole columns (`A:A`), other sheets (`'Q1 Sales'!A1`), and these functions: `SUM AVERAGE MIN MAX COUNT COUNTA COUNTBLANK PRODUCT MEDIAN ROUND ROUNDUP ROUNDDOWN INT ABS MOD POWER SQRT IF IFERROR AND OR NOT TRUE FALSE SUMIF COUNTIF AVERAGEIF LEN UPPER LOWER PROPER TRIM LEFT RIGHT MID CONCAT CONCATENATE VALUE ISBLANK ISNUMBER ISTEXT ISERROR DATE YEAR MONTH DAY TODAY NOW`. Blank cells count as 0 or empty text; errors propagate (`#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?`, `#NUM!`); circular references show `#CIRC!`; every formula is computed at most once per change. **Not supported** (examples): `VLOOKUP`, `XLOOKUP`, `INDEX/MATCH`, array formulas, named ranges, structured table references. Formulas with these from imported files are kept as text with the value saved in the file shown (in italics, with an explanation) until you change them; typing them gives `#NAME?`.
- **Data integrity**: values with leading zeros (`007`), phone numbers and numbers with more than 15 significant digits stay text; only unambiguous ISO dates (`2026-03-04`) become dates (`03/04/2026` stays text); a leading apostrophe forces text. Unreadable formulas are refused with a message instead of being saved. Inserting/deleting rows and columns, renaming and deleting sheets, sorting, copying and filling adjust formulas (lost references become `#REF!`). Limits: 100,000 rows × 500 columns per sheet, 50 sheets, 500,000 filled cells, 32,767 characters per cell; going past a limit is an error, never a silent cut.
- **Editing**: virtualised grid (only visible cells are rendered), frozen panes, keyboard navigation (arrows, Tab, Enter, Home, Page Up/Down, Ctrl+arrows to data edges, Ctrl+A), F2 or typing to edit, formula bar and name box, copy/cut/paste (keeps formulas and formats inside Toolnest; tab-separated text from other apps, including quoted multi-line cells), paste values only, fill down/right (Ctrl+D / Ctrl+R), undo/redo (100 steps), right-click menus on cells and headers, column resize/auto-fit, hide/unhide, find & replace (values or formulas, one or all sheets), go to (Ctrl+G), sort, filters (values, blank/non-blank, type), live charts from a range, selection Sum/Average/Count.
- **Import/export** (`domain/io.ts`): CSV/TSV, XLSX and XLS through Phase 2's validators (format checked from bytes, ZIP-bomb limits, macros reported and never run). Values starting with `=` in CSV files stay text. XLSX import keeps values, formulas, number formats, column widths and hidden columns, and warns about what it can't bring in (styles, merged cells, charts, comments, conditional formatting, data validation). Import as a new workbook or as new sheets (nothing is overwritten). Export XLSX (values, formulas with their results, number formats, widths, hidden columns, filters), CSV of the current sheet (formula-injection protected), PDF (Phase 2's renderer: values as shown, hidden columns and filtered rows left out), and an Toolnest file that keeps everything. **XLSX export does not write** bold/italic, colours, borders, alignment, wrapping, frozen panes or charts; keep the workbook in Toolnest or export the Toolnest file to keep them. Smart Data Import datasets can be opened as workbooks (Sheets → From a dataset).
- **Storage**: workbooks are documents of kind `workbook` (schema v1) in the new `workbooks` IndexedDB store (database version 3; the upgrade only adds the store). They autosave about a second after a change and when the tab is hidden or closed, show a saved/unsaved indicator, appear in My Documents (download as .xlsx) and are included in backups (older backups without workbooks still import). Stored workbooks are validated on every read; a damaged one is moved to recovery and the editor explains how to get it back. A failed save (for example, storage full) keeps the work on screen with a warning, a retry and a download option.
- **Performance** (production build, Chromium, see the Playwright "large sheets" test): importing a 20,000 × 4 CSV and opening it took about 5.6 s; typing `=SUM(C:C)` over those 20,000 rows and seeing the result took about 1.3 s (including Playwright's typing). Only visible cells are rendered, so scrolling stays smooth at 100,000 rows. In unit tests 20,000 chained formulas recalculate in well under 3 s. Workbooks near the 500,000-cell limit save and recalculate noticeably slower; the editor shows a "Large workbook" notice above 200,000 cells.
- **Known limitations**: no `VLOOKUP`-style lookups or array formulas; no merged cells; row heights grow for wrapped text but can't be dragged; cut-and-paste moves cells but doesn't rewrite other formulas that pointed at them; with IME keyboards (for example Chinese or Japanese) the first composed character opens the cell editor and the composition continues there; charts use one value column.

### Writer (`/writer/`)
A Word-style document editor in `src/features/writer/`: React-free domain code in `domain/` (content model and sanitizer, DOCX import/export, PDF export), the stored schema in `schemas/`, and the UI in `components/`. The editor is [Tiptap](https://tiptap.dev) 3 (ProseMirror, MIT), loaded only on `/writer/` and only in the browser (`next/dynamic` with `ssr: false`, `immediatelyRender: false`), so static export keeps working. It is **not** Microsoft Word and does not promise pixel-perfect Word compatibility.

- **Editing**: bold, italic, underline, strikethrough, font size, text colour, highlight, alignment (left/centre/right/justify), paragraph indentation, line spacing (1–3), Normal/Heading 1–6/Quote/Code styles, bulleted and numbered lists with nesting, tables (insert, add/delete rows and columns, header row, merge/split cells, cell colour, column resizing), images (insert, paste or drop; resize with handles or 25/50/75/100% presets; alt text), safe links, page breaks, horizontal lines, undo/redo, find & replace (across formatting), word/character counts (with and without spaces, selection count). Keyboard shortcuts are listed in the editor (Ctrl+/); Markdown shortcuts work (`# `, `- `, `1. `, `> `).
- **Page setup**: A4 or US Letter, portrait or landscape, margins (mm), header and footer text with `{page}`/`{pages}`, page numbers (position, alignment, format), and "no header/footer on the first page". **Page guides vs real pages**: the editor shows the real page width, margins, header and footer, and draws manual page breaks as dashed lines, but it does not split the text into pages on screen. Where the other pages end is decided by the PDF and DOCX exports (the PDF exactly by Toolnest; the DOCX by Word when it opens the file).
- **DOCX export** (`domain/docx-export.ts`, `docx` library): real Heading 1–6 styles, Word numbering for lists, tables with header rows, merged cells and cell shading, embedded PNG/JPEG/GIF images at their size, links, page breaks, alignment, indentation, line spacing, colours, highlight, font sizes, page size/orientation/margins, and headers/footers with live PAGE/NUMPAGES fields. WebP images are left out of DOCX files and reported.
- **DOCX/TXT import** (`domain/docx-import.ts`): Phase 2's guarded reader (ZIP-bomb limits, unsafe paths, encryption; mammoth with external files disabled; macros never run), converted into the editor's model (never inserted as HTML). Kept: headings, paragraphs, bold/italic/underline, links, nested lists, tables, PNG/JPEG/GIF images, page breaks. An **import report** lists what can't be preserved, detected from the file itself: tracked changes (imported as accepted), comments, the file's headers/footers, footnotes, fields, text boxes, multi-column layout, equations, charts/SmartArt, embedded objects and macros, plus fonts/spacing/style colours. Import opens a new document, or inserts at the cursor in the current one (nothing is replaced).
- **PDF and text export** (`domain/pdf-export.ts`): Phase 2's pdf-lib primitives with embedded Liberation Sans (Latin, Greek, Cyrillic; other scripts and emoji become “?” and are counted), clickable links, alignment, indentation, line spacing, sizes, colours, highlight, strikethrough, lists, quotes, tables, PNG/JPEG images, manual and automatic page breaks, headers, footers and page numbers on every page. GIF/WebP images are left out of the PDF and reported. Plain text keeps list markers and tab-separated tables.
- **Security**: all content passes an allowlist sanitizer on every read, write, import, paste and restore (`domain/content.ts`): unknown elements become plain paragraphs (text kept, reported), only `http(s)`, `mailto` and `tel` links survive, only embedded PNG/JPEG/GIF/WebP images up to 5 MB are kept, and size (30 MB) and nesting depth are limited. Pasted HTML is cleaned with DOMPurify; images from other websites are never fetched and are replaced by a visible “[Image not loaded]” note. Inserted images are checked by their bytes (SVG is refused).
- **Storage**: documents of kind `document` (schema v1) in the `documents` IndexedDB store (database version 5; Writer was introduced in v4 and v5 adds Intelligence history). Autosave about a second after a change and when the tab is hidden or closed; saved/unsaved indicator; listed in My Documents (download as .docx) and included in backups (older backups still import). If a save fails (for example, storage is full) the document stays on screen, a copy is kept in `localStorage`, and the next time the document opens Toolnest offers to restore it. Damaged records are moved to recovery with an explanation.
- **Known limitations**: no tracked changes, comments, footnotes, fields, columns, text boxes or equations; one header and one footer text per document (plus a first-page option); fonts are the app font on screen and Liberation Sans in PDFs; a single page size and orientation per document; automatic pagination is not shown in the editor; very large documents with many images slow down typing and saving.

### Notepad & Code (`/notes/`)
Two editors in one notepad; any note can switch between them.

- **Markdown note**: edit, split and preview modes, formatting toolbar, tags, categories, pin, favourite, search, sort, duplicate, trash with restore, word counts, Markdown/TXT download. Shortcuts: Alt+N, /, Ctrl+E, Ctrl+B / Ctrl+I.
- **Code file (Notepad++ style)**: CodeMirror with line numbers, folding, syntax highlighting (JS, TS, JSON, HTML, CSS, XML, SQL, Markdown), bracket matching, find & replace with regex (Ctrl+F / Ctrl+H), go to line (Ctrl+G), multi-cursor (Ctrl+click) and column selection (Alt+drag), duplicate/delete/move line (Ctrl+D, Ctrl+L, Ctrl+Shift+↑↓), toggle comment (Ctrl+Q), 17 line operations (sort, dedupe, trim, case, join, number…), word wrap, visible whitespace, tab size, zoom, open local files, "Save as" with the right extension and LF/CRLF/CR line endings, and a status bar (Ln, Col, selection, lines, EOL, UTF-8).
- Open notes stay in **tabs**; notes backup and import of `.md`/`.txt` files.

### Banner Studio (`/banners/`)
- **29 templates** in six categories (personal branding, business, creators, marketing, events, minimal), each built from real editable elements and laid out proportionally so it adapts to every preset and custom size. Previews show each template at its recommended size.
- 11 presets with labelled safe-area overlays (e.g. the LinkedIn profile-photo area, the YouTube banner area visible on every device), plus custom sizes.
- Text with full typography controls, rectangles, circles, lines and local images with crop, zoom and focal point. Borders, shadows, opacity, layers (reorder, hide, lock), alignment, snapping guides, keyboard nudging, duplicate, copy/paste and undo/redo.
- One renderer draws the editor canvas, the thumbnails and the exports, so the export matches what you see. Export to PNG, JPEG or WebP at 0.5–3×.
- **From my resume**: pick fields (name, title, skills, website, contacts) and a template. The banner is created as a separate document; the resume is only read, never modified.

> Platform image sizes change over time. The presets reflect commonly published recommendations; verify them against each platform's current guidance before publishing.

### Invoice Studio (`/invoices/`)
A local billing workspace for freelancers and small businesses. Source: `src/features/invoices/`.

- **Four document types**: invoice, quotation, receipt and proforma invoice. A quotation converts to an invoice, and an invoice to a receipt, keeping the client and line items (`domain/smart.ts`, `convertDocument`). New documents continue your numbering and reuse your business details and known clients from history (`draftFromHistory`, `knownClients`). **Try a sample invoice** (in the New menu) fills a realistic example.
- **Line items**: quantity, unit price, per-line discount and per-line tax. Document-level discount (percent or fixed amount), shipping, amount paid and balance due. Tax is shown per rate, and a rate whose taxable amount is zero is not listed (`domain/calc.ts`, `computeTotals`). Many currencies are supported, with the code validated by the schema.
- **Terms and status**: due on receipt, Net 7 to Net 60 or a custom due date. Status is draft, sent, paid or void, with a stamp on the paper. The list shows outstanding and overdue amounts, paid this month, invoiced this year and open quotes, with a search box and CSV export of all documents (`invoiceStats`, `invoicesToCsv`).
- **Branding**: 20 templates in five styles (Professional, Modern, Minimal, Elegant, Bold) with a gallery and live mini previews. Drag and drop your **company logo** (PNG, JPEG or WebP, resized in the browser and stored as an inline image of at most 600 KB), choose its size (S/M/L) and pick a **brand colour**, which can be suggested from the logo (`domain/brand.ts`). Signatures can be drawn on a pad or uploaded.
- **Payment**: instructions plus a payment link or text, with an optional **payment QR** on invoices, quotations and proforma invoices.
- **Readiness check**: before sending, a checklist flags a missing business or client name, number or line item description, a zero total, a due date before the issue date, and missing payment details (`readinessIssues`).
- **Export**: print or save as PDF through the browser print dialog (A4 or Letter), plus JSON. Invoices are saved in the IndexedDB `invoices` store and appear in My Documents, workspace backups and Intelligence.

### Design studios: cards, certificates, menus and marketing
Four studios share one engine (`src/features/cards/`) and the Banner Studio canvas, so every template becomes a normal, fully editable design.

| Studio | Route | Templates | Categories |
| --- | --- | --- | --- |
| Card & Invitation Studio | `/cards/` | 359 | Business cards (66), Wedding & Shaadi (129), Eid & Ramadan (54), Birthdays (56), Celebrations (54) |
| Certificate Studio | `/certificates/` | 48 | Completion, achievement, appreciation, training, employee of the month and more |
| Menu Studio | `/menus/` | 36 | Desi, BBQ & grill, café, Chinese, pizza, desserts |
| Marketing Studio | `/marketing/` | 80 | Social posts (40), posters and flyers (40) |

- **Workflow**: search or filter by category and occasion → pick a template → **Quick fill** (a form for that kind of design) with a live preview at the real size → choose a size → **Open in designer**. The design is then saved as a Banner Studio document, and every text, shape and image layer can be edited.
- **Default content**: every template opens with realistic sample content (names, dates, venue, menu sections with prices, offers and calls to action), so nothing starts empty.
- **Sizes** (`config/banner-presets.ts`, 300 DPI for print): business cards (3.5 × 2 in, 85 × 55 mm, vertical), invitations (5 × 7 in, A5, 5.5 in square, 4 × 6 in, digital for WhatsApp), certificates (A4 and US Letter landscape), menus (A4, DL, 1080p TV board), and posters (A4, and 18 × 24 in at 150 DPI). Social posts use the Instagram square, portrait and story sizes, and posters can also be exported as a story.
- **Smart QR codes**: scan-to-save contact (vCard) on business cards, directions on invitations (a Google Maps link, accepted only as http/https), certificate verification with the certificate ID, the online menu for menus and the website for posts and posters.
- **Certificates in bulk**: paste a list of up to 300 names or load it from a CSV or text file. Each certificate gets a sequential ID and its own verification QR, and all of them are exported as one multi-page PDF (`services/bulk.ts`). The templates are generic, original styles. They do not copy any company's certificate; each organisation adds its own logo and name.
- **Invitations**: Nikkah, Barat, Shaadi, Walima, Mehndi, Dholki and engagement designs, with original vector florals, arches, drapes, lanterns, chandeliers and an illustrated bride and groom. Upload your own photo to replace the illustration. Urdu and Arabic text is drawn right to left with the Amiri and Noto Nastaliq Urdu fonts. Great Vibes and Cormorant are available for script and serif headings.
- **Print**: from the designer, print presets offer an exact-size PDF or several copies on an A4 or Letter sheet with crop marks (`services/print-pdf.ts`, `domain/imposition.ts`). PNG, JPEG and WebP export work as in Banner Studio.
- **How templates work**: each template is a function that turns size and content into banner layers (`templates/engine.ts`). Families combine layouts with colour palettes (`templates/palettes.ts`). Decorations are generated as SVG and rasterised to PNG in the browser (`domain/ornaments*.ts`, `domain/couple.ts`). Text is measured with the same renderer used for export (`buildMeasured`), so wrapping in the preview matches the final design. Menus balance sections across columns and scale to fit; posts and posters shrink their text blocks until they fit around stickers and QR codes. Nothing is downloaded from the internet.
- **Originality**: all templates and illustrations are original. No third-party design, artwork or brand identity is reproduced.

### Designer multi-select and bulk editing
The Banner Studio designer, which is also used by every design studio, edits several layers at once (`src/features/banners/canvas/selection.ts`, `components/multi-properties.tsx`).

- **Selecting**: Shift- or Ctrl-click on the canvas or in the Layers panel adds or removes a layer. Dragging on an empty part of the canvas draws a selection box, which picks visible, unlocked layers. **Ctrl+A** selects every visible, unlocked layer and **Escape** clears the selection. The canvas outlines the whole group and shows "N selected".
- **Moving**: drag any selected layer to move the group (locked layers stay put). Arrow keys nudge by 1 px and Shift+arrow by 10 px.
- **Arranging**: align left, centre, right, top, middle or bottom to the selection or to the canvas. Distribute horizontally or vertically with equal gaps (three or more layers). Match width or height to the first selected layer. Bring the group to the front or send it to the back while keeping its internal order.
- **Bulk properties**: change font, size, weight, bold, italic, text colour and alignment for all selected text, fill and line colours for shapes, and opacity, lock and visibility for every selected layer at once. Values that differ show as *Mixed*. Each bulk change is grouped into one undo step.
- **Clipboard**: Ctrl+C / Ctrl+V copy and paste the whole group, Ctrl+D duplicates it, and Delete removes it.
- Font sizes are clamped to the schema's 4–800 px range, so large print presets such as the 18 × 24 in poster always produce a valid design.

### Smart Data Import & Insights (`/data-import/`)
A guided, local-only workflow for employee lists, CRM leads, sales reports and other spreadsheets: **Upload → Profile → Map columns → Review & clean → Analyse → Import**.

- **Reading files** (`src/features/data/domain/parse.ts`): `.csv`, `.tsv`, `.xlsx` and legacy `.xls`. The real format is checked from the file's bytes, not just its name. CSV: delimiter detection with manual override, UTF-8 with BOM (Windows-1252 fallback with a warning), quoted fields, escaped quotes and multi-line values. Excel: every worksheet, typed cells and dates read without time-zone drift. **Formulas are never executed**: the value Excel saved is used and formula cells are counted and reported; macros and external links are ignored. Limits: 25 MB, 100,000 rows, 500 columns, 2,000,000 cells. Exceeding a limit is an error with advice, never a silent truncation. The header row can be chosen (or "no header"); blank and repeated headers get unique labels without overwriting each other.
- **Profiling** (`profile.ts`): per column type (text, whole number, decimal, date, yes/no, category, mixed; a type is chosen only when ≥90% of values match), confidence, filled/missing, distinct values, top values, examples, numeric min/max/mean/median, date range and warnings. Values with leading zeros (IDs, postcodes) and phone numbers stay text. Ambiguous dates such as `03/04/2026` are flagged, never guessed; the user picks Day/Month/Year or Month/Day/Year. Dataset quality score: `100 × (0.5 × completeness + 0.3 × validity + 0.2 × uniqueness)`.
- **Mapping and cleaning** (`transform.ts`): include/exclude, rename, change type, date order, required, analyse and semantic role per column; select all/none/recommended and reset. Cleaning is configuration, not mutation: trim spaces, remove empty rows, duplicates (keep all, identical rows, or user-chosen key columns; keep first or last), invalid values (flag, clear or drop row), missing required values (flag or drop row), and manual cell corrections with undo/reset. The original data is never modified, and every step shows before/after counts.
- **Auto insights** (`insights.ts`, `components/insights-dashboard.tsx`): Toolnest assesses every column and decides how it can be charted. It skips IDs, emails, phones, names, free text, empty and constant columns and says why. Numbers become measures, dates become trends (bucketed by day, month or year from the date span) and small categories become comparisons. It then ranks chart suggestions (trend of the main amount, amount by category, counts, shares, distributions) and shows a premium dashboard: KPI cards (rows, total, average, largest group), a "Which columns should be charted?" picker, and up to 6 chart cards (more on request). Each card has a finding computed from the rows (e.g. "North leads with 825 Total (46% of the total)"), a "Why this chart?" reason, a style switcher limited to honest options (Line/Area/Column for time; Bar/Column, plus Donut only for 2–8 non-negative parts), a table view, Hide, and "Change", which opens the chart in the builder with the same settings.
- **Analyse / builder** (`aggregate.ts`, `components/charts.tsx`): group by any column, count or sum/average/min/max a numeric column, month/day/year buckets for dates, histograms for numbers, a filter, recommended chart types, missing-values chart, and a table view for every chart. Dependency-free SVG charts with a validated colour palette in light and dark mode.
- **Import**: a confirmation summary (file, sheet, rows/columns before and after, included/excluded columns, cleaning steps, duplicates, issues, storage size) and an explicit checkbox. Saves once (double clicks are ignored); a failed save keeps everything on screen and offers downloads instead. Saved datasets live in My Documents and in workspace backups.
- **Export** (`export.ts`): CSV (UTF-8 with BOM), Excel `.xlsx` (numbers, booleans and dates keep their types) and JSON, plus a problems report and a JSON summary. In CSV, text starting with `=`, `+`, `-` or `@` is prefixed with an apostrophe to stop spreadsheet formula injection (numbers are never changed; turn this off only for files that won't be opened in a spreadsheet). In XLSX such values are written as text cells, which are never evaluated.
- Known limits: password-protected workbooks are rejected; `.xlsx` archives are first inflated under the shared ZIP limits (see the conversion toolkit), then SheetJS reads them in memory within the 25 MB file and row/cell limits; cell formatting, merged cells and charts inside workbooks are not imported.

### My Documents (`/documents/`)
Unified search, type filters and sorting; open, rename, duplicate, download or delete any document; **Back up everything** to one JSON file (banner images are embedded); validated **Import** with a preview and a conflict strategy (keep both, skip existing, replace existing); storage usage and a "keep my data" (persistent storage) request; recovery of damaged records.

## Architecture

```
src/
  app/                    Routes only (App Router). (marketing) = landing, (workspace) = app shell
  components/             Shared UI: ui/ (design system on Radix), layout/, navigation/, editors/, forms/, dialogs/
  config/                 Single sources of truth: tool registry, navigation, fonts, banner presets, app config
  features/
    resume/               schemas, services (operations, quality, pdf), templates (paginator + CSS), components
    tools/                transformations (pure functions, incl. case-workspace and text-diff), registry, components (shell, panes, custom tools), workers (regex, find-replace, JSON analysis, text diff)
    notes/                schema/repository and components
    banners/              schema, canvas (renderer, geometry, selection, export), templates, services (assets), components
    invoices/             Invoice Studio: schemas/, domain/ (calc, smart, templates, brand), services/ (print, images), components/
    cards/                Card, Certificate, Menu and Marketing studios: domain/ (content, ornaments, couple, imposition), templates/ (engine and families), services/ (build, bulk, print-pdf), components/
    data/                 Smart Data Import: domain/ (parse, values, profile, transform, aggregate, export), schemas/, components/
    writer/               Writer: domain/ (content, docx-import, docx-export, pdf-export), schemas/, components/ (Tiptap editor)
    sheets/               Sheets: domain/ (address, model, values, formula/, ops, io, charts, merge), schemas/, components/
    convert/              Document conversion: domain/ (detect, zip, docx-read/write, pdf-text, pdf-layout, sheets, optimize, file-info), components/
    documents/            unified library, backup/import, snippets
    settings/
  hooks/                  autosave, undo history, collections, hotkeys, clipboard, media queries
  lib/
    storage/              adapter (IndexedDB + in-memory), repository, preferences, events, errors
    export/               downloads, safe filenames, image helpers
  styles/                 font loading
tests/
  unit/                   pure logic: transformations, storage, resume, banners, invoices, design studios, library
  integration/            React components with in-memory storage
  e2e/                    Playwright journeys against the production build
```

Key decisions:

- **Design tokens** live as CSS variables in `src/app/globals.css` (light and dark), exposed to Tailwind v4 through `@theme`. Components use semantic tokens (`bg-surface`, `text-muted-foreground`, `ring`…), never ad-hoc colours. The palette is soft neutral surfaces, an indigo/violet primary (`--primary`, `--brand-gradient`, used sparingly for the logo and key accents) and a deep navy navigation (`--nav-*` tokens: `bg-nav-bg`, `text-nav-fg`, `bg-nav-active`…). Motion uses the `--duration-*` tokens and is switched off by the OS "reduce motion" setting or the in-app Reduce motion preference.
- **App shell** (`components/layout/app-shell.tsx`): a collapsible, grouped navy sidebar (groups come from `config/navigation.ts`, also used by the command palette), a mobile drawer, and a top bar with route breadcrumbs (`components/navigation/breadcrumbs.tsx`, built from the route and the tool registry), search / command palette (Ctrl+K) and the theme toggle. Brand images (favicon, app icons, OG image) are generated from `scripts/brand/logo.svg` with `npm run brand`.
- **Storage subsystem.** Repositories talk to a `StorageAdapter` interface, not to IndexedDB directly. Every read is validated with Zod and migrated through versioned migrations; records that can't be read are moved to a *quarantine* store (downloadable from My Documents) instead of being silently deleted. Duplicate IDs are prevented, quota errors get friendly messages, and if IndexedDB is unavailable the app falls back to an in-memory adapter and shows a warning everywhere. Changes are broadcast to other tabs.
- **Documents are versioned** (`schemaVersion`, `kind`) and share a backup envelope (`atlas-workspace-backup`, v1). Kinds: resume, note, banner, snippet, dataset, workbook, document and invoice. IndexedDB is at version 6: upgrades only add stores (`datasets` in v2, `workbooks` in v3, `documents` in v4, `intelligence` in v5, `invoices` in v6), and backups made before those existed still import. A tab still open on an older version can delay the upgrade; closing other Toolnest tabs lets it finish.
- **Pure domain logic** (text/JSON transformations, resume operations, pagination, banner geometry, multi-selection, invoice totals, card content and print imposition) is separated from React so it can be unit-tested directly.
- **Templates are data on one engine.** Card, certificate, menu and marketing templates produce ordinary Banner Studio layers, so the designer, export, backups and Intelligence work for them with no special cases. Studio designs are stored as banner documents. Invoices have their own schema and store because they hold structured billing data.
- **Security**: user HTML is rendered only in `sandbox=""` iframes with a restrictive CSP (no scripts, no network by default); Markdown is sanitised with DOMPurify; JSONPath filters are parsed, never evaluated; regexes run in a terminable worker.

## Testing

```
npm test                # Unit and integration tests; see Audit Report for actual run counts
npm run build && npm run test:e2e   # Browser journeys against the production export
npm run test:mutation   # Stryker mutation testing (see below)
npm run test:mutation:studios   # Mutation testing for the Invoice and design studio domain logic
npm run test:mutation:text      # Mutation testing for the Case Converter and Text Compare logic
```

On Windows, run Vitest from the drive path with an uppercase letter (`E:\atlas-workspace`). Started from a lower-case or Git Bash path (`/e/...`), Vitest can fail with "failed to find the current suite".

- **Unit**: every text transformation (Unicode, punctuation, acronyms), JSON parsing with line/column errors, CSV/YAML round-trips, JSONPath, JSON diff, colours, hashes against known vectors, JWT, UUID, time zones, XML, minifiers; repository CRUD on IndexedDB and the in-memory adapter, migrations, quarantine, import strategies and quota errors; resume operations, template switching without data loss, malformed import rejection, date formatting, filenames, quality checks and the paginator; banner text layout, hit-testing, snapping, resizing, cropping, templates for every preset, and resume→banner mapping; full backup round-trips including images.
- **Integration**: transform tools, snippets, the notepad lifecycle (create → autosave → search → trash → restore), form validation, live collections, theming, the command palette and confirm dialogs.
- **E2E**: discovery to PDF export, notes, banners, backup import, mobile layout, invalid imports and running without IndexedDB; plus homepage category navigation, homepage search → working tool, PDF merge with real files, password and unit tools, template gallery filters/favourites, switching between new templates, banners from catalog templates with export, the social-size → Banner Studio hand-off, theme persistence, the Notepad++ code mode and phone-width layouts.
- **New unit coverage**: generators (rejection sampling, ULID round-trips), calculators (amortisation, date maths with month clamping, time-zone offsets), parsers (cron, SemVer precedence and ranges, HTTP headers, `.env`, HTML ↔ Markdown, SVG sanitising), CSV, ICO encoding, every PDF operation on real documents, the template registries (≥40 distinct resume templates that keep all content, ≥25 banner templates valid at every preset), notepad line operations and schema migrations.
- **Smart Data Import**: 41 unit tests on real CSV/XLSX fixtures (quotes, multi-line fields, BOM, CRLF, semicolons, tabs, Urdu and emoji, multi-sheet workbooks, stale formula values, corrupt and disguised files, limits, header collisions, leading zeros, ambiguous dates, profiling figures, duplicates by row vs. by key, every cleaning option, aggregations, export round-trips and formula injection); 12 unit tests for auto insights (column assessment, ranking, date buckets, column choice, findings, headline stats); 5 integration tests for the dashboard (suggested charts and findings, column picker, style switcher, hide/restore, open in builder, no rows); 12 integration tests (upload → preview, mapping → recalculation, cleaning counts, confirm → persist, save failure, retry after an invalid file, saved-dataset view, schema validation, quarantine, backup round-trip and old backups); 12 Playwright journeys including an Excel sales sheet driving the auto-insights dashboard (trend finding, area/column switch, donut, column toggle, open in builder), multi-sheet XLSX, column mapping with edits and undo, duplicates, charts, cancel without saving, double-click import, reload, real CSV/XLSX downloads parsed back, invalid files, a simulated quota error, and complete runs at 320, 375 and 768 px.
- **Document conversion toolkit**: unit tests for every converter on generated real files (DOCX, PDF, XLSX, CSV) reopened with independent parsers, ZIP-bomb/path-traversal/encrypted-archive rejection, misleading extensions, formula injection, hostile HTML in DOCX, file inspection; integration tests for upload → convert → download flows, errors, repeated clicks and cleanup; Playwright journeys for each tool, invalid files, no external requests, and 360/768 px layouts.
- **Sheets**: 95 formula-engine tests with known answers (operators, precedence, every function, errors, circular references, unsupported functions with cached values, 20,000-formula recalculation), editing operations (references shifting on copy/insert/delete, sort, filters, find & replace, sheets), import/export round trips (XLSX/CSV/PDF, IDs, Unicode, dates, formats, ZIP bombs, row limits), storage (validation, recovery, backups, IndexedDB v2→v3 upgrade); integration tests for keyboard editing, recalculation, autosave, restore and save failures; Playwright journeys for formulas, formatting, sheets, copy/paste, filters, charts, reload, exports, import, keyboard-only use, a 20,000-row stress test and 375/768 px layouts.
- **Writer**: sanitizer tests (unsafe links, remote/SVG images, unknown elements, size and depth limits), word/character counts, DOCX round trips (structure, formatting XML, page setup, header/footer fields), the import report for tracked changes, comments, fields, text boxes, columns, embedded objects and macros, malformed and ZIP-bomb files, PDF export read back page by page (text, header, page numbers, orientation, first-page option), storage and backups; integration tests with the real Tiptap editor (toolbar formatting, tables, image resizing, links, find & replace, autosave, failed saves and draft recovery, damaged records, paste sanitizing, image validation); Playwright journeys for writing, tables, images, links, find & replace, reload, DOCX/PDF/TXT exports, import with its report, bad files, keyboard-only editing and 375/768 px layouts.
- **Case Converter and Text Compare**: `case-converter.test.ts` (all 18 styles, empty input, single words, multiple sentences and lines, numbers, punctuation, Unicode and emoji, repeated whitespace, acronyms, mixed case, Title and Sentence case rules, counts, and the workspace state: live conversion, edits surviving source and style changes, regeneration, typing grouped into undo steps, undo/redo, reset, clear, selection-aware operations and plain find & replace), `text-diff.test.ts` (identical, completely different and empty texts, added, removed and changed lines, word and character refinement, emoji and punctuation, every normalisation option, exact similarity checked against a reference LCS on random texts, rounding, 20,000-line inputs, the edit limit and its upper bound, input limits, collapsing, unified diff hunks and the report), `tests/integration/text-tools.test.tsx` (both tools rendered: live conversion, manual edits kept, regenerate, keyboard and toolbar undo/redo, reset, clean-up, apply case to a selection, find & replace, clear with undo, copy, keyboard style selection; compare modes, accessible markers, swap, ignore case, clear, reset, auto-compare off, change navigation, summary copy, report download and collapsing) and `tests/e2e/text-tools.spec.ts` (both workflows in Chromium, keyboard use, F7 navigation, a 150,000-character comparison in the worker, and layouts at 375, 768 and 1440 px in light and dark).
- **Invoice Studio and design studios**: `invoices.test.ts` (totals, tax buckets, discounts, conversions, numbering, stats, CSV, readiness, brand colours and schema fallbacks), `studios-domain.test.ts` and `design-studios.test.ts` (content defaults, vCards, safe map links, sequential IDs, recipient parsing, imposition, menu column balancing and behaviour of each studio), `cards.test.ts` (every template builds a valid design at every supported size, catalogue minimums per category, ornaments and QR placement), `selection.test.ts` (selection, marquee, align, distribute, match size, mixed values, group reorder and the font size clamp) and `menu.test.tsx` (the dropdown `asChild` regression).
- **Mutation testing**: `stryker.config.json` uses the Vitest runner; with this repository's Vitest 5 setup that runner did not activate mutants, so `stryker.command.config.json` (command runner, `npx stryker run stryker.command.config.json`) is the configuration that produces real scores. See the report in `reports/mutation/` after a run. `stryker.text-tools.config.json` mutates `case-workspace.ts`, `text-diff.ts` and the case, line-joining and word-count functions in `text.ts`, using `vitest.text-mutation.config.mts`; it writes `reports/mutation/text-tools.json` and `text-tools.html`. `stryker.studios.config.json` uses the same command runner with `vitest.studios-mutation.config.mts` (Node environment) to mutate the invoice and design studio domain modules; it writes `reports/mutation/studios.json` and `studios.html`.

## Privacy and storage limitations

- Documents are stored in **this browser profile only** (IndexedDB). They do not sync to other devices or browsers.
- Clearing site data, some private-browsing modes, or the browser evicting data under storage pressure will delete them. **Export backups regularly.** Settings and My Documents can ask the browser for persistent storage.
- Local storage is **not encrypted**. Don't store passwords, API keys or secrets, and be careful on shared computers. Settings → *Delete all local data* removes everything.
- No analytics or tracking are included. Your web host may still keep standard access logs.
- See `/privacy/` in the app for the user-facing explanation.

## Browser support

Current Chrome, Edge, Firefox and Safari. PDF output is most accurate in Chromium-based browsers and Safari. WebP export depends on browser support (the option is hidden when unavailable). Older browsers without `ctx.letterSpacing` use a manual fallback in Banner Studio.

## Intelligence guide

Toolnest Intelligence connects existing browser workspace services through
local reviews, predefined commands and user-approved workflows. It uses no
LLM, remote inference, backend, account or cloud database. There is no trained
language model and no general conversational understanding.

### Open and use

- `/intelligence/`: scan all saved document types, a type, or selected scanned
  items. Inspect evidence, severity, rule, recommendation and coverage. Ignore,
  resolve or reopen a finding. Manual resolution records a decision; it does
  not claim the source was repaired. Decisions expire when content changes.
- `/intelligence/ask/`: use predefined workspace commands. Examples: “Find
  duplicate documents”, “Check my CV”, “Analyze my latest dataset”, “Show my
  largest documents”, “Show documents created recently”, “Find all my resumes”,
  “Clean my dataset”, “Generate a summary report for my dataset”, “Find
  incomplete documents”, “Organize my workspace”, “Create a chart from my
  dataset”. Quote an exact title or use `id:record-id`. Multiple matches require
  explicit selection. “Review it” can use the record selected in this session.
  Unsupported requests (including comparing two datasets) explain the limit.
- `/intelligence/automations/`: search seven recipe cards, scan to discover
  saved items, choose an item and analyze. Changing options invalidates the
  preview. Data-changing actions require a preview and a confirmation dialog.

The navigation registry also supplies the command palette. Dashboard has an
Intelligence quick start. Every My Documents menu has a contextual review
action passing its actual kind and ID, validated again before review.

### Reviews

Resume review calls `analyzeResume`: actual contact/section/entry/date/bullet
checks and completion guidance. The existing score is rounded completed
checks / six × 100, minus 12 per error and 5 per warning, clamped to 0–100.
It is a completeness heuristic, not an ATS or hiring prediction.

Writer and prose notes check consecutive words, large whitespace runs,
repeated paragraphs and short/empty text. Writer also checks empty headings
and skipped heading levels. Prose editing rules skip code notes and tool
snippets. No general grammar/spelling or template-specific expected sections
are claimed. Banners receive visible-layer checks and structural matching;
there is no OCR or image similarity analysis.

Dataset review reuses existing column profiling, saved types, duplicate
grouping, IQR outliers, headline statistics and chart recommendations. It
does not silently coerce or repair content. Duplicate column names are
already rejected by the saved dataset schema. Workbook review reuses the
Sheets formula Engine and identifies errors in populated cells and identical
sparse rows. Unsupported imported formulas are explicitly not recalculated.
Missing cells, totals, date interpretation and distributions need a selected
table/header range and are marked not checked for workbooks.

“Matching normalized content” requires equal complete normalized content,
separately from hashes. Matching titles never establish duplication. For
prose, normalization uses Unicode NFKC, lowercase and whitespace collapse;
formatting differences can remain. Similarity uses token-set Jaccard >=85%
with at least 20 distinct tokens each. Approximate matching is limited to
prose notes, resumes and Writer documents. No automatic deletion is offered.

### Recipes and actions

| Recipe | Actual behavior |
| --- | --- |
| Resume Health Check | Existing resume quality/completeness report and editor link |
| Clean My Dataset | Preview whitespace normalization, duplicate removal and empty-row removal; approve a validated separate copy |
| Spreadsheet Audit | Real formula/error review with coverage limits |
| Document Organizer | Suggest type/title/creation-date names and create one approved renamed copy at a time |
| Workspace Cleanup | Read-only workspace findings; no bulk deletion |
| Business Data Report | Dataset profile, calculated statistics and chart suggestions; downloadable JSON review |
| Document Completeness Audit | Supported completeness rules across saved records; not checked disclosures |

Clean My Dataset preserves missing cells, refuses unresolved type errors,
and uses existing pipeline semantics (including normalized, case-insensitive
duplicate keys). Keeping the original is the recovery strategy. There is no
automatic rollback/deletion button; new copies can be removed through the
existing My Documents confirmation flow. Organizer suggestions use metadata,
not semantic understanding, and do not silently rename existing documents.
Charts open in the existing Data Import chart builder rather than creating
a second chart implementation. Report exports are local JSON.

### Performance, storage and privacy

Scans enumerate store keys and load records sequentially. Each review runs in
a cancellable worker with a 15-second budget. Progress counts actual processed
records. A scan checks at most 500 records and retains up to 1,500 findings.
Similarity compares the first 100 reviewed records; per-record comparison
content is limited to 200,000 characters and 2,000 distinct tokens. Exact
matching is skipped if full content exceeds the comparison budget. A bounded
40-entry session cache uses full-record fingerprints plus the day to avoid
repeated unchanged reviews. Rebuild analysis clears this cache; source records
remain authoritative. No persisted duplicate-content index is needed.

Dataset profiling inspects the first 10,000 rows/50 columns. Workbook audits
inspect at most 10,000 populated cells. Each report discloses omitted checks.
One-click cleaning is limited to 10,000 rows/50 columns. For larger datasets,
use the existing Data Import workflow. Storage estimates are browser estimates,
not exact record sizes. “Largest” uses approximate serialized UTF-16 bytes.
“Recent” means created in the last 30 days. “Latest” uses modification time.
Document usage is not inferred from modification time.

IndexedDB v5 adds only the `intelligence` store. Existing document stores and
schemas are unchanged. Scanning uses existing repository validators without
the normal migration/quarantine side effects; invalid source records remain
untouched and are reported as not checked. Open My Documents for the existing
recovery flow. Intelligence state is Zod-validated, version 1, with at most 20
scan reports, 50 conversations and 50 automation executions. Older/newer or
damaged state is never silently overwritten; download recovery before using
the explicitly confirmed reset. Storage fallback is disclosed as temporary.
Quota/save errors are displayed; a successfully created copy is not described
as failed merely because history could not be saved.

Evidence and reports may include private names, snippets and values. No
network request transmits them. Downloads leave the browser only when the
user chooses to share them. Existing workspace backups still protect source
documents; Intelligence reports/history are separate derived activity and
are not included in existing document backups. Export reports when needed.
Clear-all-data also clears Intelligence history. History updates are serialized
within a tab; simultaneous activity from multiple tabs may overwrite derived
history, without altering source documents. No scheduling/background work runs
after closing the page. Offline processing works once assets are loaded;
offline cold-start caching is not promised.

### Verification

Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`,
`npm run test:e2e` and `npm run test:mutation`. New focused tests:

- `tests/unit/intelligence.test.ts`
- `tests/integration/intelligence-services.test.ts`
- `tests/integration/intelligence-regression.test.ts`
- `tests/integration/intelligence-ui.test.tsx`
- `tests/e2e/intelligence.spec.ts`

`npx tsx scripts/intelligence-performance.mts` measures the pure reviewer on a
10,000-row / 12-column fixture. The observed domain run on this machine took
1,220 ms; this is a Node measurement under concurrent QA load, not a promise
about every browser/device. Browser reviews use workers to keep UI responsive.

The default mutation script targets existing note/calculator/generator code;
it does not establish mutation coverage of Intelligence. Actual results and
remaining limitations are recorded in the implementation report. No existing
thresholds or assertions are reduced for this feature.


## Smart Pattern Discovery

Open Smart Data Import & Insights, import a dataset, then choose Analyse and
click **Discover patterns**. Use the existing segment selector to focus on a
group; changing the segment clears the previous discovery results. Download
the JSON pattern report to retain findings, calculation details and preview
points. Discovery runs on demand entirely in the browser, without an API key,
LLM, remote request or new dependency.

The scan compares the first eight numeric measure columns (excluding IDs,
names and contact fields). It uses all view rows up to 10,000, otherwise an
evenly spaced deterministic sample. Each pair needs at least 12 finite numeric
pairs and 50% coverage of the sampled rows. Numeric strings are not coerced.
Pearson correlations with absolute magnitude at least 0.70 are ranked, with
the strongest six shown. Scatter previews contain at most 120 evenly spaced
paired observations; the coefficient uses every valid pair in the scan.

Values are scaled before online covariance accumulation to avoid overflow
with extreme finite inputs. Constant columns and undefined correlations are
skipped. Data is never mutated. Work is bounded to 28 pairs and 10,000 rows
to keep the interactive scan small.

These are exploratory associations, not predictions or significance tests.
There is no multiple-comparison correction. Sampling, outliers, shared trends
and selection effects can produce misleading associations. The interface and
downloaded report explain these limits. Reports include column names and
preview values from the current view.

Verification coverage is in `tests/unit/data-patterns.test.ts` and
`tests/integration/pattern-discovery.test.tsx`, including positive/inverse
relationships, sparse and invalid inputs, constants, numeric extremes,
excluded roles, work limits, export and segment invalidation.


## Development instructions

Read the version-matched Next.js guides before changing application code. The supported `agentRules: false` option prevents Next.js from recreating a third project Markdown file. The former agent-file instructions are retained here:

### This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

Automatic agent-file generation is disabled with `agentRules: false`; version-matched Next.js documentation remains authoritative. These development instructions are maintained in this file.

<!-- BEGIN:TOOLNEST-CATALOG -->
## Full catalog

> Generated from the source registries by `npm run docs:catalog`. Do not edit by hand.

**113 tools** in 7 categories · **43 resume templates** · **20 invoice templates** · **523 design studio templates** · **29 banner templates** · **26 canvas sizes**

Everything runs in the browser. Nothing is uploaded.

### Contents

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
- [Invoice templates](#invoice-templates)
- [Design studio templates](#design-studio-templates)
- [Notepad & Code editor](#notepad--code-editor)
- [Smart Data Import & Insights](#smart-data-import--insights)
- [Sheets](#sheets)
- [Writer](#writer)
- [Toolnest Intelligence](#toolnest-intelligence)

### Product areas

| Area | What it is for | Start here |
| --- | --- | --- |
| **Career** | A structured resume builder with 40+ original templates, live pagination, quality checks and PDF export. | Resume builder `/resume/?new=1`<br>Template gallery `/resume/templates/`<br>Resume → LinkedIn banner `/banners/?from=resume` |
| **Developer** | JSON, YAML, TypeScript, regex, JWT, cron, hashes, UUIDs and more, with real parsers instead of fragile regex. | JSON Formatter `/tools/json/json-formatter/`<br>Regex Tester `/tools/developer/regex-tester/`<br>JSON to TypeScript `/tools/json/json-to-typescript/` |
| **Writing** | Case conversion, word counts, diffs, Markdown conversion and a cleaner for text pasted from PDFs and Word. | Word Counter `/tools/text/word-counter/`<br>Text Compare `/tools/text/text-diff/`<br>Text Cleaner `/tools/text/text-cleaner/` |
| **Design** | Banner Studio with 25+ editable templates, plus image compression, cropping, favicons, QR codes and palettes. | Banner Studio `/banners/`<br>Image Compressor `/tools/image/image-compressor/`<br>Favicon Generator `/tools/image/favicon-generator/` |
| **PDF & Files** | Convert PDF, Word, Excel and CSV files, extract PDF tables, and merge, split, optimise and watermark PDFs. | Writer `/writer/`<br>Sheets `/sheets/`<br>Excel & CSV import `/data-import/`<br>PDF to Word `/tools/pdf/pdf-to-docx/`<br>Merge PDFs `/tools/pdf/pdf-merge/`<br>Excel to CSV `/tools/pdf/xlsx-to-csv/` |
| **Everyday** | Percentages, loans, dates, units, time zones, a Pomodoro timer and Markdown notes for daily work. | Notepad & code editor `/notes/`<br>Unit Converter `/tools/productivity/unit-converter/`<br>Pomodoro Timer `/tools/productivity/pomodoro-timer/` |

### Tools

Each tool lives at `/tools/<category>/<slug>/`. 🆕 = added in the current release, ⭐ = popular. A tool may also appear in other categories ("Also in").

#### Text & Writing

Change case, clean up pasted text, count words, compare drafts and convert Markdown, instantly in your browser.

| # | Tool | What it does | Page | Also in |
| --- | --- | --- | --- | --- |
| 1 | **Case Converter** ⭐ | Convert text between 18 case styles (UPPER, lower, Title, Sentence, camelCase, snake_case, kebab-case and more), then keep editing the result with undo, clean-up and find & replace. | `/tools/text/case-converter/` | — |
| 2 | **Word & Character Counter** ⭐ | Count characters, words, sentences, lines and paragraphs, with reading time and top words. | `/tools/text/word-counter/` | — |
| 3 | **Text Compare & Diff** ⭐ | Compare two texts line by line, word by word or character by character, side by side or unified, with similarity, statistics and a downloadable report. | `/tools/text/text-diff/` | Developer |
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

#### JSON & Data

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
| 12 | **JSON Schema Validator** | Validate JSON data against JSON Schema draft-07 with common format checks. | `/tools/json/json-schema-validator/` | — |
| 13 | **JSON Escape / Unescape** | Escape text into a JSON string literal or unescape it back. | `/tools/json/json-escape/` | — |
| 14 | **JSON Array ↔ Object** | Turn arrays into keyed objects, objects into entry arrays, and more. | `/tools/json/json-array-object/` | — |
| 15 | **JSON to TypeScript** 🆕 | Generate TypeScript interfaces or types from a JSON sample, with optional and nullable fields inferred. | `/tools/json/json-to-typescript/` | Developer |

#### HTML & CSS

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

#### Developer Tools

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

#### PDF & Files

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

#### Image & Design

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

#### Everyday Calculators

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

### Resume templates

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

#### Template categories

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

### Banner templates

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

### Banner sizes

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
| Business card (3.5 × 2 in) | Print | 1050 × 600 | Standard US/Pakistan size. Keep text inside the dashed safe area. |
| Business card (85 × 55 mm) | Print | 1004 × 650 | Standard European size. |
| Business card, vertical (2 × 3.5 in) | Print | 600 × 1050 | Print safe area (3 mm) |
| Invitation card (5 × 7 in) | Print | 1500 × 2100 | The classic wedding and Nikkah invitation size. |
| Invitation card (A5) | Print | 1748 × 2480 | Print safe area (3 mm) |
| Square invitation (5.5 in) | Print | 1650 × 1650 | Print safe area (3 mm) |
| Save the date / greeting (4 × 6 in) | Print | 1200 × 1800 | Print safe area (3 mm) |
| Digital invitation (WhatsApp, phone) | Digital | 1080 × 1920 | Sized for sharing on WhatsApp and Instagram stories. |
| Certificate (A4 landscape) | Print | 3508 × 2480 | Print at 100% on A4. Keep text inside the safe area. |
| Certificate (US Letter landscape) | Print | 3300 × 2550 | Print safe area (3 mm) |
| Menu (A4) | Print | 2480 × 3508 | Print safe area (3 mm) |
| Menu (DL, tall) | Print | 1169 × 2480 | Slim table menu, 3 per A4 sheet. |
| Digital menu board (TV, 1080p) | Digital | 1920 × 1080 | For screens above the counter. |
| Poster / flyer (A4) | Print | 2480 × 3508 | Print safe area (3 mm) |
| Poster (18 × 24 in) | Print | 2700 × 3600 | 150 DPI, sized for large prints viewed from a distance. |

### Invoice templates

20 templates at `/invoices/`, in 5 styles. Every template supports invoices, quotations, receipts and proforma invoices, any brand colour, a logo, a signature and a payment QR.

| Template | Style | Description |
| --- | --- | --- |
| **Modern** | Modern | Accent band and soft summary panel |
| **Classic** | Professional | Serif, double rule, timeless |
| **Minimal** | Minimal | Quiet, airy and monochrome |
| **Bold** | Bold | Full-colour statement header |
| **Executive** | Elegant | Letterhead with Playfair headings |
| **Corporate** | Professional | Brand stripes and boxed totals |
| **Sidebar** | Modern | Coloured side panel with your details |
| **Studio** | Minimal | Centred logo, gallery-like calm |
| **Geometric** | Modern | Layered corner shapes, striped rows |
| **Split** | Bold | Half-and-half header with amount due |
| **Aurora** | Modern | Soft gradient wash, rounded cards |
| **Midnight** | Bold | Dark header with glowing accent |
| **Luxe** | Elegant | Gold frame and display serif |
| **Developer** | Minimal | Monospace, precise and technical |
| **Swiss** | Bold | Huge type, grid and accent rule |
| **Ledger** | Professional | Accountant-style gridded table |
| **Retail** | Professional | Shop-friendly band and striped rows |
| **Fresh** | Modern | Friendly rounded layout, cards |
| **Heritage** | Elegant | Framed serif page with ruled lines |
| **Contractor** | Bold | Stripes, strong table and dark total |

### Design studio templates

523 templates built on the Banner Studio canvas engine, so every layer stays editable after the quick-fill step. Each opens with realistic sample content.

| Category | Studio | Templates | Occasions |
| --- | --- | --- | --- |
| **Business cards** | `/cards/` | 66 | Landscape (55), Vertical (5) |
| **Wedding & Shaadi** | `/cards/` | 129 | Nikkah (27), Barat (21), Shaadi (21), Walima (21), Dholki (6), Engagement (6), Mehndi (6), Reception (6), Save the Date (6) |
| **Eid & Ramadan** | `/cards/` | 54 | Eid ul Adha (7), Eid ul Fitr (7), Iftar (7), Ramadan (7), Aqiqah (6), Hajj Mubarak (6), Milad (6), Quran Khwani (6) |
| **Birthdays** | `/cards/` | 56 | 18th Birthday (6), 1st Birthday (6), 21st Birthday (6), Birthday Party (6), Sweet 16 (6), 30th Birthday (5), 40th Birthday (5), 50th Birthday (5), Kids Party (5), Surprise Party (5) |
| **Celebrations** | `/cards/` | 54 | Baby Shower (6), Gender Reveal (6), Anniversary (5), Bridal Shower (5), Dinner Invitation (5), Farewell (5), Graduation (5), Housewarming (5), Retirement (5), Thank You (5) |
| **Certificates** | `/certificates/` | 48 | Achievement (6), Appreciation (6), Course Completion (6), Employee of the Month (5), Excellence Award (5), Internship (5), Participation (5), Professional Training (5), Workshop (5) |
| **Restaurant menus** | `/menus/` | 36 | BBQ & Grill (6), Café (6), Chinese (6), Desi (6), Desserts (6), Pizza (6) |
| **Social posts** | `/marketing/` | 40 | Black Friday (4), Course Launch (4), Eid Sale (4), Event (4), Grand Opening (4), Hiring (4), New Arrival (4), Restaurant Deal (4), Sale (4), Webinar (4) |
| **Posters & flyers** | `/marketing/` | 40 | Black Friday (4), Course Launch (4), Eid Sale (4), Event (4), Grand Opening (4), Hiring (4), New Arrival (4), Restaurant Deal (4), Sale (4), Webinar (4) |

<details><summary><strong>Business cards</strong> (66)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Luxe Noir | — | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate | — | Business card (3.5 × 2 in) (1050×600) | — |
| Paper Minimal | — | Business card (85 × 55 mm) (1004×650) | — |
| Neon Gradient | — | Business card (3.5 × 2 in) (1050×600) | — |
| Emerald QR | — | Business card (3.5 × 2 in) (1050×600) | — |
| Vertical Mono | — | Business card, vertical (2 × 3.5 in) (600×1050) | — |
| Noir Gold Edge | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Slate Orange Side Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Rose Gold Editorial | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Neon Violet Centre Stage | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Charcoal Lime Scan Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Logo Centre | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Burgundy Cream Footer Stripe | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Sky Fresh Orb | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Emerald Mint Tech Grid | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Navy Silver Classic Border | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Paper & Ink Split Block | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Teal Coral Vertical | Vertical | Business card, vertical (2 × 3.5 in) (600×1050) | — |
| Neon Violet Edge | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Charcoal Lime Side Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Editorial | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Burgundy Cream Centre Stage | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Sky Fresh Scan Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Emerald Mint Logo Centre | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Navy Silver Footer Stripe | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Paper & Ink Orb | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Teal Coral Tech Grid | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Noir Gold Classic Border | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Slate Orange Split Block | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Rose Gold Vertical | Vertical | Business card, vertical (2 × 3.5 in) (600×1050) | — |
| Burgundy Cream Edge | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Sky Fresh Side Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Emerald Mint Editorial | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Navy Silver Centre Stage | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Paper & Ink Scan Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Teal Coral Logo Centre | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Noir Gold Footer Stripe | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Slate Orange Orb | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Rose Gold Tech Grid | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Neon Violet Classic Border | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Charcoal Lime Split Block | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Vertical | Vertical | Business card, vertical (2 × 3.5 in) (600×1050) | — |
| Navy Silver Edge | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Paper & Ink Side Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Teal Coral Editorial | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Noir Gold Centre Stage | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Slate Orange Scan Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Rose Gold Logo Centre | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Neon Violet Footer Stripe | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Charcoal Lime Orb | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Tech Grid | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Burgundy Cream Classic Border | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Sky Fresh Split Block | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Emerald Mint Vertical | Vertical | Business card, vertical (2 × 3.5 in) (600×1050) | — |
| Noir Gold Side Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Noir Gold Editorial | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Noir Gold Scan Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Noir Gold Logo Centre | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Noir Gold Orb | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Noir Gold Tech Grid | Landscape | Business card (85 × 55 mm) (1004×650) | — |
| Noir Gold Split Block | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Noir Gold Vertical | Vertical | Business card, vertical (2 × 3.5 in) (600×1050) | — |
| Corporate Blue Edge | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Side Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Centre Stage | Landscape | Business card (3.5 × 2 in) (1050×600) | — |
| Corporate Blue Scan Panel | Landscape | Business card (3.5 × 2 in) (1050×600) | — |

</details>

<details><summary><strong>Wedding & Shaadi</strong> (129)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Ivory Gold Rose Border Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Floral Palace | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Nikah Classic | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Rose Arch Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Palace Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Rose Border Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Floral Palace | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Nikah Classic | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Rose Arch Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Palace Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Rose Border Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Floral Palace | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Nikah Classic | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Rose Arch Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Palace Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Rose Border Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Floral Palace | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Nikah Classic | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Rose Arch Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Palace Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Rose Border Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Floral Palace | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Nikah Classic | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Rose Arch Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Palace Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Rose Border Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Floral Palace | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Nikah Classic | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Rose Arch Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Palace Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Rose Border Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Floral Palace | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Nikah Classic | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Rose Arch Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Palace Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Rose Border Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Floral Palace | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Nikah Classic | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Rose Arch Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Palace Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Rose Border Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Floral Palace | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Nikah Classic | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Rose Arch Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Palace Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Rose Border Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Floral Palace | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Nikah Classic | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Rose Arch Nikah | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Palace Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Rose Border Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Floral Palace | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Nikah Classic | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Rose Arch Nikah | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Palace Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Rose Border Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Floral Palace | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Nikah Classic | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Rose Arch Nikah | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Palace Nikah | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Nikkah Emerald | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Nikkah Ivory | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Shaadi | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Floral Blush | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Mehndi Marigold | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Walima Navy | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Modern Minimal | — | Invitation card (A5) (1748×2480) | — |
| Save the Date | — | Save the date / greeting (4 × 6 in) (1200×1800) | — |
| Nikkah for WhatsApp | — | Digital invitation (WhatsApp, phone) (1080×1920) | — |
| Ivory Gold Mihrab | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Rose Garden | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Floral Garland | Mehndi | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Royal Drapes | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Floral Arch | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Mughal Frame | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Portrait Garland | Engagement | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Watercolour | Save the Date | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Eucalyptus | Dholki | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Night Skyline | Reception | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Cameo Roses | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Mihrab | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Rose Garden | Mehndi | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Floral Garland | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Royal Drapes | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Floral Arch | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Mughal Frame | Engagement | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Portrait Garland | Save the Date | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Watercolour | Dholki | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Eucalyptus | Reception | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Night Skyline | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Cameo Roses | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Mihrab | Mehndi | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Rose Garden | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Floral Garland | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Royal Drapes | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Floral Arch | Engagement | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Mughal Frame | Save the Date | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Portrait Garland | Dholki | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Watercolour | Reception | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Eucalyptus | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Night Skyline | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Cameo Roses | Mehndi | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Mihrab | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Plum Rose Garden | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Floral Garland | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Royal Drapes | Engagement | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Floral Arch | Save the Date | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Mughal Frame | Dholki | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Portrait Garland | Reception | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Watercolour | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Eucalyptus | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Night Skyline | Mehndi | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Cameo Roses | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Lilac Silver Mihrab | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Peach Terracotta Rose Garden | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Floral Garland | Engagement | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Royal Drapes | Save the Date | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Floral Arch | Dholki | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Mughal Frame | Reception | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Portrait Garland | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Gold Watercolour | Shaadi | Invitation card (5 × 7 in) (1500×2100) | — |
| Burgundy Rose Eucalyptus | Mehndi | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Velvet Night Skyline | Barat | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Navy Cameo Roses | Walima | Invitation card (5 × 7 in) (1500×2100) | — |
| Blush Rose Mihrab | Nikkah | Invitation card (5 × 7 in) (1500×2100) | — |
| Champagne Rose Garden | Engagement | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Gold Floral Garland | Save the Date | Invitation card (5 × 7 in) (1500×2100) | — |
| Sage Cream Royal Drapes | Dholki | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Gold Floral Arch | Reception | Invitation card (5 × 7 in) (1500×2100) | — |

</details>

<details><summary><strong>Eid & Ramadan</strong> (54)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Eid Mubarak | — | Square invitation (5.5 in) (1650×1650) | — |
| Iftar Invitation | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Gold Lantern Night | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Navy Silver Masjid Skyline | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Royal Purple Mihrab | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Desert Sand Golden Mandala | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |
| Ivory Arabesque Glow | Aqiqah | Invitation card (5 × 7 in) (1500×2100) | — |
| Teal Night Floral Arabesque | Quran Khwani | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Gold Geometric | Milad | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Gold Lantern Night | Hajj Mubarak | Square invitation (5.5 in) (1650×1650) | — |
| Emerald Masjid Masjid Skyline | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Midnight Gold Mihrab | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Navy Silver Golden Mandala | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Purple Glow | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |
| Desert Sand Floral Arabesque | Aqiqah | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Arabesque Geometric | Quran Khwani | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Arabesque Lantern Night | Milad | Invitation card (5 × 7 in) (1500×2100) | — |
| Teal Night Masjid Skyline | Hajj Mubarak | Square invitation (5.5 in) (1650×1650) | — |
| Maroon Gold Mihrab | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Emerald Masjid Golden Mandala | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Midnight Gold Glow | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Navy Silver Floral Arabesque | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |
| Royal Purple Geometric | Aqiqah | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Purple Lantern Night | Quran Khwani | Invitation card (5 × 7 in) (1500×2100) | — |
| Desert Sand Masjid Skyline | Milad | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Arabesque Mihrab | Hajj Mubarak | Square invitation (5.5 in) (1650×1650) | — |
| Teal Night Golden Mandala | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Maroon Gold Glow | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Emerald Masjid Floral Arabesque | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Gold Geometric | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |
| Midnight Gold Masjid Skyline | Aqiqah | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Gold Golden Mandala | Quran Khwani | Invitation card (5 × 7 in) (1500×2100) | — |
| Midnight Gold Floral Arabesque | Milad | Invitation card (5 × 7 in) (1500×2100) | — |
| Teal Night Lantern Night | Hajj Mubarak | Square invitation (5.5 in) (1650×1650) | — |
| Teal Night Mihrab | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Teal Night Glow | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Teal Night Geometric | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Purple Masjid Skyline | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |
| Royal Purple Golden Mandala | Aqiqah | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Purple Floral Arabesque | Quran Khwani | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Masjid Lantern Night | Milad | Invitation card (5 × 7 in) (1500×2100) | — |
| Emerald Masjid Mihrab | Hajj Mubarak | Square invitation (5.5 in) (1650×1650) | — |
| Emerald Masjid Glow | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Emerald Masjid Geometric | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Ivory Arabesque Masjid Skyline | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Ivory Arabesque Golden Mandala | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |
| Ivory Arabesque Floral Arabesque | Aqiqah | Invitation card (5 × 7 in) (1500×2100) | — |
| Navy Silver Lantern Night | Quran Khwani | Invitation card (5 × 7 in) (1500×2100) | — |
| Navy Silver Mihrab | Milad | Invitation card (5 × 7 in) (1500×2100) | — |
| Navy Silver Glow | Hajj Mubarak | Square invitation (5.5 in) (1650×1650) | — |
| Navy Silver Geometric | Eid ul Fitr | Square invitation (5.5 in) (1650×1650) | — |
| Maroon Gold Masjid Skyline | Ramadan | Square invitation (5.5 in) (1650×1650) | — |
| Maroon Gold Golden Mandala | Iftar | Invitation card (5 × 7 in) (1500×2100) | — |
| Maroon Gold Floral Arabesque | Eid ul Adha | Square invitation (5.5 in) (1650×1650) | — |

</details>

<details><summary><strong>Birthdays</strong> (56)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Birthday Confetti | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Confetti | Birthday Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Fresh Balloon Bunch | 1st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Glam Bokeh | Sweet 16 | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Fresh Sparkle | 18th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Bunting | 21st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Fresh Blooms | 30th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Photo Party | 40th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rose Gold Confetti | 50th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Balloon Bunch | Kids Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Rose Gold Glam Bokeh | Surprise Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Sparkle | Birthday Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Rose Gold Bunting | 1st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Blooms | Sweet 16 | Invitation card (5 × 7 in) (1500×2100) | — |
| Rose Gold Photo Party | 18th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Sunset Glow Confetti | 21st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Balloon Bunch | 30th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Sunset Glow Glam Bokeh | 40th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Sparkle | 50th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Sunset Glow Bunting | Kids Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Blooms | Surprise Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Sunset Glow Photo Party | Birthday Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Confetti | 1st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Navy Balloon Bunch | Sweet 16 | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Glam Bokeh | 18th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Navy Sparkle | 21st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Bunting | 30th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Royal Navy Blooms | 40th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Photo Party | 50th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Confetti | Kids Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Primary Play Balloon Bunch | Surprise Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Glam Bokeh | Birthday Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Primary Play Sparkle | 1st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Bunting | Sweet 16 | Invitation card (5 × 7 in) (1500×2100) | — |
| Primary Play Blooms | 18th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Photo Party | 21st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Balloon Bunch | 30th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Sparkle | 40th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Candy Pink Blooms | 50th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Confetti | Kids Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Glam Bokeh | Surprise Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Bunting | Birthday Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Ocean Blue Photo Party | 1st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Balloon Bunch | Sweet 16 | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Sparkle | 18th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Gold Noir Blooms | 21st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Confetti | 30th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Glam Bokeh | 40th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Bunting | 50th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Rainbow Pop Photo Party | Kids Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Balloon Bunch | Surprise Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Sparkle | Birthday Party | Invitation card (5 × 7 in) (1500×2100) | — |
| Lavender Dream Blooms | 1st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Fresh Confetti | Sweet 16 | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Fresh Glam Bokeh | 18th Birthday | Invitation card (5 × 7 in) (1500×2100) | — |
| Mint Fresh Bunting | 21st Birthday | Invitation card (5 × 7 in) (1500×2100) | — |

</details>

<details><summary><strong>Celebrations</strong> (54)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Baby Shower | — | Invitation card (5 × 7 in) (1500×2100) | — |
| Thank You | — | Square invitation (5.5 in) (1650×1650) | — |
| Powder Blue Botanical | Baby Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Classic Ink Roses | Gender Reveal | Invitation card (5 × 7 in) (1500×2100) | — |
| Lemon Sorbet Watercolour | Anniversary | Invitation card (5 × 7 in) (1500×2100) | — |
| Forest Gold Eucalyptus | Graduation | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Garland | Thank You | Square invitation (5.5 in) (1650×1650) | — |
| Petal Pink Sparkle | Housewarming | Invitation card (5 × 7 in) (1500×2100) | — |
| Terracotta Portrait | Bridal Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Terracotta Botanical | Dinner Invitation | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Roses | Retirement | Invitation card (5 × 7 in) (1500×2100) | — |
| Powder Blue Watercolour | Farewell | Invitation card (5 × 7 in) (1500×2100) | — |
| Classic Ink Eucalyptus | Baby Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Lemon Sorbet Garland | Gender Reveal | Invitation card (5 × 7 in) (1500×2100) | — |
| Forest Gold Sparkle | Anniversary | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Portrait | Graduation | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Botanical | Thank You | Square invitation (5.5 in) (1650×1650) | — |
| Petal Pink Roses | Housewarming | Invitation card (5 × 7 in) (1500×2100) | — |
| Terracotta Watercolour | Bridal Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Eucalyptus | Dinner Invitation | Invitation card (5 × 7 in) (1500×2100) | — |
| Powder Blue Garland | Retirement | Invitation card (5 × 7 in) (1500×2100) | — |
| Classic Ink Sparkle | Farewell | Invitation card (5 × 7 in) (1500×2100) | — |
| Lemon Sorbet Portrait | Baby Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Lemon Sorbet Botanical | Gender Reveal | Invitation card (5 × 7 in) (1500×2100) | — |
| Forest Gold Roses | Anniversary | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Watercolour | Graduation | Invitation card (5 × 7 in) (1500×2100) | — |
| Petal Pink Eucalyptus | Thank You | Square invitation (5.5 in) (1650×1650) | — |
| Terracotta Garland | Housewarming | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Sparkle | Bridal Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Powder Blue Portrait | Dinner Invitation | Invitation card (5 × 7 in) (1500×2100) | — |
| Powder Blue Roses | Retirement | Invitation card (5 × 7 in) (1500×2100) | — |
| Powder Blue Eucalyptus | Farewell | Invitation card (5 × 7 in) (1500×2100) | — |
| Powder Blue Sparkle | Baby Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Petal Pink Botanical | Gender Reveal | Invitation card (5 × 7 in) (1500×2100) | — |
| Petal Pink Watercolour | Anniversary | Invitation card (5 × 7 in) (1500×2100) | — |
| Petal Pink Garland | Graduation | Invitation card (5 × 7 in) (1500×2100) | — |
| Petal Pink Portrait | Thank You | Square invitation (5.5 in) (1650×1650) | — |
| Lemon Sorbet Roses | Housewarming | Invitation card (5 × 7 in) (1500×2100) | — |
| Lemon Sorbet Eucalyptus | Bridal Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Lemon Sorbet Sparkle | Dinner Invitation | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Botanical | Retirement | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Watercolour | Farewell | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Garland | Baby Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Sage Portrait | Gender Reveal | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Roses | Anniversary | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Eucalyptus | Graduation | Invitation card (5 × 7 in) (1500×2100) | — |
| Soft Lilac Sparkle | Thank You | Square invitation (5.5 in) (1650×1650) | — |
| Classic Ink Botanical | Housewarming | Invitation card (5 × 7 in) (1500×2100) | — |
| Classic Ink Watercolour | Bridal Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Classic Ink Garland | Dinner Invitation | Invitation card (5 × 7 in) (1500×2100) | — |
| Classic Ink Portrait | Retirement | Invitation card (5 × 7 in) (1500×2100) | — |
| Terracotta Roses | Farewell | Invitation card (5 × 7 in) (1500×2100) | — |
| Terracotta Eucalyptus | Baby Shower | Invitation card (5 × 7 in) (1500×2100) | — |
| Terracotta Sparkle | Gender Reveal | Invitation card (5 × 7 in) (1500×2100) | — |

</details>

<details><summary><strong>Certificates</strong> (48)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Navy Gold Heritage | Course Completion | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Laurel Honour | Achievement | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Corporate Bands | Appreciation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Tech Certification | Professional Training | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Royal Blue Minimal | Excellence Award | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Emerald Gold Academic | Internship | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Purple Tech Gold Award | Employee of the Month | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Classic Black Geometric | Workshop | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Navy Gold Ribbon Banner | Participation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Course Completion | Course Completion | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Heritage | Achievement | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Laurel Honour | Appreciation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Corporate Bands | Professional Training | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Royal Blue Tech Certification | Excellence Award | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Emerald Gold Minimal | Internship | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Purple Tech Academic | Employee of the Month | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Classic Black Gold Award | Workshop | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Navy Gold Geometric | Participation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Ribbon Banner | Course Completion | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Course Completion | Achievement | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Heritage | Appreciation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Laurel Honour | Professional Training | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Royal Blue Corporate Bands | Excellence Award | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Emerald Gold Tech Certification | Internship | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Purple Tech Minimal | Employee of the Month | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Classic Black Academic | Workshop | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Navy Gold Gold Award | Participation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Geometric | Course Completion | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Ribbon Banner | Achievement | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Course Completion | Appreciation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Heritage | Professional Training | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Royal Blue Laurel Honour | Excellence Award | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Emerald Gold Corporate Bands | Internship | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Purple Tech Tech Certification | Employee of the Month | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Classic Black Minimal | Workshop | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Navy Gold Academic | Participation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Gold Award | Course Completion | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Geometric | Achievement | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Ribbon Banner | Appreciation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Royal Blue Course Completion | Professional Training | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Royal Blue Heritage | Excellence Award | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Emerald Gold Laurel Honour | Internship | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Purple Tech Corporate Bands | Employee of the Month | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Classic Black Tech Certification | Workshop | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Navy Gold Minimal | Participation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Teal Modern Academic | Course Completion | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Burgundy Gold Award | Achievement | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |
| Charcoal Orange Geometric | Appreciation | Certificate (A4 landscape) (3508×2480) | Certificate (US Letter landscape) (3300×2550) |

</details>

<details><summary><strong>Restaurant menus</strong> (36)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Saffron Classic | Desi | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Cherry Chalk Board | Café | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Coastal Modern Blocks | Pizza | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Olive Garden Botanical | BBQ & Grill | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Chalkboard Bistro | Chinese | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Noir Gold Street Food | Desserts | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Olive Garden Classic | Desi | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Chalkboard Chalk Board | Café | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Noir Gold Modern Blocks | Pizza | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Saffron Botanical | BBQ & Grill | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Cherry Bistro | Chinese | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Coastal Street Food | Desserts | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Saffron Chalk Board | Desi | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Saffron Modern Blocks | Café | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Saffron Bistro | Pizza | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Saffron Street Food | BBQ & Grill | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Noir Gold Classic | Chinese | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Noir Gold Chalk Board | Desserts | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Noir Gold Botanical | Desi | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Noir Gold Bistro | Café | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Chalkboard Classic | Pizza | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Chalkboard Modern Blocks | BBQ & Grill | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Chalkboard Botanical | Chinese | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Chalkboard Street Food | Desserts | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Olive Garden Chalk Board | Desi | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Olive Garden Modern Blocks | Café | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Olive Garden Bistro | Pizza | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Olive Garden Street Food | BBQ & Grill | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Coastal Classic | Chinese | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Coastal Chalk Board | Desserts | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Coastal Botanical | Desi | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Coastal Bistro | Café | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Cherry Classic | Pizza | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Cherry Modern Blocks | BBQ & Grill | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Cherry Botanical | Chinese | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |
| Cherry Street Food | Desserts | Menu (A4) (2480×3508) | Menu (DL, tall) (1169×2480), Digital menu board (TV, 1080p) (1920×1080) |

</details>

<details><summary><strong>Social posts</strong> (40)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Electric Bold Offer | Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Mono Split Photo | Grand Opening | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Fresh Mint Minimal Type | New Arrival | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Forest Gold Pop Halftone | Restaurant Deal | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Coral Pop Gradient Glow | Event | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Sunshine Event Date | Webinar | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Royal Purple Product Spotlight | Hiring | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Midnight Neon Announcement | Eid Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Midnight Neon Bold Offer | Black Friday | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Electric Split Photo | Course Launch | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Mono Minimal Type | Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Fresh Mint Pop Halftone | Grand Opening | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Forest Gold Gradient Glow | New Arrival | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Coral Pop Event Date | Restaurant Deal | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Sunshine Product Spotlight | Event | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Royal Purple Announcement | Webinar | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Royal Purple Bold Offer | Hiring | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Midnight Neon Split Photo | Eid Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Electric Minimal Type | Black Friday | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Mono Pop Halftone | Course Launch | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Fresh Mint Gradient Glow | Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Forest Gold Event Date | Grand Opening | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Coral Pop Product Spotlight | New Arrival | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Sunshine Announcement | Restaurant Deal | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Sunshine Bold Offer | Event | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Royal Purple Split Photo | Webinar | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Midnight Neon Minimal Type | Hiring | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Electric Pop Halftone | Eid Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Mono Gradient Glow | Black Friday | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Fresh Mint Event Date | Course Launch | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Forest Gold Product Spotlight | Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Coral Pop Announcement | Grand Opening | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Coral Pop Bold Offer | New Arrival | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Sunshine Split Photo | Restaurant Deal | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Royal Purple Minimal Type | Event | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Midnight Neon Pop Halftone | Webinar | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Electric Gradient Glow | Hiring | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Mono Event Date | Eid Sale | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Fresh Mint Product Spotlight | Black Friday | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |
| Forest Gold Announcement | Course Launch | Instagram post (square) (1080×1080) | Instagram post (portrait) (1080×1350), Instagram story (1080×1920) |

</details>

<details><summary><strong>Posters & flyers</strong> (40)</summary>

| Template | Occasion | Default size | Other sizes |
| --- | --- | --- | --- |
| Sunshine Bold Offer | Restaurant Deal | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Royal Purple Split Photo | Event | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Midnight Neon Minimal Type | Webinar | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Electric Pop Halftone | Hiring | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Mono Gradient Glow | Eid Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Fresh Mint Event Date | Black Friday | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Forest Gold Product Spotlight | Course Launch | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Coral Pop Announcement | Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Coral Pop Bold Offer | Grand Opening | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Sunshine Split Photo | New Arrival | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Royal Purple Minimal Type | Restaurant Deal | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Midnight Neon Pop Halftone | Event | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Electric Gradient Glow | Webinar | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Mono Event Date | Hiring | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Fresh Mint Product Spotlight | Eid Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Forest Gold Announcement | Black Friday | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Forest Gold Bold Offer | Course Launch | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Coral Pop Split Photo | Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Sunshine Minimal Type | Grand Opening | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Royal Purple Pop Halftone | New Arrival | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Midnight Neon Gradient Glow | Restaurant Deal | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Electric Event Date | Event | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Mono Product Spotlight | Webinar | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Fresh Mint Announcement | Hiring | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Fresh Mint Bold Offer | Eid Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Forest Gold Split Photo | Black Friday | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Coral Pop Minimal Type | Course Launch | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Sunshine Pop Halftone | Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Royal Purple Gradient Glow | Grand Opening | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Midnight Neon Event Date | New Arrival | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Electric Product Spotlight | Restaurant Deal | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Mono Announcement | Event | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Mono Bold Offer | Webinar | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Fresh Mint Split Photo | Hiring | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Forest Gold Minimal Type | Eid Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Coral Pop Pop Halftone | Black Friday | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Sunshine Gradient Glow | Course Launch | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Royal Purple Event Date | Sale | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Midnight Neon Product Spotlight | Grand Opening | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |
| Electric Announcement | New Arrival | Poster / flyer (A4) (2480×3508) | Poster (18 × 24 in) (2700×3600), Instagram story (1080×1920) |

</details>

### Notepad & Code editor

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

### Smart Data Import & Insights

Open at `/data-import/`. Files are processed on the device; nothing is uploaded.

| Step | What you can do |
| --- | --- |
| 1. Upload | CSV, TSV, XLSX or XLS up to 25 MB / 100,000 rows / 500 columns. Choose the worksheet, header row and CSV separator; see the original rows unchanged. |
| 2. Profile | Rows, columns, empty rows, duplicate rows, missing cells, quality score; per column: detected type, filled %, distinct values, examples, numeric/date ranges and warnings. |
| 3. Map columns | Include/exclude, rename, change type, date order, required, analyse and role; select all/none/recommended; reset. |
| 4. Review & clean | Trim spaces, remove empty rows, duplicates by identical rows or key columns, handle invalid and missing values, fix cells with undo; before/after counts; problems report. |
| 5. Analyse | Group by any column; count, sum, average, min or max; date buckets; histograms; filter; bar, column, line and donut charts with table views. |
| 6. Import | Confirmation summary and explicit consent; saved to My Documents. Export CSV, Excel, JSON and a summary at any time. |

### Sheets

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

### Writer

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

### Toolnest Intelligence

Local workspace reviews at `/intelligence/`, 10 predefined command intents at `/intelligence/ask/`, and 7 recipes at `/intelligence/automations/`. Scans use actual saved records, explain findings and disclose checks not performed. Dataset cleaning and document organization create approved copies; originals stay unchanged. No LLM, remote inference, server or account. See [Intelligence guide](DOCUMENTATION.md#intelligence-guide) for methods, limits and privacy.

| Recipe | Category | Behavior |
| --- | --- | --- |
| **Resume Health Check** | Career | Reuse resume quality checks and completeness guidance. |
| **Clean My Dataset** | Data | Preview selected cleaning rules and save a new copy. Original stays untouched. |
| **Spreadsheet Audit** | Data | Inspect populated cells, formulas and repeated rows locally. |
| **Document Organizer** | Workspace | Suggest names from document type and saved date. Approve a renamed copy per item. |
| **Workspace Cleanup** | Workspace | Read-only review of matching content, empty records and large items. |
| **Business Data Report** | Data | Calculate statistics, profile columns and recommend charts from saved data. |
| **Document Completeness Audit** | Workspace | Run supported completeness rules with explicit coverage limits. |

Supported command examples: `Find duplicate documents`; `Check my resume`; `Show my largest documents`; `Show documents created recently`; `Find all my resumes`; `Clean duplicate records in my dataset`; `Generate a summary report for my dataset`; `Organize my workspace`; `Find incomplete documents`; `Create a chart from my dataset`.

<!-- END:TOOLNEST-CATALOG -->

## Author

Designed and engineered by **Umer Farooq**, full-stack software engineer.

- Portfolio: <https://dev-umerfarooq.vercel.app>
- GitHub: [@umerfarooq8743](https://github.com/umerfarooq8743)
- LinkedIn: [umerfarooq-dev](https://www.linkedin.com/in/umerfarooq-dev)

The credit comes from one source, `src/config/author.ts`, and is rendered into the marketing footer, the home page, the workspace sidebar, page metadata (`author`, `creator`), JSON-LD (`Person`) and `/humans.txt`. Change it there and every mention follows.
