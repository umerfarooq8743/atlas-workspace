# Toolnest Audit Report

One consolidated project audit covering architecture, security, implementation, fixes, test evidence, performance, known limitations and historical release verification. [DOCUMENTATION.md](DOCUMENTATION.md) contains usage, developer guidance and the full catalog.

## Reading this report

The [Invoice Studio and design studios audit](#invoice-studio-and-design-studios-audit) is the newest section and describes the latest work. The Phase 0 audit and Intelligence sections cover the release before it. Historical Phase 5/6 and delivery sections preserve their original evidence and per-run counts; those results are not relabelled as current verification. Historical approval gates are past records, not current execution instructions. No LLM, remote inference or private-content upload has been introduced.

## Report contents

- [Invoice Studio and design studios audit](#invoice-studio-and-design-studios-audit)
- [Current project audit](#current-project-audit)
- [Intelligence implementation and verification](#intelligence-implementation-and-verification)
- [Historical Phase 6 release verification](#historical-phase-6-release-verification)
- [Historical Phase 5 audit](#historical-phase-5-audit)
- [Historical delivery and UI verification](#historical-delivery-and-ui-verification)
- [Phase 6 route and workflow checklist](#phase-6-route-and-workflow-checklist)
- [Historical Phase 6 Playwright failure artifacts](#historical-phase-6-playwright-failure-artifacts)
- [Documentation consolidation](#documentation-consolidation)

## Invoice Studio and design studios audit

Audit date: 20 November 2026. Scope: the work in commits `fc36fdc` (Invoice Studio and Card Studio) and `7eaa13f` (Certificate, Menu and Marketing studios with the multi-select editor), plus the uncommitted catalog generator and documentation changes. Usage is documented in [DOCUMENTATION.md](DOCUMENTATION.md#invoice-studio-invoices).

### What was delivered

| Area | Route | Summary |
| --- | --- | --- |
| Invoice Studio | `/invoices/` | Invoices, quotations, receipts and proforma invoices; 20 templates in 5 styles; logo, brand colour, signature, payment QR; per-line tax and discount; statuses, stats, CSV export and a readiness checklist |
| Card & Invitation Studio | `/cards/` | 359 templates: business cards (66), Wedding & Shaadi (129), Eid & Ramadan (54), Birthdays (56), Celebrations (54) |
| Certificate Studio | `/certificates/` | 48 templates; bulk mode for up to 300 names with sequential IDs and per-certificate verification QR in one PDF |
| Menu Studio | `/menus/` | 36 templates across 6 cuisines; A4, DL and 1080p menu-board sizes |
| Marketing Studio | `/marketing/` | 40 social posts and 40 posters/flyers with sample content |
| Designer | all studios and `/banners/` | Multi-select (click, Shift/Ctrl, marquee, Ctrl+A), group move, align, distribute, match size, bulk properties with *Mixed* values, group reorder, copy, paste, duplicate and delete |
| Homepage | `/` | Auto-rotating feature slider and rewritten hero copy listing every studio with template counts |
| Catalog | `DOCUMENTATION.md` | `scripts/generate-catalog.mts` now lists the 20 invoice templates and all 523 design studio templates by category, occasion and size |

### Architecture decisions

- **One rendering engine.** Studio templates produce ordinary Banner Studio layers. Preview, editor and export all use the same renderer, so what is printed matches what is shown, and studio designs are covered by the existing banner storage, backup and Intelligence code.
- **Invoices are a separate document kind** with their own Zod schema and IndexedDB store (`invoices`, database version 6). The upgrade only adds a store; older backups still import. Reads are validated and damaged records are quarantined like every other kind.
- **Measured text.** Templates build once with estimated line counts, load the fonts, then build again with line counts measured by the export renderer (`buildMeasured`). Tests use the estimates because jsdom has no canvas.
- **Deterministic decorations.** Florals, borders, seals, laurels and the illustrated couple are generated as SVG with a seeded random generator and rasterised locally. The same template always renders the same way, which keeps thumbnails stable and builds testable.
- **No new dependencies.** `package.json` gained only the `test:mutation:studios` script; `package-lock.json` is unchanged. Fonts are self-hosted through `next/font`; QR codes and PDFs use the existing `qrcode` and `pdf-lib` packages.

### Security, privacy and content review

| Check | Result |
| --- | --- |
| Data location | Logos, signatures, photos and documents stay in this browser (IndexedDB). No upload, analytics or remote rendering was added. |
| Image input | Invoice logos and signatures must be inline PNG, JPEG or WebP data URLs of at most 600 KB (schema regex and limit); uploads are resized in a canvas first. Invalid values fall back to "no image" instead of failing the document. |
| Links in QR codes | Map, website, menu and certificate verification links pass through `safeMapLink`, which accepts only `http:` and `https:` (no `javascript:` or `data:`). Certificate IDs are URL-encoded into `{id}` placeholders. |
| vCard | Business card contact QR codes escape vCard special characters and strip everything but digits and `+` from phone numbers. |
| Bulk limits | Bulk certificates are capped at 300 per run; recipient parsing takes the first column of each CSV or TSV row and skips blank lines, a header row and duplicate names. |
| Schema robustness | Unknown invoice template IDs fall back to the default design; logo size and currency are validated. Text font sizes are clamped to the schema range (4–800 px). |
| Originality | Requests to reproduce Pinterest designs or to imitate certificates from named companies (Udemy, Microsoft, Amazon, Cisco) were implemented as original, generic designs. No third-party artwork, logo or brand identity is included; organisations add their own logo. |

### Defects found and fixed

| # | Defect | Root cause | Fix | Regression guard |
| --- | --- | --- | --- | --- |
| 1 | The Invoice Studio "New" menu crashed with "Primitive.div failed to slot" | `DropdownMenuItem` passed `asChild` to Radix but also rendered its own icon wrapper, giving `Slot` two children | Render only the child when `asChild` is set (`components/ui/menu.tsx`) | `tests/unit/menu.test.tsx` |
| 2 | A "Tax 40%: $0.00" row appeared when only zero-value lines had that rate | A tax bucket was created whenever `taxPct > 0` | Create a bucket only when the taxable amount is above zero (`domain/calc.ts`) | `invoices.test.ts` |
| 3 | Crop-mark coordinates mixed rounded and unrounded numbers | Only some marks were rounded | Round every mark (`domain/imposition.ts`) | `studios-domain.test.ts` |
| 4 | Banner templates on the new 18 × 24 in poster size failed schema validation | Scaled font sizes exceeded the 800 px schema maximum | Clamp in `createText` using the shared `FONT_SIZE_LIMITS` | Caught by existing `banners.test.ts` and `pdf-and-registries.test.ts`; new test in `selection.test.ts` |
| 5 | A template family produced only 30 unique layout/palette pairs | The coprime walk in `curatedPairs` cycled early | Fill the remaining pairs after the walk | Uniqueness checks in `cards.test.ts` |
| 6 | Text overlapped the photo when a layout was squeezed | Squeezing scaled sizes but not offsets | Scale offsets and shapes too | Visual QA |
| 7 | Some decorations were never drawn | The ornament loop was hard-coded to 6 | `ornamentCount` passed in `BuildAssets` | `cards.test.ts` |
| 8 | Intelligence type errors after adding the invoice kind | Reviews assumed every `DocumentKind` was reviewable | Introduced `ReviewableKind` | `npm run typecheck` |
| 9 | `npm run docs:catalog` failed: "does not provide an export named 'CARD_CATEGORIES'" | `tsx` did not resolve the value through `export *` | Import categories from `templates/engine` | Generator run |
| 10 | Layout problems found in screenshots | Fixed positions that did not account for content length | QR moved off the couple; larger couple; lanterns clear of names; florals no longer cut at the edge; certificate details re-spaced away from frames and seals; menus scale to fill without overflow and balance columns with an ordered linear partition; section titles no longer wrap; posts and posters shrink text blocks to fit around stickers and QR codes and centre their pills | Visual QA in the browser |

Not product defects: a storage "timed out" warning appeared once after the version 6 upgrade because an old tab still held a database connection (closing other tabs resolves it, now documented), and a hydration warning came from a stale Turbopack development cache (fixed by restarting the dev server).

### Verification evidence

| Check | Result |
| --- | --- |
| `npm run typecheck` | 0 errors |
| `npm run lint` | 0 problems |
| `npm test` (Vitest) | 45 files, **1,368 tests passed**, 0 failed. Includes `cards.test.ts` (597 tests: every template builds a valid design at every size it offers), `design-studios.test.ts` (22 behaviour tests), `invoices.test.ts`, `studios-domain.test.ts`, `selection.test.ts` and `menu.test.tsx` |
| Multi-select in the browser (Playwright script) | Ctrl+A selected 14 layers, Shift-click removed one (13), Escape cleared the selection; no page errors |
| Search fields in the browser (Playwright script) | **11 of 11 passed**: home tool search, All tools, command palette (Ctrl+K), the search in each of the four studios, resume templates, invoice list, My Documents and Notes. Each check used a real query (results filtered) and a nonsense query (empty state shown). Writer and Sheets find & replace are covered by their existing integration and E2E tests |
| Visual QA | Screenshots reviewed for invitations, certificates, menus, posts, posters and the homepage at 1366 × 613 |
| Catalog | Generated: 113 tools, 43 resume, 20 invoice, 523 design studio and 29 banner templates, 26 canvas sizes |

The browser checks were run as scripts against the development server; they are not yet part of `tests/e2e`.

### Mutation testing

`npm run test:mutation:studios` runs Stryker with the command runner and `vitest.studios-mutation.config.mts` (Node environment) on `invoices/domain/calc.ts`, `brand.ts`, `smart.ts` (two ranges), `cards/domain/content.ts` (helpers), `imposition.ts`, `banners/canvas/selection.ts` and the menu column balancing in `cards/templates/menus.ts`.

| Run | Scope | Mutants | Killed | Timed out | Survived | Score |
| --- | --- | --- | --- | --- | --- | --- |
| 1 (before targeted tests) | Invoice and card domain | 893 | 498 | 3 | 392 | **56.10%** |
| 4 (after targeted tests) | Run 1 scope plus selection and menu balancing | 1,211 | 1,061 | 12 | 138 | **88.60%** |

Run 1 by file: `content.ts` 76.32%, `imposition.ts` 62.07%, `calc.ts` 58.89%, `brand.ts` 50.48%, `smart.ts` 43.58%. Survivors were mostly string literals in labels and messages (`calc.ts` 35, `smart.ts` 56), conditional branches in the history helpers (`smart.ts` 42), arithmetic in crop-mark geometry (`imposition.ts` 24) and HSL colour conversion (`brand.ts` 20 arithmetic, 15 conditional). Targeted behaviour tests were added for those modules afterwards (`design-studios.test.ts`, more cases in `invoices.test.ts` and `studios-domain.test.ts`, and `selection.test.ts`). Runs 2 and 3 were interrupted before completion and have no results.

Run 4 (20 November 2026, 367 minutes, exit 0, no uncovered mutants and no errors) by file:

| File | Mutants | Score | Main survivor types |
| --- | --- | --- | --- |
| `invoices/domain/calc.ts` | 258 | **96.12%** | 3 conditional, 2 object literal, 2 string literal |
| `banners/canvas/selection.ts` | 213 | 92.49% | 7 conditional, 5 equality, 3 logical |
| `invoices/domain/brand.ts` | 105 | 89.52% | 6 equality, 3 arithmetic |
| `cards/domain/imposition.ts` | 88 | 87.50% | 7 arithmetic |
| `cards/templates/menus.ts` (column balancing) | 48 | 87.50% | 3 equality |
| `invoices/domain/smart.ts` | 296 | 86.15% | 15 string literal, 8 method call, 6 conditional |
| `cards/domain/content.ts` | 203 | 78.82% | 13 method call, 12 string literal, 6 regex |

The score rose from 56.10% to 88.60%, with every file above 78%. The remaining survivors are mostly boundary comparisons whose two sides give the same visible result (for example `total > 0` versus `total >= 0` when the paid amount already exceeds the total), user-facing message text, and `.trim()` calls on input that the tests already pass trimmed. Machine-readable results: `reports/mutation/studios.json` and `studios.html`.

### Known limitations

- The bride, groom and decorations are vector illustrations, not painted artwork. Users who want a photographic look can upload their own photo.
- Unit tests measure text with estimates (no canvas in jsdom). Exact wrapping was checked visually in a real browser.
- The production build and the full `npm run test:e2e` suite were not rerun for this change set, and the four new studio routes have no specs in `tests/e2e` yet.
- Bulk certificate PDFs contain JPEG page images, so their text is not selectable. PDFs are RGB; check CMYK and bleed requirements with a commercial printer.
- QR codes are verified by their encoded content in tests, not by scanning with physical phones.
- The IndexedDB version 6 upgrade waits for other open Toolnest tabs to close.

## Current project audit

### Phase 0 audit

The application is a Next.js 16 static export. Workspace pages are client
components under `(workspace)`; navigation and palette destinations derive
from `NAV_GROUPS`. Existing UI uses shared Button, Input, Callout, Confirm,
PageHeader, theme tokens and lucide icons. No hosted Site identity is present;
this work modifies the existing local repository only.

Source services inspected:

| Area | Authoritative implementation | Integration |
| --- | --- | --- |
| Storage | `lib/storage/adapter.ts`, `database.ts`, `repository.ts` | Adapter-backed intelligence state; non-mutating repository validation |
| Library/backup | `documents/services/library.ts`, `snippets.ts` | Seven document kinds; canonical editor routes; keep existing backup compatibility |
| Resume | schemas, `services/quality.ts`, `resume-repository.ts` | Reuse analyzeResume; no ATS guarantee |
| Data | dataset schema; profile, transform, aggregate, insights, exploration, patterns | Reuse typed profiling, pipeline, outliers, chart suggestions and calculated findings |
| Sheets | workbook schema/model; formula evaluate/parser; values | Reuse Engine; audit formulas without changing source |
| Writer | document schema; content sanitizer/docToText | Walk safe structured nodes, detect heading and repetition issues |
| Notes | note schema and line operations | Exclude trashed notes; review prose; do not normalize source code |
| Banners | banner schema and assets | Inspect layer metadata/text only; no image duplication or OCR |
| Dashboard | dashboard.tsx | Add real Intelligence quick start |
| Navigation | navigation.ts, command-palette.tsx, app-shell.tsx | Registry destinations reach both sidebar and palette |
| QA | unit/integration/E2E fixtures; Vitest/Playwright/Stryker config | Add deterministic domain, repository, action and journey tests; run existing scripts |

Important observations: repository `list/get` may migrate or quarantine on read.
The scanner must instead read via the adapter and call `validate` without writing.
No last-opened document usage metadata exists: unused-document checks are not
available. Saved datasets already reject duplicate column names; damaged records
must be reported, not silently repaired. Resume quality has completeness and
penalty logic that should be reused. Formula Engine can use cached results for
unsupported imported formulas, which must be disclosed as not recalculated.
README counts are stale (111 vs 113 tools in current registry) and its Phase 6
status predates the release report; source and generated catalog take precedence.

### Implementation sequence

1. Foundation: typed findings/reports/commands/recipes; bounded Zod state;
   normalized-content similarity; adapter integration and worker protocol.
2. Scanner/review: sequential reads with bounded worker analysis, explicit
   coverage and progress; read-only defaults; real resume/data/workbook checks.
3. Ask: finite command registry, synonyms, explicit record selection and
   clarification, result cards and stored command history.
4. Automations: seven recipes; reports and editor handoffs; dataset cleaning
   creates a validated new copy only after preview/approval; organizer creates
   renamed copies. Verify saved results; originals remain authoritative.
5. UI: three static routes, navigation/palette, dashboard and library review
   actions, filters, evidence, history and honest empty/error states.
6. QA/docs: focused tests after modules; full existing QA scripts and static
   export, generated catalog, privacy and feature documentation.

No parallel agents, new network dependencies, server routes, authentication,
remote inference or cloud storage are needed.


## Intelligence implementation and verification

### Implemented behavior

- Three static, browser-only routes: Intelligence overview, Ask Toolnest and
  Automation Studio. Navigation, command-palette destinations, dashboard quick
  start and contextual My Documents review actions connect them to the app.
- Workspace/type/selected-item scans of actual saved records, sequential reads,
  cancellable worker reviews, content-fingerprint cache invalidation, explicit
  progress, read-only source validation and coverage disclosures.
- Evidence-based resume, prose document, dataset and workbook reviews using
  existing quality, profile, IQR, aggregate, chart and formula services.
- Exact normalized-content equality separate from approximate token-set
  similarity. Similar titles alone never establish duplicates.
- Searchable/severity/status-filtered findings; persisted ignore, manual
  resolution and reopen decisions; decisions invalidate on changed content.
- Deterministic commands with normalization, synonyms, type/title/ID entities,
  latest-record and session follow-up context, confidence gating, ambiguity
  handling, safe planning and local conversation history.
- Seven recipes. Read-only reports reuse existing domain logic. Cleaning and
  organizer actions preview separate copies, require explicit confirmation,
  reject changed source/plan, validate saved output and preserve originals.
- Downloadable scan/review/history reports, corruption recovery export and
  explicitly confirmed Intelligence-history reset. Memory fallback and quota
  failures are disclosed. Clear-all-data includes Intelligence history.

### New source files

`src/app/(workspace)/intelligence/`: `page.tsx`, `ask/page.tsx`,
`automations/page.tsx`, `error.tsx`.

`src/features/intelligence/`:

- `components/intelligence-app.tsx`
- `domain/cleaning.ts`, `commands.ts`, `recipes.ts`, `reviewer.ts`, `similarity.ts`
- `schemas/state.ts`
- `repositories/history.ts`
- `services/actions.ts`, `records.ts`, `scanner.ts`
- `workers/review.worker.ts`, `workers/clean.worker.ts`

### Existing integrations changed

`src/config/navigation.ts`, dashboard quick starts, My Documents item menu,
library clear-all-data, storage adapter (additive IndexedDB v5 store and key
enumeration), privacy page, README and catalog generator. No document schema,
document-store contents, server route or source backup format was replaced.
The catalog is regenerated through `npm run docs:catalog`.

### Reused services

DocumentRepository validation/writes/events and StorageAdapter; existing
browser-storage fallback; resume analyzeResume; Writer sanitizer/docToText;
dataset profileColumn, duplicateGroups, runPipeline, reviewOutliers,
headlineStats and suggestCharts; Sheets Engine and unsupportedFunctions;
existing editor routes, Confirm dialog, theme tokens and download helpers.

### Tests and observed results

New tests: `tests/unit/intelligence.test.ts`,
`tests/integration/intelligence-services.test.ts`,
`tests/integration/intelligence-regression.test.ts`,
`tests/integration/intelligence-ui.test.tsx`,
`tests/e2e/intelligence.spec.ts`. E2E seeding supports the existing dataset,
workbook and Writer stores. Card-decoration assertions now expect seven
dashboard quick starts, retaining six homepage product areas and all geometry
assertions. No mutation target or threshold was reduced.

- Initial full `npm test`: 660 passed; two existing Sheets timeouts and one
  worker startup timeout under concurrent load.
- `npm test -- --maxWorkers=2`: **37 files / 674 tests passed** with unchanged
  test assertions and timeout configuration.
- Final run after the security patch and additional domain regressions:
  **38 files / 678 tests passed**. The two subsequently added UI cancellation
  regression tests also passed in their focused run.
- Focused final domain/repository regressions: **3 files / 11 tests passed**,
  including CSV-derived data, actual resume fixtures, code-case equality,
  source safety, failed saves and stale preview rejection.
- Focused Intelligence E2E: **5 passed**. Real worker review, duplicate findings,
  persisted decisions, resume selection, workbook formula errors, invalid IDs,
  storage fallback, quota errors, approval/new-copy verification, original
  preservation, downloaded report, mobile light/dark and no remote requests.
- `npm run lint`: passed (final run, no warnings).
- `npm run typecheck`: passed; production compilation also completed its
  TypeScript check.
- `npm run docs:catalog`: passed through the existing generator.
- `npx tsx scripts/intelligence-performance.mts`: 10,000 rows × 12 numeric
  columns reviewed in **1,220 ms** in Node under concurrent QA load. This is
  a local measurement, not a cross-browser performance guarantee.

The final source passed production build/static export (148 generated pages,
141 Windows aliases), lint and typecheck. The first full E2E run completed
with 119 passes, four outdated card-count assertions and one existing intro
timing failure; all five passed on rerun after updating the intended count.
The final full run on Next.js 16.4.6 reached 120 passes and four failures during
a long browser/network suspension (`ERR_NETWORK_IO_SUSPENDED` and worker
force-restarts were recorded). The four journeys were subsequently verified:
layout, metadata and schema-worker checks passed unchanged; the intro test
passed after freezing its independent auto-dismiss timer around the delayed
hydration/screenshot assertions, then resuming time. Its visibility and
no-late-open assertions remain intact. Duration behavior has separate tests.
All 124 distinct journeys have passing verification across these runs;
there was no single uninterrupted clean 124-test run in this environment.

The default `npm run test:mutation` instrumented 997 mutants but its Windows
command-runner processes stalled through the environment interruption. That
attempt was stopped and has no claimed score. Native verification uses a copy
of the original configuration at `reports/mutation/native-verify.config.json`,
with the exact original mutation targets/thresholds, the installed Vitest runner,
per-test coverage, two workers and separate artifacts. Generated Playwright,
Next/export and mutation-sandbox directories are excluded from sandbox copying;
no source or test scope is excluded. The native initial run passed 44 tests
and again instrumented 997 mutants. It completed with exit 0 after 13 minutes 36 seconds: 7 killed, 982 survived and 8 without coverage. The report's source text matches all three current source files.

This is **not** a passing mutation-quality result: approximately 0.70% were detected, and no break threshold was configured. Earlier project audit evidence also recorded inconsistent native-runner results. Treat runner integration and the observed survivors as unresolved verification concerns; do not present this native result as equivalent to the historical independent command-runner score of 83.75%. The current Windows command-runner attempt was interrupted and has no claimed score. The new Intelligence code is outside that legacy three-file mutation scope. Detailed native artifacts are in `reports/mutation/native-verify.json` and `native-verify.html`.

### Static export and security

All three routes compiled and static pages were generated. The unchanged
Next.js 16.4.3 dependency triggered its own SecurityFatalError after generation,
so those build attempts did not return success. The existing finalizer was
run separately and emitted 141 Windows path aliases for browser verification.
Next.js's official security assessment identified compatible patch 16.4.6;
Next.js and eslint-config-next were upgraded together to 16.4.6. The patched
production build and finalizer passed, including the last cancellation/history
refinements. `npm audit` reports 11 moderate advisory
entries, with zero high/critical entries; no claim is made that all existing
dependency advisories have been resolved. npm noted an old locked Windows SWC
cleanup directory; package installation itself completed successfully.
The remaining entries involve Stryker, its dependency chain and TypeScript
ESLint tooling. Several have no currently offered automatic fix; unrelated
toolchain versions and mutation thresholds were not changed to hide them.
`npm audit --omit=dev --json` returned zero reported vulnerabilities across
production dependencies. This is the npm advisory result, not a guarantee of
absence of all security defects.
No security guard or check has been disabled.

### Deliberate limits

See `DOCUMENTATION.md#intelligence-guide` for exact bounds and methods. This is a deterministic
assistant, not an LLM. Grammar/spelling, OCR, image semantics, document usage,
dataset-to-dataset comparison, autonomous semantic grouping and browser-closed
scheduling are not supported. Workbook missing-value/totals/date analysis needs
a selected table/header range and is explicitly not checked. Organizer creates
one metadata-named copy at a time. Undo means retaining the original and using
the existing library delete-confirmation flow for unwanted new copies; no
automatic rollback is claimed. Existing source backups remain compatible;
derived Intelligence history uses separate report exports. Concurrent tabs can
overwrite derived activity history; source documents remain authoritative.


## Historical Phase 6 release verification

Verification date: 16 November 2026 (Asia/Karachi). **Release status: ready with known limitations.** The authorized Data Import upgrade and Phase 6 audit are complete. Remaining manual/device checks and maintenance gaps are disclosed below.

### Scope and environment

The audit covers the static, browser-local application: 113 canonical tools, seven tool categories, Resume, Banner Studio, Writer, Sheets, Notes, Data Import, Documents, Settings, help, privacy, and print/error routes. The user subsequently authorized an advanced Smart Data Import & Insights upgrade during this audit. That explicit request is the exception to the original feature freeze.

Environment: Windows, Node 24.13.0, Next.js 16.4.3, React 19.3.0, Vitest 5.0.5, Playwright 1.64.1, and axe-core 4.14.0 (already supplied by the ESLint accessibility dependency). No application or QA package was added. Work remains local; no deployment, commit or push is claimed.

### Fresh baseline

`npm run test:all` was executed before Phase 6 product edits. Lint, typecheck, all **647 unit/integration tests across 30 files**, and production build passed. E2E finished **101 passed / 1 failed out of 102**. The failure was a real Writer text-loss bug, not treated as a passing flaky test. Evidence: `reports/phase6/baseline-test-all.log` and `baseline-exit.txt`.

### Reproduced findings and fixes

| Severity | Finding and reproduction | Correction and evidence |
| --- | --- | --- |
| High | Select text, apply a Writer link, immediately press End then Enter. The link range could remain selected in editor state and the text disappeared. The fresh baseline and isolated step-by-step browser probe reproduced this. | Collapse the selection after applying a link. The test asserts a collapsed selection and preservation of the text before inserting a table. `writer-probe.json`, `tests/e2e/writer.spec.ts`. |
| Medium | User-supplied JSONPath filter and JSON Schema regex `(a+)+$` on a long failing string blocked synchronous processing. Isolated workers exceeded two seconds and were terminated to keep the probe safe. | Debounced, terminable JSON workers, three-second limit, bounded inputs and output, cancellation and recovery. JSONPath also resets global regex state between rows and reads only own properties. `regex-baseline.json`, JSON unit tests and release regression journeys. |
| Medium | Markdown could make unrequested requests through remote images, CSS backgrounds and media. A browser route interceptor captured all three synthetic requests without sending them externally. | Remove automatic remote assets and CSS from rendered Markdown while preserving embedded raster images, explicit links and disabled task checkboxes. Regression now expects zero intercepted requests. `regression-before-final-fixes.log`, `regression-fixed.log`. |
| Medium | Navigating away from Image Converter retained two blob URLs. Other image-preview lifetimes also lacked complete cleanup. | Clean up input/output preview URLs, late image decode results, compressor results, Images-to-PDF previews and Banner fallback URLs. Browser instrumentation observed two outstanding URLs before the fix and zero afterward. |
| Medium | Sixteen tool pages overflowed a 320px screen; Flex/Grid Helper also overflowed at desktop width. | Fix intrinsic grid widths, shared panels, wrapped option groups and segmented controls, timer sizes/buttons, and remaining hash/JWT grid children. No global overflow clipping was used to hide content. |
| Medium | Accessibility scan found incomplete names, skipped heading levels, unlabelled slider/task controls, keyboard-inaccessible code scrolling and insufficient contrast. | Correct accessible names/headings, name slider thumbs and Markdown tasks, make code output focusable, add landmarks, and improve light/dark semantic colors. Automated results and manual limits are recorded below. |
| Low | Malformed URL encoding crashed the local preview server. A synthetic traversal probe returned 404 and did **not** demonstrate file disclosure. | Invalid encodings return 400; containment uses path boundaries; missing files and stream errors are handled. `server-baseline.json` / `server-fixed.json`. This is a preview-server finding, not a claim about a deployed backend. |
| Low | Next 16.4's Windows export placed segment payloads in nested paths while the router requested flat dot-separated names, causing prefetch 404s. | A postbuild finalizer emits checked, identical flat aliases without patching Next or deleting originals. The build produced 138 aliases on Windows; navigation regression checks zero failed segment requests. |
| Low | JSON Schema directory copy claimed newer drafts that the actual default Ajv instance did not support. | Describe supported draft-07 behavior accurately; newer `$schema` declarations remain an explicit limitation. |

### Smart Data Import & Insights upgrade

- A premium overview explains the file → review → insights workflow and provides a working file-picker action above the fold.
- Six guided steps explain what happens next and that nothing is saved before confirmation.
- A readiness panel uses the existing real quality score, with completeness, validity and uniqueness explained separately.
- A segment explorer filters statistics, suggested charts, the chart builder and review signals together. Clearing it restores all rows. It never changes the saved dataset or dataset exports.
- IQR review flags unusual numeric values with the column, typical range and current-view row numbers. It never deletes values or calls an outlier an error. It checks at most eight numeric measure columns, excludes identifiers and needs eight finite values per column. Only three examples per flagged column are shown.
- A downloadable JSON insight report includes the actual view, filter, statistics, visible-chart findings, and review results or an explicit review error.
- Above 2,000 rows, unusual-value analysis uses a cancellable worker with a ten-second limit. A synthetic 100,000-row × eight-column Node measurement took approximately 970 ms under QA load before moving large reviews off the UI thread. This is not a browser speedup claim.
- New browser journeys verify actual report contents, unchanged dataset count, worker use, filter recovery, and populated layouts in both themes at 320, 768, 1440 and 1920px. All ten upgrade journeys passed in the focused run. Final combined results follow below.

### Validation evidence

The final `npm run test:all` passed lint, typecheck, **661 unit/integration tests in 33 files**, production build and **119/119 Chromium E2E journeys**, with no skipped tests. Evidence: `reports/phase6/final-test-all.log` / `final-exit.txt`. The production export built 145 Next page outputs and 138 HTML route directories; the postbuild Windows payload aliases also completed. All supported acceptance scripts in that combined command ran against the current implementation, and mutation/catalog results are recorded separately.

Final production audits completed **436 route/view checks**: all 138 HTML routes at 1440px Dark, all 138 at 320px Dark, and 16 representative routes at 320/390/768/1440/1920px in both themes. They detected **zero route errors, failed assets, unexpected remote origins, document overflows or broken internal links**. A TypeScript AST check also confirmed that every canonical tool has a transform or custom renderer.

Axe checks covered all 138 desktop routes, representative Light/Dark views, and **eight additional populated Data Import screens** (Profile/Analyse at 320/1440px in both themes). They detected **zero violations** against the configured WCAG A/AA/best-practice tags. There are **189 incomplete rule occurrences** requiring manual interpretation: 177 contrast, one input-name, six prohibited-attribute and five frame checks. These are not passed criteria; opaque sandboxed previews deliberately prevent some frame inspection. No WCAG conformance certification is claimed.

The [tool-by-tool checklist](AUDIT-REPORT.md#phase-6-route-and-workflow-checklist) distinguishes route smoke checks from explicitly referenced workflows and lists the other routes. Machine-readable results are in `reports/phase6/final-summary.json`; `tested-files-sha256.json` fingerprints 1,608 source/test/static-output files from the verified workspace.

Intermediate test-harness failures are summarised in [Historical Phase 6 Playwright failure artifacts](#historical-phase-6-playwright-failure-artifacts) (the raw files were removed): exact label-text selectors were corrected to accessible combobox roles, an old assertion was scoped to the relevant column after new explanatory copy was added, and the audit's preference initializer was restricted to the top window so it did not access storage inside deliberately sandboxed frames. Sandbox protection was preserved. Native browser/device/assistive-technology checks listed below were not claimed as passing.

| Command / check | Final result |
| --- | --- |
| `npm run test:all` | Exit 0; lint → typecheck → tests → build → E2E all completed |
| `npm run lint`, `npm run typecheck` | Passed in the combined run and the extra final source check |
| `npm test` | 33 files / 661 passed / 0 skipped; non-failing jsdom `scrollTo` warnings remain |
| `npm run build` | Passed, including the Windows static-export finalizer |
| `npm run test:e2e` | 119 passed / 0 skipped, Chromium; real production static export |
| `npm run test:mutation -- --concurrency 2` | Exit 0; 997 mutants, result below |
| `npm run docs:catalog` | Passed: 113 tools / 43 resume templates / 29 banner templates |
| `npm audit --omit=dev --json` | Exit 0; zero production advisories |
| `npm audit --json` | Exit 1 because of 11 moderate development-chain findings, disclosed below |
| `npm outdated --json` | Exit 1 because updates exist; nothing was upgraded |
| `node --import tsx scripts/phase6-checklist.mjs` | Generated the completed per-tool checklist |
| Browser/data audit helpers and final evidence assertions | 436 route/view + eight populated scans complete; no detected violations/overflow/runtime findings |
| `git diff --check HEAD` | Passed; Windows LF/CRLF informational notices do not indicate whitespace errors |

Generators/watch/dev commands are not acceptance tests; the brand generator and interactive watch commands were not rerun during this phase. The existing Phase 5 mutation configuration was not repeated in addition to the completed 997-mutant configured suite, and its older score is not presented as new evidence.

Screenshots: `reports/phase6/data-welcome-{320,1440}-{dark,light}.png`, `data-insights-{320,1440}-{dark,light}.png`, and homepage/dashboard screenshots from the final responsive audit. Temporary synthetic server-fixture files were cleaned; raw audit artifacts are retained for review.

A pre-polish combined run passed 661 unit/integration cases and 118/119 browser journeys. The remaining failure occurred **before navigation** in Playwright clock setup (`Cannot fast-forward to the past`): installing a moving clock then pausing at the host's `new Date()` raced the browser clock. All three intro clock fixtures now install a fixed reference time and pause safely ahead of it. Intro visibility, Escape, duration and session assertions remain unchanged.

#### Configured mutation suite

`npm run test:mutation -- --concurrency 2` completed successfully in 52 minutes 43 seconds. It exercised the configured ranges in note line operations, calculators and generators: **997 mutants; 804 killed, 31 timed out, 162 survived, zero errors; mutation score 83.75%**. Timeouts count as detected mutations in Stryker's score. This is a result for those configured logic files, not whole-application mutation coverage.

The survivor report was grouped by source function and representative critical changes reviewed (`reports/phase6/mutation-review.json`). Gaps include non-finite/boundary validation in loan/discount/tip calculations, date and unit boundaries, password/identifier size and range cases, collision estimates, note line-ending choices and language mappings. Some survivors affect messages or may be redundant/equivalent; no blanket harmlessness claim is made. These are retained as test gaps rather than weakened guards or an artificial target score. New data analysis, JSON workers, storage and conversion security were tested by unit/browser regressions but are outside this mutation configuration. The runner cleaned its temporary sandbox.

### Security and dependency review

`npm audit --omit=dev --json` reported **zero production dependency advisories**. The full dependency audit reported **11 moderate / 0 high / 0 critical** entries, all in development chains: minimatch via Stryker/typescript-eslint, and qs via Stryker's typed-rest-client. This counts affected packages and propagated findings, not eleven independent vulnerabilities. No blind upgrade or major-version override was applied. `npm outdated --json` reported 24 available package updates; this is maintenance information, not a vulnerability count.

The source and tests cover sanitized previews, iframe sandbox/CSP, file signatures, ZIP traversal/expansion/encryption limits, CSV formula protection, inert imported spreadsheet formulas, safe filenames, schema validation/quarantine, additive IndexedDB migrations, backup validation, and storage fallback/failure feedback. Internal Atlas storage keys and backup discriminators remain compatible. No telemetry, remote upload, required API, or backend was added.

Browser-local storage is not encryption or a substitute for backups. Native malicious-file fuzzing, every browser decoder, and every possible exhaustion payload were not exhaustively tested.

### Performance observations

Measured synthetic Node operations on an Intel i5-6300U under concurrent QA load, three runs each:

| Operation | Recorded durations |
| --- | --- |
| CSV parse, 10,000 data rows × 10 columns | 36–82 ms |
| XLSX parse, same data | 1.95–2.49 s |
| ZIP create + validated listing, 2.84 MB repeated CSV | 1.92–2.36 s |
| 10,000 independent spreadsheet formulas | 23–294 ms |

These are synthetic Node measurements, not browser interaction latency, field Web Vitals, a Lighthouse score, peak-memory measurements, or proof that all maximum-sized files work. Heap deltas are snapshots affected by garbage collection. Spreadsheet/document libraries remain lazy-loaded and the ZIP/PDF/regex workers remain local. Some large XLSX/DOCX/image processing still runs synchronously and needs device-specific performance testing.

The final Chromium large-sheet journey separately recorded **3,860 ms** to import/open a 20,000 × four-column CSV and **1,109 ms** to calculate `SUM(C:C)` under concurrent QA load. These are single synthetic browser observations, not cross-device percentiles.

The final `_next/static` inventory has **167 JS/CSS assets, 9,784,388 raw bytes, approximately 3,155,921 gzip bytes** across all routes. The largest individual chunk is 883,456 raw / 207,751 gzip bytes. The separately served PDF worker is 1,264,342 raw bytes. These totals are not all downloaded on every page.

| Exported route | Declared initial script tags | Raw JS bytes | Estimated gzip bytes |
| --- | --- | --- | --- |
| Home | 17 | 1,066,334 | 329,794 |
| Dashboard | 18 | 1,106,819 | 345,762 |
| Data Import | 21 | 1,270,012 | 400,130 |
| JSON Formatter | 21 | 1,284,356 | 405,133 |

This inventory excludes later dynamic imports and prefetches. Gzip estimates were computed locally; the local preview server does not compress responses. A remaining performance priority is reducing the shared initial payload and measuring it on real slow networks. Navigation samples in the route audit use fresh contexts, localhost and reduced motion, which bypasses the requested session intro. The default first homepage visit deliberately shows the approximately 3.5-second intro; sampled navigation timings must not be presented as that full first-visit experience.

A real keyboard-only output check focused the read-only JSON editor (`tabIndex=0`, `aria-readonly=true`), pressed PageDown, observed scroll position move from 0 to 515px, and verified the contents were unchanged (`keyboard-output.json`). This supplements automated focus checks; it is not a screen-reader certification.

### Source changes

| Purpose | Principal files |
| --- | --- |
| Static preview and Windows export | `scripts/serve-static.mjs`, `scripts/finalize-static-export.mjs`, `package.json` build command |
| Writer preservation | `src/features/writer/components/writer-editor.tsx`, `tests/e2e/writer.spec.ts` |
| Bounded JSON processing | `src/features/tools/transformations/json.ts`, `json-analysis.ts`, `workers/json-analysis.worker.ts`, `components/custom/use-json-analysis.ts`, JSONPath/Schema components |
| Markdown privacy and task labels | `src/lib/markdown.ts`, security unit tests and release browser regressions |
| Image resource lifetimes | image converter/compressor/PDF tool components, `src/features/banners/services/assets.ts` |
| Shared mobile/accessibility fixes | `src/components/ui/primitives.tsx`, `display.tsx`, code editor, sidebar, tool panels/options/directory, affected tool layouts, JSON tree, semantic color tokens and empty/error/print routes |
| Advanced Data Import | `src/features/data/components/import-overview.tsx`, `insight-explorer.tsx`, `insights-dashboard.tsx`, `import-wizard.tsx`, `data-import-app.tsx`, `charts.tsx`, `use-outlier-review.ts`, `domain/exploration.ts`, `workers/outlier-review.worker.ts` |
| Regression evidence | new JSON/Markdown/data unit tests, data-intelligence/release/tool-layout E2E specs, scoped existing assertions, deterministic intro clock fixtures, `scripts/phase6-*` audit helpers and generated catalog |

### Coverage and release limitations

Route smoke checks are distinct from functional journeys. Loading every page does not establish that every button and option has been exercised. The accompanying checklist identifies individual route checks and the critical workflow test files. No claim of complete coverage or WCAG conformance is made.

Remaining manual checks include real iOS/Android touch and keyboards, Firefox/WebKit, screen readers, 200–400% zoom in complex editors, OS print/PDF dialogs, actual slow-network conditions, multi-hour memory soak tests, full-size files on low-memory devices, and multiple tabs racing during edits/restore. Chromium viewport emulation is not physical-device testing.

Unsupported or limited behavior includes encrypted/ZIP64/RAR/7z archives, OCR, pixel-perfect document-format round trips, some spreadsheet functions, newer JSON Schema drafts, EXIF editing, and structured dataset comparison. Outlier checks are descriptive heuristics, not forecasts, causal findings or automatic corrections. Banner decoded-image caching still warrants a long-session memory review. The configured production domain must be supplied with `NEXT_PUBLIC_SITE_URL` when publishing; no domain or deployment is asserted.

### Manual acceptance and prioritized backlog

1. On an actual phone, import a representative real file, review types/identifiers, apply and clear a segment, inspect flagged values, export the insight report and confirm a dataset import. Reopen it from My Documents and independently open exported CSV/XLSX/JSON.
2. With keyboard and a screen reader, verify tool inputs, code output scrolling, chart/table switches, dialogs, confirmation, sidebar collapse and theme toggle. Repeat text scaling and complex editor interactions.
3. Before public publishing, set the canonical domain, verify real static-host routing/compression/cache policy and security headers, and inspect print output on supported operating systems.
4. Prioritize compatible development dependency patches, browser diversity, long-session decoded-image cleanup, large-operation worker coverage, and mutation survivors in critical logic. Preserve local-first processing and legacy storage compatibility.


## Historical Phase 5 audit

### Scope and evidence

The source inventory contains 113 unique canonical tools in seven categories. Category cross-listings are aliases for discovery, not duplicate tools. All registered slugs resolve to a custom implementation or a transform definition. `DOCUMENTATION.md#full-catalog` is generated with `npm run docs:catalog`; the detailed source inventory follows below.

Status "existing / complete" means the advertised operation has a concrete implementation in this bounded source audit. It is not a claim of exhaustive Phase 6 acceptance. Runtime results and exceptions are recorded separately below.

### Earlier phase evidence

| Area | Evidence | Finding |
| --- | --- | --- |
| Core, resumes, banners, notes and documents | `src/app/(workspace)`, `src/features/resume`, `banners`, `notes`, `documents`; corresponding unit and browser tests | Implemented, not placeholder routes |
| Phase 2 document conversion | Ten registry entries; `src/features/convert/domain`; conversion integration/E2E tests | Implemented; no OCR, encrypted PDFs or exact Word layout fidelity claimed |
| Spreadsheet editor | `/sheets/`; `src/features/sheets/domain`; formula/import/export/editor tests | Implemented with documented limits |
| Writer and data workflow | `/writer/`, `/data-import/`; `src/features/writer`, `src/features/data`; dedicated tests | Implemented; existing APIs reused |

The repository does not contain signed acceptance records or complete specifications for numbered Phases 1-4. Source, routes and tests establish the implemented capabilities above; phase acceptance is not inferred.

### Candidate inventory and priority

| Candidate | Initial finding | Decision and reason | Value / uniqueness / feasibility (1-5) | Risk |
| --- | --- | --- | --- | --- |
| ZIP create/extract | Existing but incomplete: guarded domain helper without registry/UI/tests | Added one lazy-loaded tool, reused existing `fflate` and guarded Office ZIP reader | 5 / 5 / 5 | Medium: bounded worker, archive limits, traversal/encryption checks |
| Batch file renaming + downloadable bundle | Missing | Added literal replacements, prefixes/suffixes, numbering, case conversion, preview and ZIP copies | 5 / 5 / 5 | Low-medium: original files unchanged, no regex execution |
| Find & Replace regular expressions | Existing but unsafe on main thread | Repaired with a cancellable per-request worker and 1.5-second termination | 5 / 3 / 5 | High before repair: catastrophic backtracking |
| CSV Viewer export | Existing but incomplete: raw formula-like strings exported | Reused dataset CSV formula protection for text cells and headers; removed argument-spread overflow on many rows | 5 / 3 / 5 | Medium: spreadsheet formula injection |
| Image convert/resize/crop/compress | Existing / complete | Reuse `image-converter`, `image-resizer`, `image-cropper`, `image-compressor`; no duplicate | 5 / 1 / 5 | Existing browser-format limits |
| Image metadata | Partially existing in `file-inspector`: format and basic file information | No new EXIF/GPS editor; defer until dedicated metadata parsing and privacy requirements | 3 / 3 / 3 | Medium |
| HTML / Markdown / plain text | Existing / complete through converters and notes | Reuse Markdown to HTML/text, HTML to Markdown, DOMPurify and sandboxed previews | 5 / 1 / 5 | Sanitization remains mandatory |
| Additional PDF organization/extraction | Existing / complete: split/extract/reorder, rotate, merge, numbering, watermark, metadata, conversions | No duplicate; OCR and password support deferred | 4 / 1 / 3 | Medium-high |
| JSON/CSV/XLSX conversions, validation | Existing / complete across registry, conversion tools and Sheets | Reuse existing routes and safe typed exports | 5 / 1 / 5 | Existing file/row limits |
| CSV deduplication, mapping, profiling, normalization, quality reports | Existing / complete in Smart Data Import | Reuse `/data-import/`; do not create another cleaner | 5 / 1 / 5 | Existing documented locale/date rules |
| Structured dataset compare/diff | Missing: JSON Diff compares trees, CSV cleaner deduplicates one dataset; neither compares two keyed datasets | Deferred from this manageable batch: needs explicit key selection, duplicate-key and schema rules | 4 / 4 / 3 | Medium |
| JSON formatting/validation/diff; XML; URL; Base64; JWT; hashes; timestamps; color/contrast; SQL; UUID; text diff | Existing / complete | Reuse canonical routes; JWT remains decode-only and legacy hash limitations remain visible | 5 / 1 / 5 | No remote processing or eval |
| Markdown editor/preview, word count, text cleanup | Existing / complete | Reuse tools and Notepad | 5 / 1 / 5 | Existing sanitization |
| Planning/checklists | Existing simple checklists in Markdown Notes; world clock, Pomodoro, stopwatch/countdown | No duplicate task manager in this batch | 3 / 1 / 4 | Low |

### New and repaired behavior

- `/tools/pdf/zip-archive/`: create bundles, inspect entries and download individual files; valid empty ZIPs are recognized. No automatic execution, preview or disk extraction.
- `/tools/pdf/batch-file-renamer/`: preserve extensions, show original/proposed names, copy proposed filenames and download renamed copies in a ZIP. Unsafe characters, device names and prototype-shaped names are cleaned; case-insensitive collisions receive numbers.
- Both share a worker engine with 30-second termination, cancellation and cleanup. Limits: 200 input files / 25 MB total; ZIP input 25 MB, 1,000 entries, 64 MB expanded, 25 MB per entry. No ZIP64, encryption, RAR or 7z.
- Regex Find & Replace is moved off the UI thread. Plain matching keeps literal replacement semantics. Large inputs/possible output are rejected before processing.
- Legacy CSV export now protects formula-like text and headers using the existing dataset helper. This can prefix text such as `-2` with an apostrophe; source data is not modified.
- No npm dependency added. `fflate`, browser Workers, the existing download helpers and shared UI components are reused.

### Verification

Actual completed runs (counts are per run, not added together):

| Check | Actual result |
| --- | --- |
| Full unit/integration suite, thread pool, one worker | 30 files / 645 tests passed before the final dark-default refinement; JSON evidence: `reports/qa/unit.json` |
| Latest theme, storage and shared-provider regression | 3 files / 40 tests passed after the two-theme/default-dark and server-safe bootstrap changes |
| Initial full E2E regression | 89 passed / 1 failed. The Writer test raced dialog focus restoration; focus synchronization was corrected, then all 8 Writer journeys passed in the targeted rerun |
| Toolnest UI, file tools and Writer rerun | 30 browser tests passed: responsive light/dark layouts, splash behavior, SEO/manifest, sidebar, real file operations and Writer |
| Subsequent final file-tools/sidebar/splash/SEO smoke run | 10 tests passed after compact-menu, export naming and extension-guard refinements |
| Mutation testing, command runner | 111 mutants in selected filename-planning/CSV-export logic: 88 killed, 23 survived, no errors; 79.28%. Reports: `reports/mutation/phase5.json`, `phase5.html` |
| Catalog | Regenerated with `npm run docs:catalog`: 113 tools, 43 resume templates, 29 banner templates |

The initial full unit run had 629 passing assertions plus one fork-worker startup error. A complete thread-pool rerun passed all 645 tests. The installed native Vitest mutation runner gave an inconsistent 8.11% result; the repository's independent command-runner approach detected 88 mutants and is the reported result. The 23 survivors remain a test-strengthening opportunity, not a claim of 100% mutation coverage. Existing React `act` and jsdom `scrollTo` warnings appeared in passing integration tests.

The final splash/default-dark production run passed 21 browser checks; lint, typecheck and the 145-page build passed. Detailed results are recorded in [the delivery report](AUDIT-REPORT.md#historical-delivery-and-ui-verification).

### Canonical source inventory

| Tool | Route | Status at audit / outcome | Implementation |
| --- | --- | --- | --- |
| ZIP Archive Creator & Extractor | `/tools/pdf/zip-archive/` | Existing backend, incomplete UI -> added | `@/features/files/components/file-tools` |
| Batch File Renamer | `/tools/pdf/batch-file-renamer/` | Missing -> added | `@/features/files/components/file-tools` |
| Case Converter | `/tools/text/case-converter/` | Existing / complete (source audit) | `./custom/case-converter` |
| Word & Character Counter | `/tools/text/word-counter/` | Existing / complete (source audit) | `./custom/word-counter` |
| Text Compare & Diff | `/tools/text/text-diff/` | Existing / complete (source audit) | `./custom/text-diff` |
| Find & Replace | `/tools/text/find-replace/` | Existing unsafe -> repaired | `./custom/find-replace` |
| Trim Whitespace | `/tools/text/trim-whitespace/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Remove Duplicate Lines | `/tools/text/remove-duplicate-lines/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Sort Lines | `/tools/text/sort-lines/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Remove Empty Lines | `/tools/text/remove-empty-lines/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Reverse Text | `/tools/text/reverse-text/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Add Line Numbers | `/tools/text/add-line-numbers/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Add Prefix & Suffix | `/tools/text/prefix-suffix/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Normalize Line Endings | `/tools/text/normalize-line-endings/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Tabs ↔ Spaces | `/tools/text/tabs-spaces/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Extract Unique Words | `/tools/text/unique-words/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Slug Generator | `/tools/text/slug-generator/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| HTML Entity Encoder / Decoder | `/tools/web/html-entities/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Unicode Inspector | `/tools/text/unicode-inspector/` | Existing / complete (source audit) | `./custom/unicode-inspector` |
| Lorem Ipsum Generator | `/tools/text/lorem-ipsum/` | Existing / complete (source audit) | `./custom/lorem-ipsum` |
| JSON Formatter | `/tools/json/json-formatter/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| JSON Validator | `/tools/json/json-validator/` | Existing / complete (source audit) | `./custom/json-validator` |
| JSON Minifier | `/tools/json/json-minifier/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| JSON Viewer | `/tools/json/json-viewer/` | Existing / complete (source audit) | `./custom/json-viewer` |
| JSON Tree Explorer | `/tools/json/json-tree/` | Existing / complete (source audit) | `./custom/json-tree` |
| JSON to CSV | `/tools/json/json-to-csv/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| CSV to JSON | `/tools/json/csv-to-json/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| JSON to YAML | `/tools/json/json-to-yaml/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| YAML to JSON | `/tools/json/yaml-to-json/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| JSON Path Query | `/tools/json/json-path/` | Existing / complete (source audit) | `./custom/json-path` |
| JSON Diff | `/tools/json/json-diff/` | Existing / complete (source audit) | `./custom/json-diff` |
| JSON Schema Validator | `/tools/json/json-schema-validator/` | Existing / complete (source audit) | `./custom/json-schema-validator` |
| JSON Escape / Unescape | `/tools/json/json-escape/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| JSON Array ↔ Object | `/tools/json/json-array-object/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| HTML Formatter | `/tools/web/html-formatter/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| HTML Minifier | `/tools/web/html-minifier/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| HTML Preview | `/tools/web/html-preview/` | Existing / complete (source audit) | `./custom/html-preview` |
| HTML Sanitizer Preview | `/tools/web/html-sanitizer/` | Existing / complete (source audit) | `./custom/html-sanitizer` |
| CSS Formatter | `/tools/web/css-formatter/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| CSS Minifier | `/tools/web/css-minifier/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Color Converter | `/tools/web/color-converter/` | Existing / complete (source audit) | `./custom/color-converter` |
| CSS Gradient Generator | `/tools/web/gradient-generator/` | Existing / complete (source audit) | `./custom/gradient-generator` |
| Box Shadow Generator | `/tools/web/box-shadow-generator/` | Existing / complete (source audit) | `./custom/box-shadow-generator` |
| Flexbox & Grid Playground | `/tools/web/flex-grid-helper/` | Existing / complete (source audit) | `./custom/flex-grid-helper` |
| CSS Unit Converter | `/tools/web/css-unit-converter/` | Existing / complete (source audit) | `./custom/css-unit-converter` |
| HTML/CSS Snippet Playground | `/tools/web/snippet-preview/` | Existing / complete (source audit) | `./custom/snippet-preview` |
| JavaScript / TypeScript Formatter | `/tools/developer/js-formatter/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| URL Encoder / Decoder | `/tools/developer/url-encoder/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Base64 Encoder / Decoder | `/tools/developer/base64/` | Existing / complete (source audit) | `./custom/base64` |
| JWT Decoder | `/tools/developer/jwt-decoder/` | Existing / complete (source audit) | `./custom/jwt-decoder` |
| UUID Generator | `/tools/developer/uuid-generator/` | Existing / complete (source audit) | `./custom/uuid-generator` |
| Hash Generator | `/tools/developer/hash-generator/` | Existing / complete (source audit) | `./custom/hash-generator` |
| Unix Timestamp Converter | `/tools/developer/timestamp-converter/` | Existing / complete (source audit) | `./custom/timestamp-converter` |
| Date & Time Converter | `/tools/developer/datetime-converter/` | Existing / complete (source audit) | `./custom/datetime-converter` |
| Regex Tester | `/tools/developer/regex-tester/` | Existing / complete (source audit) | `./custom/regex-tester` |
| Markdown Preview | `/tools/developer/markdown-preview/` | Existing / complete (source audit) | `./custom/markdown-preview` |
| XML Formatter & Validator | `/tools/developer/xml-formatter/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| SQL Formatter | `/tools/developer/sql-formatter/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| QR Code Generator | `/tools/image/qr-generator/` | Existing / complete (source audit) | `./custom/qr-generator` |
| Image Converter | `/tools/image/image-converter/` | Existing / complete (source audit) | `./custom/image-converter` |
| Image Resizer | `/tools/image/image-resizer/` | Existing / complete (source audit) | `./custom/image-resizer` |
| Image to Base64 | `/tools/image/image-to-base64/` | Existing / complete (source audit) | `./custom/image-to-base64` |
| Colour Palette Extractor | `/tools/image/palette-extractor/` | Existing / complete (source audit) | `./custom/palette-extractor` |
| JSON to TypeScript | `/tools/json/json-to-typescript/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| HTML to Markdown | `/tools/text/html-to-markdown/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Markdown to HTML | `/tools/text/markdown-to-html/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Markdown to Plain Text | `/tools/text/markdown-to-text/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Text Cleaner | `/tools/text/text-cleaner/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Slug to Text | `/tools/text/slug-to-text/` | Existing / complete (source audit) | `../registry/transform-definitions` |
| Password Generator | `/tools/developer/password-generator/` | Existing / complete (source audit) | `./custom/password-generator` |
| ULID & Nano ID Generator | `/tools/developer/id-generator/` | Existing / complete (source audit) | `./custom/id-generator` |
| Cron Expression Helper | `/tools/developer/cron-helper/` | Existing / complete (source audit) | `./custom/cron-helper` |
| Semantic Version Compare | `/tools/developer/semver-compare/` | Existing / complete (source audit) | `./custom/semver-compare` |
| URL & Query String Parser | `/tools/developer/url-parser/` | Existing / complete (source audit) | `./custom/url-parser` |
| HTTP Header Inspector | `/tools/developer/http-headers/` | Existing / complete (source audit) | `./custom/http-headers` |
| .env Parser | `/tools/developer/env-parser/` | Existing / complete (source audit) | `./custom/env-parser` |
| .gitignore Generator | `/tools/developer/gitignore-generator/` | Existing / complete (source audit) | `./custom/gitignore-generator` |
| SVG Optimizer | `/tools/image/svg-optimizer/` | Existing / complete (source audit) | `./custom/svg-optimizer` |
| Merge PDFs | `/tools/pdf/pdf-merge/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| Split & Extract PDF Pages | `/tools/pdf/pdf-split/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| Rotate PDF Pages | `/tools/pdf/pdf-rotate/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| Add Page Numbers to PDF | `/tools/pdf/pdf-page-numbers/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| PDF Watermark | `/tools/pdf/pdf-watermark/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| Images to PDF | `/tools/pdf/image-to-pdf/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| PDF Metadata Viewer & Editor | `/tools/pdf/pdf-metadata/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| Text to PDF | `/tools/pdf/text-to-pdf/` | Existing / complete (source audit) | `./custom/pdf-tools` |
| CSV Viewer & Cleaner | `/tools/pdf/csv-viewer/` | Existing incomplete -> repaired | `./custom/csv-viewer` |
| Image Compressor | `/tools/image/image-compressor/` | Existing / complete (source audit) | `./custom/image-tools` |
| Image Cropper | `/tools/image/image-cropper/` | Existing / complete (source audit) | `./custom/image-tools` |
| Favicon Generator | `/tools/image/favicon-generator/` | Existing / complete (source audit) | `./custom/image-tools` |
| SVG to PNG | `/tools/image/svg-to-png/` | Existing / complete (source audit) | `./custom/image-tools` |
| Social Media Image Sizes | `/tools/image/social-image-sizes/` | Existing / complete (source audit) | `./custom/image-tools` |
| Percentage Calculator | `/tools/productivity/percentage-calculator/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Discount Calculator | `/tools/productivity/discount-calculator/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Tip & Split Bill Calculator | `/tools/productivity/tip-calculator/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Loan Calculator | `/tools/productivity/loan-calculator/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Date Calculator | `/tools/productivity/date-calculator/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Unit Converter | `/tools/productivity/unit-converter/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| File Size Converter | `/tools/productivity/data-size-converter/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| World Clock & Time Zone Planner | `/tools/productivity/world-clock/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Pomodoro Timer | `/tools/productivity/pomodoro-timer/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Stopwatch & Countdown | `/tools/productivity/stopwatch-timer/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| Random Number & Picker | `/tools/productivity/random-picker/` | Existing / complete (source audit) | `./custom/productivity-tools` |
| PDF to Word (DOCX) | `/tools/pdf/pdf-to-docx/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| Word to PDF | `/tools/pdf/docx-to-pdf/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| Word to Plain Text | `/tools/pdf/docx-to-text/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| Text to Word (DOCX) | `/tools/pdf/txt-to-docx/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| Excel to CSV | `/tools/pdf/xlsx-to-csv/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| CSV to Excel | `/tools/pdf/csv-to-xlsx/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| Excel & CSV to PDF | `/tools/pdf/spreadsheet-to-pdf/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| PDF Table Extractor | `/tools/pdf/pdf-table-extractor/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| Optimise PDF | `/tools/pdf/pdf-optimize/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |
| File Inspector & Validator | `/tools/pdf/file-inspector/` | Existing / complete (source audit) | `@/features/convert/components/convert-tools` |

### Changed files and dependency impact

- New file-tool logic/UI: `src/features/files/domain/rename.ts`, `src/features/files/components/file-tools.tsx`, `src/features/files/hooks/use-archive-job.ts`, `src/features/files/workers/archive.worker.ts`.
- Reused/hardened ZIP domain: `src/features/files/domain/archive.ts`; the existing conversion ZIP reader and `fflate` dependency are reused.
- Tool integration: `src/config/tool-registry.ts`, `src/features/tools/components/tool-renderer.tsx`.
- Repairs: `src/features/tools/transformations/csv.ts`, `src/features/tools/components/custom/csv-viewer.tsx`, `src/features/tools/components/custom/find-replace.tsx`, `src/features/tools/workers/find-replace.worker.ts`.
- Checks/configuration: file-tool and CSV unit tests, `tests/e2e/file-tools.spec.ts`, `stryker.phase5.config.json`, `vitest.phase5-mutation.config.mts`, the Phase 5 mutation script in `package.json`; `tsconfig.json` excludes generated exports and mutation sandboxes.
- Documentation: `DOCUMENTATION.md`, generated `DOCUMENTATION.md#full-catalog`, this audit report and `AUDIT-REPORT.md#historical-delivery-and-ui-verification`.
- No dependency was added. Additional branding/UI files are listed in the delivery report.

### Remaining gaps and gate

- Structured dataset comparison and EXIF/GPS metadata editing are deliberately deferred, not represented as existing tools.
- ZIP64/encrypted archives, OCR, remote storage/sync and full Office rendering fidelity remain unsupported.
- The earlier UI redesign is preserved. Homepage and sidebar changes were additionally requested; their 12 targeted browser checks passed before Phase 5 changes.
- Stop after Phase 5. Final full-application acceptance, accessibility/performance certification and Phase 6 QA require the user's explicit approval. No Phase 6 work is claimed.


## Historical delivery and UI verification

### Delivered

- Rebranded the public app, navigation, dialogs, examples, export attribution, package identity, metadata and structured data to **Toolnest**. New vector N-ribbon/spark logo; regenerated SVG, ICO, Apple/PWA PNG icons, 512px logo and 1200x630 social image with `npm run brand`.
- Homepage explains concrete tasks, provides working module shortcuts and a short how-it-works section. No fabricated accounts, notifications or user activity were added.
- Theme-aware sidebar has compact 32px desktop rows, smaller group gaps, an always-available All tools link, category disclosure, topbar search, custom panel/chevron collapse control, icon rail tooltips and persisted collapse preference. Mobile controls remain larger.
- Homepage splash uses a server-rendered native dialog and a pre-paint boot gate; it does not wait for React hydration. First visit in a session only, 3.5 seconds, click/Skip/Escape dismissal, reduced-motion bypass and a watchdog to avoid blocking the page after script failure.
- Only **Dark** and **Light** themes remain, switched directly by a single click on the topbar theme button (no dropdown). Dark is the SSR/first-visit/default/fallback theme, independent of operating-system theme. Legacy System preferences resolve to Dark; an explicitly saved Light choice stays Light. Theme synchronization waits for preference hydration to avoid overwriting the pre-paint choice.
- Phase 5: audited 113 canonical tools; added ZIP creation/extraction and batch renaming; repaired main-thread regex execution, legacy CSV formula injection and large-row argument overflow. See [the audit](AUDIT-REPORT.md#historical-phase-5-audit).

### Compatibility and privacy

Existing IndexedDB/localStorage names and import-envelope identifiers remain stable, including `atlas:preferences:v1`, `atlas-workspace-backup`, `atlas-resume` and `atlas-banner`. Toolnest export filenames and descriptive application names are updated without breaking old imports. Rebrand compatibility and old-backup tests pass. Files remain local; heavy archive work is bounded and cancellable.

### Verification evidence

- Full unit/integration baseline: **645 tests passed in 30 files** (`reports/qa/unit.json`). The final theme refinement was subsequently checked with **40 passing tests in 3 files**.
- **30 targeted E2E journeys passed**, followed by **10 passing final smoke tests**. The earlier full 90-test regression had one Writer focus-timing failure; all Writer journeys passed after correcting the test's focus synchronization.
- Scoped mutations: **79.28%**, 88 killed / 23 survived out of 111; command-runner report at `reports/mutation/phase5.html`. This is a limited logic mutation run, not a full-app score.
- Production build generated **145 pages** successfully. Dark defaults also apply to PWA launch/background colors. Final lint, typecheck and whitespace checks passed.
- Screenshots in `reports/ui/`: homepage/dashboard light and dark at 320px and 1440px, plus `toolnest-intro.png`. These are local QA artifacts, not deployed previews.

### Main source locations

| Change | Files |
| --- | --- |
| Public identity and SEO | `src/config/app-config.ts`, `src/lib/seo.tsx`, `src/app/layout.tsx`, manifest, help/privacy copy and export metadata |
| Logo and generated assets | `src/components/common/logo.tsx`, `scripts/brand/logo.svg`, `scripts/generate-brand-assets.mjs`, app icons and public logo/OG assets |
| Homepage | `src/app/(marketing)/page.tsx`, marketing layout, `src/components/marketing/tool-search.tsx` |
| Splash | `src/components/marketing/home-intro.tsx`, `home-intro-script.ts`, root layout critical styles and `src/lib/theme-init.ts` |
| Sidebar and shared UI | `src/components/layout/app-shell.tsx`, shared headers, buttons, tool cards, dashboard, `src/app/globals.css` |
| Themes | `src/lib/storage/preferences.ts`, `src/components/providers.tsx`, `src/components/common/theme-toggle.tsx`, settings page |
| Phase 5 | Full source/test list in [AUDIT-REPORT.md#historical-phase-5-audit](AUDIT-REPORT.md#historical-phase-5-audit) |

### Splash root cause and regression

The pre-paint theme string was exported through a `use client` module. In the production server component it became a client-reference function stub when concatenated, producing invalid inline JavaScript. Earlier intro assertions ran after hydration and missed that initial script failure. The bootstrap now lives in the plain server-safe `src/lib/theme-init.ts` module. Production HTML was inspected for real script text and absence of the client stub. A cross-route, zero-page-error browser check now verifies bootstrap execution and visible content on `/`, `/dashboard/`, `/tools/` and `/settings/`.

Additional tests sample animation frames to assert the homepage never paints before the first splash, delay hydration, verify the 3.5-second duration, verify session-only behavior/skip/reduced-motion, and confirm Dark is the default even when the device uses Light. Three matching checks passed against the actual local dev server. The final production rerun passed all **21 browser checks**, including the cross-route zero-page-error check. The latest **40 targeted unit/integration checks** also passed.

### Remaining limits and next step

23 scoped mutation survivors can be strengthened in follow-up tests. The mutation run preceded the final extra extension-length validation; that added guard and the subsequent theme/splash changes were verified with unit/browser checks rather than claimed as mutation-covered. Structured dataset comparison and EXIF/GPS editing were deliberately deferred; archive encryption/ZIP64/RAR/7z and OCR remain unsupported. Canonical URLs continue to use the existing environment configuration; set `NEXT_PUBLIC_SITE_URL` to the actual production domain when publishing. No new domain or deployment is claimed.

The user subsequently authorized Phase 6 full-application acceptance QA and an advanced Smart Data Import & Insights upgrade. Current evidence and release limitations are tracked in [AUDIT-REPORT.md#historical-phase-6-release-verification](AUDIT-REPORT.md#historical-phase-6-release-verification).

### Latest card/dashboard refinement

Homepage module cards now use richer icon tiles, subtle watermark illustrations, top-edge highlights, individual task actions and consistent hover/keyboard focus states. Dashboard has a refreshed welcome hero, real latest-document continuation, actionable counts, premium quick-start cards, framed recent documents and tinted category/storage panels. No fabricated activity or metrics were added.

The sidebar subtitle and sidebar search box were removed as requested; topbar search and Ctrl+K remain available. Theme switching now toggles Dark/Light on one click and persists after reload.

Validation: production build (145 pages), lint, typecheck and whitespace check passed. All **12 focused browser checks passed** for the latest batch: 320/768/1440/1920px in both themes, sidebar removal/collapse, one-click theme persistence and continuation of a real saved note with an actual count of one. Updated screenshots are in `reports/ui/`.


<!-- BEGIN:TOOLNEST-CHECKLIST -->
## Phase 6 route and workflow checklist

Generated from the completed production browser audit artifacts by `node --import tsx scripts/phase6-checklist.mjs`.

A route pass means HTTP 200, expected page/empty state rendered, no page errors, no failed assets, no unexpected remote requests, and no document overflow. It does not mean every control or option was exercised. Accessibility results are automated axe checks, not WCAG certification. Workflow references identify source files containing the tool slug; inspect their assertions for the exact exercised behavior.

- 138 desktop routes and 138 mobile routes.
- 160 representative route/theme/width combinations; 320, 390, 768, 1440, 1920px in Light and Dark.
- Eight additional populated Data Import accessibility checks: Profile and Analyse at 320/1440px in both themes.
- Route/layout/runtime findings: 0.
- Automated accessibility violations across these scans: 0 rule occurrences.

### Tool-by-tool

| Tool / canonical route | Desktop 1440 | Mobile 320 | Axe, Dark 1440 | Explicit E2E references |
| --- | --- | --- | --- | --- |
| ZIP Archive Creator & Extractor · /tools/pdf/zip-archive/ | Pass | Pass | No violations detected | [file-tools.spec.ts](tests/e2e/file-tools.spec.ts) |
| Batch File Renamer · /tools/pdf/batch-file-renamer/ | Pass | Pass | No violations detected | [file-tools.spec.ts](tests/e2e/file-tools.spec.ts) |
| Case Converter · /tools/text/case-converter/ | Pass | Pass | No violations detected | [tools.spec.ts](tests/e2e/tools.spec.ts) |
| Word & Character Counter · /tools/text/word-counter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Text Compare & Diff · /tools/text/text-diff/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Find & Replace · /tools/text/find-replace/ | Pass | Pass | No violations detected | [file-tools.spec.ts](tests/e2e/file-tools.spec.ts) |
| Trim Whitespace · /tools/text/trim-whitespace/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Remove Duplicate Lines · /tools/text/remove-duplicate-lines/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Sort Lines · /tools/text/sort-lines/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Remove Empty Lines · /tools/text/remove-empty-lines/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Reverse Text · /tools/text/reverse-text/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Add Line Numbers · /tools/text/add-line-numbers/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Add Prefix & Suffix · /tools/text/prefix-suffix/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Normalize Line Endings · /tools/text/normalize-line-endings/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Tabs ↔ Spaces · /tools/text/tabs-spaces/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Extract Unique Words · /tools/text/unique-words/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Slug Generator · /tools/text/slug-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML Entity Encoder / Decoder · /tools/web/html-entities/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Unicode Inspector · /tools/text/unicode-inspector/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Lorem Ipsum Generator · /tools/text/lorem-ipsum/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Formatter · /tools/json/json-formatter/ | Pass | Pass | No violations detected | [tools.spec.ts](tests/e2e/tools.spec.ts) |
| JSON Validator · /tools/json/json-validator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Minifier · /tools/json/json-minifier/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Viewer · /tools/json/json-viewer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Tree Explorer · /tools/json/json-tree/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON to CSV · /tools/json/json-to-csv/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSV to JSON · /tools/json/csv-to-json/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON to YAML · /tools/json/json-to-yaml/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| YAML to JSON · /tools/json/yaml-to-json/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Path Query · /tools/json/json-path/ | Pass | Pass | No violations detected | [release-regression.spec.ts](tests/e2e/release-regression.spec.ts) |
| JSON Diff · /tools/json/json-diff/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Schema Validator · /tools/json/json-schema-validator/ | Pass | Pass | No violations detected | [release-regression.spec.ts](tests/e2e/release-regression.spec.ts) |
| JSON Escape / Unescape · /tools/json/json-escape/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Array ↔ Object · /tools/json/json-array-object/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| HTML Formatter · /tools/web/html-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML Minifier · /tools/web/html-minifier/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML Preview · /tools/web/html-preview/ | Pass | Pass | No violations detected | [tools.spec.ts](tests/e2e/tools.spec.ts) |
| HTML Sanitizer Preview · /tools/web/html-sanitizer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSS Formatter · /tools/web/css-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSS Minifier · /tools/web/css-minifier/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Color Converter · /tools/web/color-converter/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| CSS Gradient Generator · /tools/web/gradient-generator/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Box Shadow Generator · /tools/web/box-shadow-generator/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Flexbox & Grid Playground · /tools/web/flex-grid-helper/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| CSS Unit Converter · /tools/web/css-unit-converter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML/CSS Snippet Playground · /tools/web/snippet-preview/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JavaScript / TypeScript Formatter · /tools/developer/js-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| URL Encoder / Decoder · /tools/developer/url-encoder/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Base64 Encoder / Decoder · /tools/developer/base64/ | Pass | Pass | No violations detected | [release-regression.spec.ts](tests/e2e/release-regression.spec.ts), [writer.spec.ts](tests/e2e/writer.spec.ts) |
| JWT Decoder · /tools/developer/jwt-decoder/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| UUID Generator · /tools/developer/uuid-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Hash Generator · /tools/developer/hash-generator/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Unix Timestamp Converter · /tools/developer/timestamp-converter/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Date & Time Converter · /tools/developer/datetime-converter/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Regex Tester · /tools/developer/regex-tester/ | Pass | Pass | No violations detected | [tools.spec.ts](tests/e2e/tools.spec.ts) |
| Markdown Preview · /tools/developer/markdown-preview/ | Pass | Pass | No violations detected | [release-regression.spec.ts](tests/e2e/release-regression.spec.ts) |
| XML Formatter & Validator · /tools/developer/xml-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| SQL Formatter · /tools/developer/sql-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| QR Code Generator · /tools/image/qr-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Image Converter · /tools/image/image-converter/ | Pass | Pass | No violations detected | [release-regression.spec.ts](tests/e2e/release-regression.spec.ts) |
| Image Resizer · /tools/image/image-resizer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Image to Base64 · /tools/image/image-to-base64/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Colour Palette Extractor · /tools/image/palette-extractor/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON to TypeScript · /tools/json/json-to-typescript/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML to Markdown · /tools/text/html-to-markdown/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Markdown to HTML · /tools/text/markdown-to-html/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Markdown to Plain Text · /tools/text/markdown-to-text/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Text Cleaner · /tools/text/text-cleaner/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Slug to Text · /tools/text/slug-to-text/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Password Generator · /tools/developer/password-generator/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| ULID & Nano ID Generator · /tools/developer/id-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Cron Expression Helper · /tools/developer/cron-helper/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Semantic Version Compare · /tools/developer/semver-compare/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| URL & Query String Parser · /tools/developer/url-parser/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| HTTP Header Inspector · /tools/developer/http-headers/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| .env Parser · /tools/developer/env-parser/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| .gitignore Generator · /tools/developer/gitignore-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| SVG Optimizer · /tools/image/svg-optimizer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Merge PDFs · /tools/pdf/pdf-merge/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| Split & Extract PDF Pages · /tools/pdf/pdf-split/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Rotate PDF Pages · /tools/pdf/pdf-rotate/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Add Page Numbers to PDF · /tools/pdf/pdf-page-numbers/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| PDF Watermark · /tools/pdf/pdf-watermark/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Images to PDF · /tools/pdf/image-to-pdf/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| PDF Metadata Viewer & Editor · /tools/pdf/pdf-metadata/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Text to PDF · /tools/pdf/text-to-pdf/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSV Viewer & Cleaner · /tools/pdf/csv-viewer/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| Image Compressor · /tools/image/image-compressor/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Image Cropper · /tools/image/image-cropper/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| Favicon Generator · /tools/image/favicon-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| SVG to PNG · /tools/image/svg-to-png/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Social Media Image Sizes · /tools/image/social-image-sizes/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| Percentage Calculator · /tools/productivity/percentage-calculator/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| Discount Calculator · /tools/productivity/discount-calculator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Tip & Split Bill Calculator · /tools/productivity/tip-calculator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Loan Calculator · /tools/productivity/loan-calculator/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| Date Calculator · /tools/productivity/date-calculator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Unit Converter · /tools/productivity/unit-converter/ | Pass | Pass | No violations detected | [platform.spec.ts](tests/e2e/platform.spec.ts) |
| File Size Converter · /tools/productivity/data-size-converter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| World Clock & Time Zone Planner · /tools/productivity/world-clock/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Pomodoro Timer · /tools/productivity/pomodoro-timer/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Stopwatch & Countdown · /tools/productivity/stopwatch-timer/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](tests/e2e/tool-layout-regression.spec.ts) |
| Random Number & Picker · /tools/productivity/random-picker/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| PDF to Word (DOCX) · /tools/pdf/pdf-to-docx/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| Word to PDF · /tools/pdf/docx-to-pdf/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| Word to Plain Text · /tools/pdf/docx-to-text/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| Text to Word (DOCX) · /tools/pdf/txt-to-docx/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| Excel to CSV · /tools/pdf/xlsx-to-csv/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| CSV to Excel · /tools/pdf/csv-to-xlsx/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| Excel & CSV to PDF · /tools/pdf/spreadsheet-to-pdf/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| PDF Table Extractor · /tools/pdf/pdf-table-extractor/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| Optimise PDF · /tools/pdf/pdf-optimize/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |
| File Inspector & Validator · /tools/pdf/file-inspector/ | Pass | Pass | No violations detected | [convert.spec.ts](tests/e2e/convert.spec.ts) |

### Other routes

| Route | Desktop | Mobile | Axe, Dark 1440 |
| --- | --- | --- | --- |
| / | Pass | Pass | No violations detected |
| /404/ | Pass | Pass | No violations detected |
| /banners/ | Pass | Pass | No violations detected |
| /banners/edit/ | Pass | Pass | No violations detected |
| /dashboard/ | Pass | Pass | No violations detected |
| /data-import/ | Pass | Pass | No violations detected |
| /documents/ | Pass | Pass | No violations detected |
| /help/ | Pass | Pass | No violations detected |
| /notes/ | Pass | Pass | No violations detected |
| /print/resume/ | Pass | Pass | No violations detected |
| /privacy/ | Pass | Pass | No violations detected |
| /resume/ | Pass | Pass | No violations detected |
| /resume/edit/ | Pass | Pass | No violations detected |
| /resume/templates/ | Pass | Pass | No violations detected |
| /settings/ | Pass | Pass | No violations detected |
| /sheets/ | Pass | Pass | No violations detected |
| /tools/ | Pass | Pass | No violations detected |
| /tools/developer/ | Pass | Pass | No violations detected |
| /tools/image/ | Pass | Pass | No violations detected |
| /tools/json/ | Pass | Pass | No violations detected |
| /tools/pdf/ | Pass | Pass | No violations detected |
| /tools/productivity/ | Pass | Pass | No violations detected |
| /tools/text/ | Pass | Pass | No violations detected |
| /tools/web/ | Pass | Pass | No violations detected |
| /writer/ | Pass | Pass | No violations detected |

### Functional journey coverage

| Area | Assertions exercised | Test sources |
| --- | --- | --- |
| Discovery & shell | Homepage and module links, search/palette, categories, templates, saved-document continuation, collapse/theme persistence, intro prepaint/Escape/session/reduced-motion | platform.spec.ts, tools.spec.ts, premium-ui.spec.ts, card-icons.spec.ts |
| Resume | Create/edit/reload, template changes, long Unicode pagination, JSON import/export, print-view preparation | resume.spec.ts, platform.spec.ts |
| Banners & notes | Create/reopen/edit, real PNG dimensions, Markdown export, document search, backup import, invalid imports and storage fallback | workspace.spec.ts, platform.spec.ts |
| Writer | Formatting and shortcuts; tables/images/links; autosave/reload; real DOCX/PDF/TXT artifacts reopened by parsers; import errors; keyboard and narrow screens | writer.spec.ts |
| Sheets | Values/formulas/recalculation, history, formats, sheets/ranges, import/export and responsive editor | sheets.spec.ts |
| Data import | CSV/XLSX/sheet/header detection, profiling, mapping, corrections/deduplication, charts, cancellation, explicit import, persistence, actual exports and failed save | data-import.spec.ts |
| Data intelligence upgrade | Filtered statistics/chart/report, true report JSON contents, zero unconfirmed saved datasets, IQR signals, worker use/recovery, populated views in two themes at four widths | data-intelligence.spec.ts |
| Conversion | PDF/DOCX/XLSX/CSV/text flows, real outputs, Unicode, malformed/disguised/oversized files, optimization and file inspection | convert.spec.ts |
| Files & regressions | ZIP/rename safety and outputs, regex/JSON timeouts, blocked Markdown requests, blob cleanup, static prefetch routing, 16 mobile overflow regressions | file-tools.spec.ts, release-regression.spec.ts, tool-layout-regression.spec.ts |

Not exhaustively checked: every combination of every tool control, physical devices, other browser engines, assistive technologies, maximum files, long-running memory behavior, native print dialogs and all concurrent-tab races. See [the release report](AUDIT-REPORT.md#historical-phase-6-release-verification) for remaining limits and manual acceptance steps.

<!-- END:TOOLNEST-CHECKLIST -->

## Historical Phase 6 Playwright failure artifacts

During Phase 6, Playwright saved 12 `error-context.md` files in the ignored `reports/phase6/` folder for intermediate failures. Their content is recorded here and the files were deleted so that this report and the documentation are the only project Markdown files. All 12 belong to runs before the final Phase 6 run, which passed **119/119** E2E journeys (see [Validation evidence](#validation-evidence)).

| Artifact folder | Test | Location | Error |
| --- | --- | --- | --- |
| `baseline-regression-artifacts` | image preview URLs are released when leaving tools | `tests/e2e/release-regression.spec.ts:57` | Expected 0 live preview URLs, received 2 after waiting 10 s |
| `baseline-regression-artifacts` | Markdown previews block remote image and CSS requests | `tests/e2e/release-regression.spec.ts:47` | Expected no remote requests; received `https://example.invalid/image.png`, `style.png` and `video.mp4` |
| `data-browser-artifacts` (7 files) | data workbench and populated insights fit 320, 768, 1440 px (light and dark) and 1920 px (dark) | `tests/e2e/data-intelligence.spec.ts:144` | `getByLabel('Group by', { exact: true })` not found within 10 s |
| `data-browser-artifacts` | large unusual-value reviews use a worker and update after filtering | `tests/e2e/data-intelligence.spec.ts:87` | 60 s test timeout in `selectOption` waiting for the "Group by" label |
| `data-browser-artifacts` | segments change findings and the downloaded report, without saving data | `tests/e2e/data-intelligence.spec.ts:30` | 60 s test timeout in `selectOption` waiting for the "Group by" label |
| `data-corrected-artifacts` | previously overflowing tools fit 320px | `tests/e2e/tool-layout-regression.spec.ts:22` | `developer/hash-generator` did not fit 320 px within 10 s |

Resolution: the nine "Group by" failures were test-harness issues; the exact label selector was replaced by the accessible combobox role. The other three passed in the final run. The remaining Phase 6 evidence (logs, JSON summaries and screenshots) stays in `reports/phase6/`.

## Documentation consolidation

All project documentation, including the Intelligence implementation details, is consolidated into `DOCUMENTATION.md` and this report. The former standalone Markdown files were removed after their content was merged. Source-generated catalog and route-checklist sections have markers and are updated in place by their existing generators. `agentRules: false` prevents automatic recreation of a third project Markdown file; development instructions remain in Documentation. The post-consolidation production build passed, generating 148 pages and 141 Windows aliases. Dependency/vendor documentation is not project documentation. On 20 November 2026 the 12 Playwright `error-context.md` files in `reports/phase6/` were summarised [above](#historical-phase-6-playwright-failure-artifacts) and deleted, and both documents were updated for Invoice Studio, the four design studios and the multi-select designer. The generated catalog now includes invoice and design studio templates.
