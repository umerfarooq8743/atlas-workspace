# Toolnest — Phase 6 release verification

Verification date: 16 November 2026 (Asia/Karachi). **Release status: ready with known limitations.** The authorized Data Import upgrade and Phase 6 audit are complete. Remaining manual/device checks and maintenance gaps are disclosed below.

## Scope and environment

The audit covers the static, browser-local application: 113 canonical tools, seven tool categories, Resume, Banner Studio, Writer, Sheets, Notes, Data Import, Documents, Settings, help, privacy, and print/error routes. The user subsequently authorized an advanced Smart Data Import & Insights upgrade during this audit. That explicit request is the exception to the original feature freeze.

Environment: Windows, Node 24.13.0, Next.js 16.4.3, React 19.3.0, Vitest 5.0.5, Playwright 1.64.1, and axe-core 4.14.0 (already supplied by the ESLint accessibility dependency). No application or QA package was added. Work remains local; no deployment, commit or push is claimed.

## Fresh baseline

`npm run test:all` was executed before Phase 6 product edits. Lint, typecheck, all **647 unit/integration tests across 30 files**, and production build passed. E2E finished **101 passed / 1 failed out of 102**. The failure was a real Writer text-loss bug, not treated as a passing flaky test. Evidence: `reports/phase6/baseline-test-all.log` and `baseline-exit.txt`.

## Reproduced findings and fixes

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

## Smart Data Import & Insights upgrade

- A premium overview explains the file → review → insights workflow and provides a working file-picker action above the fold.
- Six guided steps explain what happens next and that nothing is saved before confirmation.
- A readiness panel uses the existing real quality score, with completeness, validity and uniqueness explained separately.
- A segment explorer filters statistics, suggested charts, the chart builder and review signals together. Clearing it restores all rows. It never changes the saved dataset or dataset exports.
- IQR review flags unusual numeric values with the column, typical range and current-view row numbers. It never deletes values or calls an outlier an error. It checks at most eight numeric measure columns, excludes identifiers and needs eight finite values per column. Only three examples per flagged column are shown.
- A downloadable JSON insight report includes the actual view, filter, statistics, visible-chart findings, and review results or an explicit review error.
- Above 2,000 rows, unusual-value analysis uses a cancellable worker with a ten-second limit. A synthetic 100,000-row × eight-column Node measurement took approximately 970 ms under QA load before moving large reviews off the UI thread. This is not a browser speedup claim.
- New browser journeys verify actual report contents, unchanged dataset count, worker use, filter recovery, and populated layouts in both themes at 320, 768, 1440 and 1920px. All ten upgrade journeys passed in the focused run. Final combined results follow below.

## Validation evidence

The final `npm run test:all` passed lint, typecheck, **661 unit/integration tests in 33 files**, production build and **119/119 Chromium E2E journeys**, with no skipped tests. Evidence: `reports/phase6/final-test-all.log` / `final-exit.txt`. The production export built 145 Next page outputs and 138 HTML route directories; the postbuild Windows payload aliases also completed. All supported acceptance scripts in that combined command ran against the current implementation, and mutation/catalog results are recorded separately.

Final production audits completed **436 route/view checks**: all 138 HTML routes at 1440px Dark, all 138 at 320px Dark, and 16 representative routes at 320/390/768/1440/1920px in both themes. They detected **zero route errors, failed assets, unexpected remote origins, document overflows or broken internal links**. A TypeScript AST check also confirmed that every canonical tool has a transform or custom renderer.

Axe checks covered all 138 desktop routes, representative Light/Dark views, and **eight additional populated Data Import screens** (Profile/Analyse at 320/1440px in both themes). They detected **zero violations** against the configured WCAG A/AA/best-practice tags. There are **189 incomplete rule occurrences** requiring manual interpretation: 177 contrast, one input-name, six prohibited-attribute and five frame checks. These are not passed criteria; opaque sandboxed previews deliberately prevent some frame inspection. No WCAG conformance certification is claimed.

The [tool-by-tool checklist](PHASE6-CHECKLIST.md) distinguishes route smoke checks from explicitly referenced workflows and lists the other routes. Machine-readable results are in `reports/phase6/final-summary.json`; `tested-files-sha256.json` fingerprints 1,608 source/test/static-output files from the verified workspace.

Intermediate test-harness failures are retained in `reports/phase6/`: exact label-text selectors were corrected to accessible combobox roles, an old assertion was scoped to the relevant column after new explanatory copy was added, and the audit's preference initializer was restricted to the top window so it did not access storage inside deliberately sandboxed frames. Sandbox protection was preserved. Native browser/device/assistive-technology checks listed below were not claimed as passing.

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

### Configured mutation suite

`npm run test:mutation -- --concurrency 2` completed successfully in 52 minutes 43 seconds. It exercised the configured ranges in note line operations, calculators and generators: **997 mutants; 804 killed, 31 timed out, 162 survived, zero errors; mutation score 83.75%**. Timeouts count as detected mutations in Stryker's score. This is a result for those configured logic files, not whole-application mutation coverage.

The survivor report was grouped by source function and representative critical changes reviewed (`reports/phase6/mutation-review.json`). Gaps include non-finite/boundary validation in loan/discount/tip calculations, date and unit boundaries, password/identifier size and range cases, collision estimates, note line-ending choices and language mappings. Some survivors affect messages or may be redundant/equivalent; no blanket harmlessness claim is made. These are retained as test gaps rather than weakened guards or an artificial target score. New data analysis, JSON workers, storage and conversion security were tested by unit/browser regressions but are outside this mutation configuration. The runner cleaned its temporary sandbox.

## Security and dependency review

`npm audit --omit=dev --json` reported **zero production dependency advisories**. The full dependency audit reported **11 moderate / 0 high / 0 critical** entries, all in development chains: minimatch via Stryker/typescript-eslint, and qs via Stryker's typed-rest-client. This counts affected packages and propagated findings, not eleven independent vulnerabilities. No blind upgrade or major-version override was applied. `npm outdated --json` reported 24 available package updates; this is maintenance information, not a vulnerability count.

The source and tests cover sanitized previews, iframe sandbox/CSP, file signatures, ZIP traversal/expansion/encryption limits, CSV formula protection, inert imported spreadsheet formulas, safe filenames, schema validation/quarantine, additive IndexedDB migrations, backup validation, and storage fallback/failure feedback. Internal Atlas storage keys and backup discriminators remain compatible. No telemetry, remote upload, required API, or backend was added.

Browser-local storage is not encryption or a substitute for backups. Native malicious-file fuzzing, every browser decoder, and every possible exhaustion payload were not exhaustively tested.

## Performance observations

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

## Source changes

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

## Coverage and release limitations

Route smoke checks are distinct from functional journeys. Loading every page does not establish that every button and option has been exercised. The accompanying checklist identifies individual route checks and the critical workflow test files. No claim of complete coverage or WCAG conformance is made.

Remaining manual checks include real iOS/Android touch and keyboards, Firefox/WebKit, screen readers, 200–400% zoom in complex editors, OS print/PDF dialogs, actual slow-network conditions, multi-hour memory soak tests, full-size files on low-memory devices, and multiple tabs racing during edits/restore. Chromium viewport emulation is not physical-device testing.

Unsupported or limited behavior includes encrypted/ZIP64/RAR/7z archives, OCR, pixel-perfect document-format round trips, some spreadsheet functions, newer JSON Schema drafts, EXIF editing, and structured dataset comparison. Outlier checks are descriptive heuristics, not forecasts, causal findings or automatic corrections. Banner decoded-image caching still warrants a long-session memory review. The configured production domain must be supplied with `NEXT_PUBLIC_SITE_URL` when publishing; no domain or deployment is asserted.

## Manual acceptance and prioritized backlog

1. On an actual phone, import a representative real file, review types/identifiers, apply and clear a segment, inspect flagged values, export the insight report and confirm a dataset import. Reopen it from My Documents and independently open exported CSV/XLSX/JSON.
2. With keyboard and a screen reader, verify tool inputs, code output scrolling, chart/table switches, dialogs, confirmation, sidebar collapse and theme toggle. Repeat text scaling and complex editor interactions.
3. Before public publishing, set the canonical domain, verify real static-host routing/compression/cache policy and security headers, and inspect print output on supported operating systems.
4. Prioritize compatible development dependency patches, browser diversity, long-session decoded-image cleanup, large-operation worker coverage, and mutation survivors in critical logic. Preserve local-first processing and legacy storage compatibility.
