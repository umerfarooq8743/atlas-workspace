# Atlas Workspace

**One workspace. Dozens of powerful tools. Endless possibilities.** A private, local-first productivity platform built with Next.js. It combines:

- **Resume Builder**: structured editing, live paginated preview, **43 original templates** (searchable gallery with categories and favourites, optional photo) and PDF export with selectable text.
- **101 browser-based tools** in seven categories: Text & Writing, JSON & Data, HTML & CSS, Developer, **PDF & Files**, Image & Design and **Everyday Calculators**.
- **Notepad & Code**: Markdown notes, plus a **Notepad++-style code editor** (line numbers, syntax highlighting, find & replace, go to line, multi-cursor, line operations, tabs, LF/CRLF).
- **Banner Studio**: a canvas editor with **29 editable templates** for LinkedIn, YouTube, X, Facebook, Instagram and the web, including banners generated from your resume.
- **My Documents**: one library for everything, with full backup and validated import.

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
- **PDF & Files** (pdf-lib, all local): merge, split/extract/reorder pages, rotate, page numbers, watermark, images → PDF, text → PDF, metadata viewer/editor, CSV viewer & cleaner. Password-protected PDFs are rejected with a clear message; there is no OCR or compression.
- **Everyday Calculators**: percentage, discount (stacked + tax), tip & split, loan with amortisation, dates (difference, business days, add/subtract, age), unit and file-size converters, world clock & meeting planner, Pomodoro, stopwatch & countdown, random numbers & picker.
- **Added developer tools**: JSON → TypeScript, password & passphrase generator (unbiased CSPRNG), ULID/Nano ID, cron explainer with next runs, SemVer compare & ranges, URL & query-string editor, HTTP header inspector, `.env` parser, `.gitignore` generator; text tools for HTML ↔ Markdown, Markdown → text, text cleaner and slug → text.

Heavy dependencies (CodeMirror, Prettier, sql-formatter, Ajv, DOMPurify, marked, qrcode) are loaded only on the pages that use them. Any tool's input can be saved as a snippet and reopened later from My Documents.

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

- **Design tokens** live as CSS variables in `src/app/globals.css` (light and dark), exposed to Tailwind v4 through `@theme`. Components use semantic tokens (`bg-surface`, `text-muted-foreground`, `ring`…), never ad-hoc colours.
- **Storage subsystem.** Repositories talk to a `StorageAdapter` interface, not to IndexedDB directly. Every read is validated with Zod and migrated through versioned migrations; records that can't be read are moved to a *quarantine* store (downloadable from My Documents) instead of being silently deleted. Duplicate IDs are prevented, quota errors get friendly messages, and if IndexedDB is unavailable the app falls back to an in-memory adapter and shows a warning everywhere. Changes are broadcast to other tabs.
- **Documents are versioned** (`schemaVersion`, `kind`) and share a backup envelope (`atlas-workspace-backup`, v1).
- **Pure domain logic** (text/JSON transformations, resume operations, pagination, banner geometry) is separated from React so it can be unit-tested directly.
- **Security**: user HTML is rendered only in `sandbox=""` iframes with a restrictive CSP (no scripts, no network by default); Markdown is sanitised with DOMPurify; JSONPath filters are parsed, never evaluated; regexes run in a terminable worker.

## Testing

```
npm test                # 308 unit + integration tests
npm run build && npm run test:e2e   # 29 Playwright journeys
npm run test:mutation   # Stryker mutation testing (see below)
```

- **Unit**: every text transformation (Unicode, punctuation, acronyms), JSON parsing with line/column errors, CSV/YAML round-trips, JSONPath, JSON diff, colours, hashes against known vectors, JWT, UUID, time zones, XML, minifiers; repository CRUD on IndexedDB and the in-memory adapter, migrations, quarantine, import strategies and quota errors; resume operations, template switching without data loss, malformed import rejection, date formatting, filenames, quality checks and the paginator; banner text layout, hit-testing, snapping, resizing, cropping, templates for every preset, and resume→banner mapping; full backup round-trips including images.
- **Integration**: transform tools, snippets, the notepad lifecycle (create → autosave → search → trash → restore), form validation, live collections, theming, the command palette and confirm dialogs.
- **E2E**: discovery to PDF export, notes, banners, backup import, mobile layout, invalid imports and running without IndexedDB; plus homepage category navigation, homepage search → working tool, PDF merge with real files, password and unit tools, template gallery filters/favourites, switching between new templates, banners from catalog templates with export, the social-size → Banner Studio hand-off, theme persistence, the Notepad++ code mode and phone-width layouts.
- **New unit coverage**: generators (rejection sampling, ULID round-trips), calculators (amortisation, date maths with month clamping, time-zone offsets), parsers (cron, SemVer precedence and ranges, HTTP headers, `.env`, HTML ↔ Markdown, SVG sanitising), CSV, ICO encoding, every PDF operation on real documents, the template registries (≥40 distinct resume templates that keep all content, ≥25 banner templates valid at every preset), notepad line operations and schema migrations.
- **Mutation testing**: `stryker.config.json` uses the Vitest runner; with this repository's Vitest 5 setup that runner did not activate mutants, so `stryker.command.config.json` (command runner, `npx stryker run stryker.command.config.json`) is the configuration that produces real scores. See the report in `reports/mutation/` after a run.

## Privacy and storage limitations

- Documents are stored in **this browser profile only** (IndexedDB). They do not sync to other devices or browsers.
- Clearing site data, some private-browsing modes, or the browser evicting data under storage pressure will delete them. **Export backups regularly.** Settings and My Documents can ask the browser for persistent storage.
- Local storage is **not encrypted**. Don't store passwords, API keys or secrets, and be careful on shared computers. Settings → *Delete all local data* removes everything.
- No analytics or tracking are included. Your web host may still keep standard access logs.
- See `/privacy/` in the app for the user-facing explanation.

## Browser support

Current Chrome, Edge, Firefox and Safari. PDF output is most accurate in Chromium-based browsers and Safari. WebP export depends on browser support (the option is hidden when unavailable). Older browsers without `ctx.letterSpacing` use a manual fallback in Banner Studio.
