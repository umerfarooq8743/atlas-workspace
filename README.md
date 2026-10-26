# Atlas Workspace

A private, local-first workspace for career documents and everyday tools, built with Next.js. It combines:

- **Resume Builder**: structured editing, live paginated preview, 8 templates and PDF export with selectable text.
- **Text, JSON, HTML/CSS, developer and image tools**: 61 utilities that run entirely in the browser.
- **Notepad**: Markdown notes with tags, pinning, search, trash and backups.
- **Banner Studio**: a canvas editor for LinkedIn, YouTube, X, Instagram and web graphics, including banners generated from your resume.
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
- Templates: Classic Professional, Modern Minimal, Executive, Compact, Creative, Technical, Elegant Editorial and Contemporary Two-Column. Each has its own layout and type system. Switching templates never changes your content.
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
- **Image**: converter (PNG/JPEG/WebP), resizer, image→Base64, palette extractor.

Heavy dependencies (CodeMirror, Prettier, sql-formatter, Ajv, DOMPurify, marked, qrcode) are loaded only on the pages that use them. Any tool's input can be saved as a snippet and reopened later from My Documents.

### Notepad (`/notes/`)
Markdown editor with edit, split and preview modes, formatting toolbar, tags, categories, pin, favourite, search, sort, duplicate, a trash with restore, word and character counts, Markdown/TXT download, notes backup and import of `.md`/`.txt` files. Shortcuts: Alt+N (new note), / (search), Ctrl+E (toggle preview), Ctrl+B / Ctrl+I.

### Banner Studio (`/banners/`)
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
npm test           # 210 unit + integration tests
npm run build && npm run test:e2e
```

- **Unit**: every text transformation (Unicode, punctuation, acronyms), JSON parsing with line/column errors, CSV/YAML round-trips, JSONPath, JSON diff, colours, hashes against known vectors, JWT, UUID, time zones, XML, minifiers; repository CRUD on IndexedDB and the in-memory adapter, migrations, quarantine, import strategies and quota errors; resume operations, template switching without data loss, malformed import rejection, date formatting, filenames, quality checks and the paginator; banner text layout, hit-testing, snapping, resizing, cropping, templates for every preset, and resume→banner mapping; full backup round-trips including images.
- **Integration**: transform tools, snippets, the notepad lifecycle (create → autosave → search → trash → restore), form validation, live collections, theming, the command palette and confirm dialogs.
- **E2E**: the 12 journeys from discovery to PDF export, notes, banners, backup import, mobile layout, invalid imports and running without IndexedDB.

## Privacy and storage limitations

- Documents are stored in **this browser profile only** (IndexedDB). They do not sync to other devices or browsers.
- Clearing site data, some private-browsing modes, or the browser evicting data under storage pressure will delete them. **Export backups regularly.** Settings and My Documents can ask the browser for persistent storage.
- Local storage is **not encrypted**. Don't store passwords, API keys or secrets, and be careful on shared computers. Settings → *Delete all local data* removes everything.
- No analytics or tracking are included. Your web host may still keep standard access logs.
- See `/privacy/` in the app for the user-facing explanation.

## Browser support

Current Chrome, Edge, Firefox and Safari. PDF output is most accurate in Chromium-based browsers and Safari. WebP export depends on browser support (the option is hidden when unavailable). Older browsers without `ctx.letterSpacing` use a manual fallback in Banner Studio.
