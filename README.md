# Toolnest

**One workspace. Dozens of powerful tools. Endless possibilities.** A private, local-first productivity platform built with Next.js. It combines:

- **Resume Builder**: structured editing, live paginated preview, **43 original templates** (searchable gallery with categories and favourites, optional photo) and PDF export with selectable text.
- **111 browser-based tools** in seven categories: Text & Writing, JSON & Data, HTML & CSS, Developer, **PDF & Files**, Image & Design and **Everyday Calculators**.
- **Notepad & Code**: Markdown notes, plus a **Notepad++-style code editor** (line numbers, syntax highlighting, find & replace, go to line, multi-cursor, line operations, tabs, LF/CRLF).
- **Banner Studio**: a canvas editor with **29 editable templates** for LinkedIn, YouTube, X, Facebook, Instagram and the web, including banners generated from your resume.
- **Writer**: a Word-style document editor with tables, images, page setup, headers/footers and DOCX/PDF/TXT export.
- **Sheets**: a local spreadsheet workspace with formulas, formatting, sorting, filters, charts and CSV/XLSX/PDF import and export.
- **Smart Data Import & Insights**: import CSV and Excel files, profile data quality, choose/rename/retype columns, clean values, get an automatic insights dashboard (Toolnest picks which columns to chart and how, with written findings) and save a tidy dataset.
- **Dashboard** (`/dashboard/`): the workspace home. Quick-start actions, your recent documents, recently used tools, real browser storage usage and the tool categories. It shows only data saved in this browser; a new workspace gets an onboarding state.
- **My Documents**: one library for everything, with full backup and validated import.

📚 **Full catalog:** every tool, resume template, banner template and banner size, with what it does and where to find it, is listed in [docs/CATALOG.md](docs/CATALOG.md). It is generated from the source registries with `npm run docs:catalog`, so it is always complete.

There is **no database, no backend and no account**. Every document is processed and stored in the user's browser.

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
| `npm run docs:catalog` | Regenerates [docs/CATALOG.md](docs/CATALOG.md) from the registries |
| `npm run test:mutation` | Stryker mutation testing (see Testing) |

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

- **Text**: 17 case styles, word counter, diff, find & replace (regex), trim, dedupe, sort, empty lines, reverse, line numbers, prefix/suffix, line endings, tabs/spaces, unique words, slugs, HTML entities, URL encoding, Unicode inspector, lorem ipsum.
- **JSON**: formatter, minifier, validator (line and column errors), viewer, tree explorer, JSON↔CSV, JSON↔YAML, JSONPath (safe, no `eval`), structural diff, JSON Schema (Ajv), escape/unescape, array↔object.
- **HTML & CSS**: HTML/CSS formatters (Prettier), minifiers, sandboxed HTML preview, DOMPurify sanitizer preview, colour converter with WCAG contrast, gradient, box-shadow and flex/grid playgrounds, unit converter, HTML/CSS snippet playground.
- **Developer**: JS/TS formatter, URL, Base64 (UTF-8 safe, files), JWT decoder (decode only, never verifies), UUID v4/v7, hashes (SHA-1/256/384/512, HMAC, legacy MD5), Unix timestamps, time zones, regex tester (Web Worker with a timeout against catastrophic backtracking), Markdown preview, XML, SQL formatter, QR codes.
- **Image & Design**: converter (PNG/JPEG/WebP), compressor, cropper (fixed ratios), resizer, favicon set generator (ICO + PNG), SVG optimiser, SVG → PNG, image→Base64, palette extractor, QR codes, social media size guide that opens Banner Studio at the right size.
- **PDF & Files** (pdf-lib, all local): merge, split/extract/reorder pages, rotate, page numbers, watermark, images → PDF, text → PDF, metadata viewer/editor, CSV viewer & cleaner, plus the **document conversion toolkit** below (PDF ↔ Word, Word → text, text → Word, Excel ↔ CSV, Excel/CSV → PDF, PDF tables → CSV/Excel, lossless PDF optimisation and a file inspector). Password-protected PDFs are rejected with a clear message; there is no OCR.
- **Everyday Calculators**: percentage, discount (stacked + tax), tip & split, loan with amortisation, dates (difference, business days, add/subtract, age), unit and file-size converters, world clock & meeting planner, Pomodoro, stopwatch & countdown, random numbers & picker.
- **Added developer tools**: JSON → TypeScript, password & passphrase generator (unbiased CSPRNG), ULID/Nano ID, cron explainer with next runs, SemVer compare & ranges, URL & query-string editor, HTTP header inspector, `.env` parser, `.gitignore` generator; text tools for HTML ↔ Markdown, Markdown → text, text cleaner and slug → text.

Heavy dependencies (CodeMirror, Prettier, sql-formatter, Ajv, DOMPurify, marked, qrcode) are loaded only on the pages that use them. Any tool's input can be saved as a snippet and reopened later from My Documents.

### File organization tools (Phase 5)

- **ZIP Archive Creator & Extractor** (`/tools/pdf/zip-archive/`): create ZIP bundles, inspect entries and download individual files. Reuses the existing guarded ZIP reader and `fflate`; no new dependencies.
- **Batch File Renamer** (`/tools/pdf/batch-file-renamer/`): preview literal replacements, prefixes, suffixes, case changes and numbering; copy names or download renamed copies in a ZIP. Original files are never modified. Extensions are preserved and collisions numbered.
- Processing runs in cancellable web workers with a 30-second deadline. Limits: 200 selected files / 25 MB total; ZIP input up to 25 MB / 1,000 entries / 64 MB expanded / 25 MB per entry. ZIP64, encrypted ZIPs, RAR and 7z are unsupported. A static worker is loaded with the tool for offline operation once loaded.
- Regex Find & Replace now runs in a worker with a 1.5-second deadline. CSV Viewer downloads reuse the existing formula-injection protection for headers and text cells.
- See [Phase 5 audit and inventory](docs/PHASE5-AUDIT.md) for candidate decisions, canonical implementations, limits and actual verification results. Phase 6 is not started.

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
A spreadsheet editor in `src/features/sheets/`: React-free domain code in `domain/` (address, model, values, `formula/` parser and evaluator, ops, io, charts, merge), the stored document schema in `schemas/`, and the UI in `components/`. It is deliberately scoped: it is **not** a complete Microsoft Excel replacement, and the supported features are listed below and in [docs/CATALOG.md](docs/CATALOG.md#sheets).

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
- **Storage**: documents of kind `document` (schema v1) in the `documents` IndexedDB store (database version 4; the upgrade only adds the store). Autosave about a second after a change and when the tab is hidden or closed; saved/unsaved indicator; listed in My Documents (download as .docx) and included in backups (older backups still import). If a save fails (for example, storage is full) the document stays on screen, a copy is kept in `localStorage`, and the next time the document opens Toolnest offers to restore it. Damaged records are moved to recovery with an explanation.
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
    tools/                transformations (pure functions), registry, components (shell, panes, custom tools), workers
    notes/                schema/repository and components
    banners/              schema, canvas (renderer, geometry, export), templates, services (assets), components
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
  unit/                   pure logic: transformations, storage, resume, banners, library
  integration/            React components with in-memory storage
  e2e/                    Playwright journeys against the production build
```

Key decisions:

- **Design tokens** live as CSS variables in `src/app/globals.css` (light and dark), exposed to Tailwind v4 through `@theme`. Components use semantic tokens (`bg-surface`, `text-muted-foreground`, `ring`…), never ad-hoc colours. The palette is soft neutral surfaces, an indigo/violet primary (`--primary`, `--brand-gradient`, used sparingly for the logo and key accents) and a deep navy navigation (`--nav-*` tokens: `bg-nav-bg`, `text-nav-fg`, `bg-nav-active`…). Motion uses the `--duration-*` tokens and is switched off by the OS "reduce motion" setting or the in-app Reduce motion preference.
- **App shell** (`components/layout/app-shell.tsx`): a collapsible, grouped navy sidebar (groups come from `config/navigation.ts`, also used by the command palette), a mobile drawer, and a top bar with route breadcrumbs (`components/navigation/breadcrumbs.tsx`, built from the route and the tool registry), search / command palette (Ctrl+K) and the theme toggle. Brand images (favicon, app icons, OG image) are generated from `scripts/brand/logo.svg` with `npm run brand`.
- **Storage subsystem.** Repositories talk to a `StorageAdapter` interface, not to IndexedDB directly. Every read is validated with Zod and migrated through versioned migrations; records that can't be read are moved to a *quarantine* store (downloadable from My Documents) instead of being silently deleted. Duplicate IDs are prevented, quota errors get friendly messages, and if IndexedDB is unavailable the app falls back to an in-memory adapter and shows a warning everywhere. Changes are broadcast to other tabs.
- **Documents are versioned** (`schemaVersion`, `kind`) and share a backup envelope (`atlas-workspace-backup`, v1). Kinds: resume, note, banner, snippet, dataset, workbook and document. IndexedDB is at version 4: upgrades only add stores (`datasets` in v2, `workbooks` in v3, `documents` in v4), and backups made before those existed still import.
- **Pure domain logic** (text/JSON transformations, resume operations, pagination, banner geometry) is separated from React so it can be unit-tested directly.
- **Security**: user HTML is rendered only in `sandbox=""` iframes with a restrictive CSP (no scripts, no network by default); Markdown is sanitised with DOMPurify; JSONPath filters are parsed, never evaluated; regexes run in a terminable worker.

## Testing

```
npm test                # 628 unit + integration tests (27 files)
npm run build && npm run test:e2e   # 71 Playwright journeys
npm run test:mutation   # Stryker mutation testing (see below)
```

- **Unit**: every text transformation (Unicode, punctuation, acronyms), JSON parsing with line/column errors, CSV/YAML round-trips, JSONPath, JSON diff, colours, hashes against known vectors, JWT, UUID, time zones, XML, minifiers; repository CRUD on IndexedDB and the in-memory adapter, migrations, quarantine, import strategies and quota errors; resume operations, template switching without data loss, malformed import rejection, date formatting, filenames, quality checks and the paginator; banner text layout, hit-testing, snapping, resizing, cropping, templates for every preset, and resume→banner mapping; full backup round-trips including images.
- **Integration**: transform tools, snippets, the notepad lifecycle (create → autosave → search → trash → restore), form validation, live collections, theming, the command palette and confirm dialogs.
- **E2E**: discovery to PDF export, notes, banners, backup import, mobile layout, invalid imports and running without IndexedDB; plus homepage category navigation, homepage search → working tool, PDF merge with real files, password and unit tools, template gallery filters/favourites, switching between new templates, banners from catalog templates with export, the social-size → Banner Studio hand-off, theme persistence, the Notepad++ code mode and phone-width layouts.
- **New unit coverage**: generators (rejection sampling, ULID round-trips), calculators (amortisation, date maths with month clamping, time-zone offsets), parsers (cron, SemVer precedence and ranges, HTTP headers, `.env`, HTML ↔ Markdown, SVG sanitising), CSV, ICO encoding, every PDF operation on real documents, the template registries (≥40 distinct resume templates that keep all content, ≥25 banner templates valid at every preset), notepad line operations and schema migrations.
- **Smart Data Import**: 41 unit tests on real CSV/XLSX fixtures (quotes, multi-line fields, BOM, CRLF, semicolons, tabs, Urdu and emoji, multi-sheet workbooks, stale formula values, corrupt and disguised files, limits, header collisions, leading zeros, ambiguous dates, profiling figures, duplicates by row vs. by key, every cleaning option, aggregations, export round-trips and formula injection); 12 unit tests for auto insights (column assessment, ranking, date buckets, column choice, findings, headline stats); 5 integration tests for the dashboard (suggested charts and findings, column picker, style switcher, hide/restore, open in builder, no rows); 12 integration tests (upload → preview, mapping → recalculation, cleaning counts, confirm → persist, save failure, retry after an invalid file, saved-dataset view, schema validation, quarantine, backup round-trip and old backups); 12 Playwright journeys including an Excel sales sheet driving the auto-insights dashboard (trend finding, area/column switch, donut, column toggle, open in builder), multi-sheet XLSX, column mapping with edits and undo, duplicates, charts, cancel without saving, double-click import, reload, real CSV/XLSX downloads parsed back, invalid files, a simulated quota error, and complete runs at 320, 375 and 768 px.
- **Document conversion toolkit**: unit tests for every converter on generated real files (DOCX, PDF, XLSX, CSV) reopened with independent parsers, ZIP-bomb/path-traversal/encrypted-archive rejection, misleading extensions, formula injection, hostile HTML in DOCX, file inspection; integration tests for upload → convert → download flows, errors, repeated clicks and cleanup; Playwright journeys for each tool, invalid files, no external requests, and 360/768 px layouts.
- **Sheets**: 95 formula-engine tests with known answers (operators, precedence, every function, errors, circular references, unsupported functions with cached values, 20,000-formula recalculation), editing operations (references shifting on copy/insert/delete, sort, filters, find & replace, sheets), import/export round trips (XLSX/CSV/PDF, IDs, Unicode, dates, formats, ZIP bombs, row limits), storage (validation, recovery, backups, IndexedDB v2→v3 upgrade); integration tests for keyboard editing, recalculation, autosave, restore and save failures; Playwright journeys for formulas, formatting, sheets, copy/paste, filters, charts, reload, exports, import, keyboard-only use, a 20,000-row stress test and 375/768 px layouts.
- **Writer**: sanitizer tests (unsafe links, remote/SVG images, unknown elements, size and depth limits), word/character counts, DOCX round trips (structure, formatting XML, page setup, header/footer fields), the import report for tracked changes, comments, fields, text boxes, columns, embedded objects and macros, malformed and ZIP-bomb files, PDF export read back page by page (text, header, page numbers, orientation, first-page option), storage and backups; integration tests with the real Tiptap editor (toolbar formatting, tables, image resizing, links, find & replace, autosave, failed saves and draft recovery, damaged records, paste sanitizing, image validation); Playwright journeys for writing, tables, images, links, find & replace, reload, DOCX/PDF/TXT exports, import with its report, bad files, keyboard-only editing and 375/768 px layouts.
- **Mutation testing**: `stryker.config.json` uses the Vitest runner; with this repository's Vitest 5 setup that runner did not activate mutants, so `stryker.command.config.json` (command runner, `npx stryker run stryker.command.config.json`) is the configuration that produces real scores. See the report in `reports/mutation/` after a run.

## Privacy and storage limitations

- Documents are stored in **this browser profile only** (IndexedDB). They do not sync to other devices or browsers.
- Clearing site data, some private-browsing modes, or the browser evicting data under storage pressure will delete them. **Export backups regularly.** Settings and My Documents can ask the browser for persistent storage.
- Local storage is **not encrypted**. Don't store passwords, API keys or secrets, and be careful on shared computers. Settings → *Delete all local data* removes everything.
- No analytics or tracking are included. Your web host may still keep standard access logs.
- See `/privacy/` in the app for the user-facing explanation.

## Browser support

Current Chrome, Edge, Firefox and Safari. PDF output is most accurate in Chromium-based browsers and Safari. WebP export depends on browser support (the option is hidden when unavailable). Older browsers without `ctx.letterSpacing` use a manual fallback in Banner Studio.
