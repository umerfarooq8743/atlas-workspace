# Phase 5: tool audit and delivery report

## Scope and evidence

The source inventory contains 113 unique canonical tools in seven categories. Category cross-listings are aliases for discovery, not duplicate tools. All registered slugs resolve to a custom implementation or a transform definition. `docs/CATALOG.md` is generated with `npm run docs:catalog`; the detailed source inventory follows below.

Status "existing / complete" means the advertised operation has a concrete implementation in this bounded source audit. It is not a claim of exhaustive Phase 6 acceptance. Runtime results and exceptions are recorded separately below.

## Earlier phase evidence

| Area | Evidence | Finding |
| --- | --- | --- |
| Core, resumes, banners, notes and documents | `src/app/(workspace)`, `src/features/resume`, `banners`, `notes`, `documents`; corresponding unit and browser tests | Implemented, not placeholder routes |
| Phase 2 document conversion | Ten registry entries; `src/features/convert/domain`; conversion integration/E2E tests | Implemented; no OCR, encrypted PDFs or exact Word layout fidelity claimed |
| Spreadsheet editor | `/sheets/`; `src/features/sheets/domain`; formula/import/export/editor tests | Implemented with documented limits |
| Writer and data workflow | `/writer/`, `/data-import/`; `src/features/writer`, `src/features/data`; dedicated tests | Implemented; existing APIs reused |

The repository does not contain signed acceptance records or complete specifications for numbered Phases 1-4. Source, routes and tests establish the implemented capabilities above; phase acceptance is not inferred.

## Candidate inventory and priority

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

## New and repaired behavior

- `/tools/pdf/zip-archive/`: create bundles, inspect entries and download individual files; valid empty ZIPs are recognized. No automatic execution, preview or disk extraction.
- `/tools/pdf/batch-file-renamer/`: preserve extensions, show original/proposed names, copy proposed filenames and download renamed copies in a ZIP. Unsafe characters, device names and prototype-shaped names are cleaned; case-insensitive collisions receive numbers.
- Both share a worker engine with 30-second termination, cancellation and cleanup. Limits: 200 input files / 25 MB total; ZIP input 25 MB, 1,000 entries, 64 MB expanded, 25 MB per entry. No ZIP64, encryption, RAR or 7z.
- Regex Find & Replace is moved off the UI thread. Plain matching keeps literal replacement semantics. Large inputs/possible output are rejected before processing.
- Legacy CSV export now protects formula-like text and headers using the existing dataset helper. This can prefix text such as `-2` with an apostrophe; source data is not modified.
- No npm dependency added. `fflate`, browser Workers, the existing download helpers and shared UI components are reused.

## Verification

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

The final splash/default-dark production run passed 21 browser checks; lint, typecheck and the 145-page build passed. Detailed results are recorded in [the delivery report](DELIVERY-REPORT.md).

## Canonical source inventory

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

## Changed files and dependency impact

- New file-tool logic/UI: `src/features/files/domain/rename.ts`, `src/features/files/components/file-tools.tsx`, `src/features/files/hooks/use-archive-job.ts`, `src/features/files/workers/archive.worker.ts`.
- Reused/hardened ZIP domain: `src/features/files/domain/archive.ts`; the existing conversion ZIP reader and `fflate` dependency are reused.
- Tool integration: `src/config/tool-registry.ts`, `src/features/tools/components/tool-renderer.tsx`.
- Repairs: `src/features/tools/transformations/csv.ts`, `src/features/tools/components/custom/csv-viewer.tsx`, `src/features/tools/components/custom/find-replace.tsx`, `src/features/tools/workers/find-replace.worker.ts`.
- Checks/configuration: file-tool and CSV unit tests, `tests/e2e/file-tools.spec.ts`, `stryker.phase5.config.json`, `vitest.phase5-mutation.config.mts`, the Phase 5 mutation script in `package.json`; `tsconfig.json` excludes generated exports and mutation sandboxes.
- Documentation: `README.md`, generated `docs/CATALOG.md`, this audit report and `docs/DELIVERY-REPORT.md`.
- No dependency was added. Additional branding/UI files are listed in the delivery report.

## Remaining gaps and gate

- Structured dataset comparison and EXIF/GPS metadata editing are deliberately deferred, not represented as existing tools.
- ZIP64/encrypted archives, OCR, remote storage/sync and full Office rendering fidelity remain unsupported.
- The earlier UI redesign is preserved. Homepage and sidebar changes were additionally requested; their 12 targeted browser checks passed before Phase 5 changes.
- Stop after Phase 5. Final full-application acceptance, accessibility/performance certification and Phase 6 QA require the user's explicit approval. No Phase 6 work is claimed.
