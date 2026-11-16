# Phase 6 verification checklist

Generated from the completed production browser audit artifacts by `node --import tsx scripts/phase6-checklist.mjs`.

A route pass means HTTP 200, expected page/empty state rendered, no page errors, no failed assets, no unexpected remote requests, and no document overflow. It does not mean every control or option was exercised. Accessibility results are automated axe checks, not WCAG certification. Workflow references identify source files containing the tool slug; inspect their assertions for the exact exercised behavior.

- 138 desktop routes and 138 mobile routes.
- 160 representative route/theme/width combinations; 320, 390, 768, 1440, 1920px in Light and Dark.
- Eight additional populated Data Import accessibility checks: Profile and Analyse at 320/1440px in both themes.
- Route/layout/runtime findings: 0.
- Automated accessibility violations across these scans: 0 rule occurrences.

## Tool-by-tool

| Tool / canonical route | Desktop 1440 | Mobile 320 | Axe, Dark 1440 | Explicit E2E references |
| --- | --- | --- | --- | --- |
| ZIP Archive Creator & Extractor · /tools/pdf/zip-archive/ | Pass | Pass | No violations detected | [file-tools.spec.ts](../tests/e2e/file-tools.spec.ts) |
| Batch File Renamer · /tools/pdf/batch-file-renamer/ | Pass | Pass | No violations detected | [file-tools.spec.ts](../tests/e2e/file-tools.spec.ts) |
| Case Converter · /tools/text/case-converter/ | Pass | Pass | No violations detected | [tools.spec.ts](../tests/e2e/tools.spec.ts) |
| Word & Character Counter · /tools/text/word-counter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Text Compare & Diff · /tools/text/text-diff/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Find & Replace · /tools/text/find-replace/ | Pass | Pass | No violations detected | [file-tools.spec.ts](../tests/e2e/file-tools.spec.ts) |
| Trim Whitespace · /tools/text/trim-whitespace/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Remove Duplicate Lines · /tools/text/remove-duplicate-lines/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Sort Lines · /tools/text/sort-lines/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Remove Empty Lines · /tools/text/remove-empty-lines/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Reverse Text · /tools/text/reverse-text/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Add Line Numbers · /tools/text/add-line-numbers/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Add Prefix & Suffix · /tools/text/prefix-suffix/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Normalize Line Endings · /tools/text/normalize-line-endings/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Tabs ↔ Spaces · /tools/text/tabs-spaces/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Extract Unique Words · /tools/text/unique-words/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Slug Generator · /tools/text/slug-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML Entity Encoder / Decoder · /tools/web/html-entities/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Unicode Inspector · /tools/text/unicode-inspector/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Lorem Ipsum Generator · /tools/text/lorem-ipsum/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Formatter · /tools/json/json-formatter/ | Pass | Pass | No violations detected | [tools.spec.ts](../tests/e2e/tools.spec.ts) |
| JSON Validator · /tools/json/json-validator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Minifier · /tools/json/json-minifier/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Viewer · /tools/json/json-viewer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Tree Explorer · /tools/json/json-tree/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON to CSV · /tools/json/json-to-csv/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSV to JSON · /tools/json/csv-to-json/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON to YAML · /tools/json/json-to-yaml/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| YAML to JSON · /tools/json/yaml-to-json/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Path Query · /tools/json/json-path/ | Pass | Pass | No violations detected | [release-regression.spec.ts](../tests/e2e/release-regression.spec.ts) |
| JSON Diff · /tools/json/json-diff/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Schema Validator · /tools/json/json-schema-validator/ | Pass | Pass | No violations detected | [release-regression.spec.ts](../tests/e2e/release-regression.spec.ts) |
| JSON Escape / Unescape · /tools/json/json-escape/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON Array ↔ Object · /tools/json/json-array-object/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| HTML Formatter · /tools/web/html-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML Minifier · /tools/web/html-minifier/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML Preview · /tools/web/html-preview/ | Pass | Pass | No violations detected | [tools.spec.ts](../tests/e2e/tools.spec.ts) |
| HTML Sanitizer Preview · /tools/web/html-sanitizer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSS Formatter · /tools/web/css-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSS Minifier · /tools/web/css-minifier/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Color Converter · /tools/web/color-converter/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| CSS Gradient Generator · /tools/web/gradient-generator/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Box Shadow Generator · /tools/web/box-shadow-generator/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Flexbox & Grid Playground · /tools/web/flex-grid-helper/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| CSS Unit Converter · /tools/web/css-unit-converter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML/CSS Snippet Playground · /tools/web/snippet-preview/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JavaScript / TypeScript Formatter · /tools/developer/js-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| URL Encoder / Decoder · /tools/developer/url-encoder/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Base64 Encoder / Decoder · /tools/developer/base64/ | Pass | Pass | No violations detected | [release-regression.spec.ts](../tests/e2e/release-regression.spec.ts), [writer.spec.ts](../tests/e2e/writer.spec.ts) |
| JWT Decoder · /tools/developer/jwt-decoder/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| UUID Generator · /tools/developer/uuid-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Hash Generator · /tools/developer/hash-generator/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Unix Timestamp Converter · /tools/developer/timestamp-converter/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Date & Time Converter · /tools/developer/datetime-converter/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Regex Tester · /tools/developer/regex-tester/ | Pass | Pass | No violations detected | [tools.spec.ts](../tests/e2e/tools.spec.ts) |
| Markdown Preview · /tools/developer/markdown-preview/ | Pass | Pass | No violations detected | [release-regression.spec.ts](../tests/e2e/release-regression.spec.ts) |
| XML Formatter & Validator · /tools/developer/xml-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| SQL Formatter · /tools/developer/sql-formatter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| QR Code Generator · /tools/image/qr-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Image Converter · /tools/image/image-converter/ | Pass | Pass | No violations detected | [release-regression.spec.ts](../tests/e2e/release-regression.spec.ts) |
| Image Resizer · /tools/image/image-resizer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Image to Base64 · /tools/image/image-to-base64/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Colour Palette Extractor · /tools/image/palette-extractor/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| JSON to TypeScript · /tools/json/json-to-typescript/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| HTML to Markdown · /tools/text/html-to-markdown/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Markdown to HTML · /tools/text/markdown-to-html/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Markdown to Plain Text · /tools/text/markdown-to-text/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Text Cleaner · /tools/text/text-cleaner/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Slug to Text · /tools/text/slug-to-text/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Password Generator · /tools/developer/password-generator/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| ULID & Nano ID Generator · /tools/developer/id-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Cron Expression Helper · /tools/developer/cron-helper/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Semantic Version Compare · /tools/developer/semver-compare/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| URL & Query String Parser · /tools/developer/url-parser/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| HTTP Header Inspector · /tools/developer/http-headers/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| .env Parser · /tools/developer/env-parser/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| .gitignore Generator · /tools/developer/gitignore-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| SVG Optimizer · /tools/image/svg-optimizer/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Merge PDFs · /tools/pdf/pdf-merge/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| Split & Extract PDF Pages · /tools/pdf/pdf-split/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Rotate PDF Pages · /tools/pdf/pdf-rotate/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Add Page Numbers to PDF · /tools/pdf/pdf-page-numbers/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| PDF Watermark · /tools/pdf/pdf-watermark/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Images to PDF · /tools/pdf/image-to-pdf/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| PDF Metadata Viewer & Editor · /tools/pdf/pdf-metadata/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Text to PDF · /tools/pdf/text-to-pdf/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| CSV Viewer & Cleaner · /tools/pdf/csv-viewer/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| Image Compressor · /tools/image/image-compressor/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Image Cropper · /tools/image/image-cropper/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| Favicon Generator · /tools/image/favicon-generator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| SVG to PNG · /tools/image/svg-to-png/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Social Media Image Sizes · /tools/image/social-image-sizes/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| Percentage Calculator · /tools/productivity/percentage-calculator/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| Discount Calculator · /tools/productivity/discount-calculator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Tip & Split Bill Calculator · /tools/productivity/tip-calculator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Loan Calculator · /tools/productivity/loan-calculator/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| Date Calculator · /tools/productivity/date-calculator/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Unit Converter · /tools/productivity/unit-converter/ | Pass | Pass | No violations detected | [platform.spec.ts](../tests/e2e/platform.spec.ts) |
| File Size Converter · /tools/productivity/data-size-converter/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| World Clock & Time Zone Planner · /tools/productivity/world-clock/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| Pomodoro Timer · /tools/productivity/pomodoro-timer/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Stopwatch & Countdown · /tools/productivity/stopwatch-timer/ | Pass | Pass | No violations detected | [tool-layout-regression.spec.ts](../tests/e2e/tool-layout-regression.spec.ts) |
| Random Number & Picker · /tools/productivity/random-picker/ | Pass | Pass | No violations detected | No individual workflow reference; route smoke only |
| PDF to Word (DOCX) · /tools/pdf/pdf-to-docx/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| Word to PDF · /tools/pdf/docx-to-pdf/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| Word to Plain Text · /tools/pdf/docx-to-text/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| Text to Word (DOCX) · /tools/pdf/txt-to-docx/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| Excel to CSV · /tools/pdf/xlsx-to-csv/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| CSV to Excel · /tools/pdf/csv-to-xlsx/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| Excel & CSV to PDF · /tools/pdf/spreadsheet-to-pdf/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| PDF Table Extractor · /tools/pdf/pdf-table-extractor/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| Optimise PDF · /tools/pdf/pdf-optimize/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |
| File Inspector & Validator · /tools/pdf/file-inspector/ | Pass | Pass | No violations detected | [convert.spec.ts](../tests/e2e/convert.spec.ts) |

## Other routes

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

## Functional journey coverage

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

Not exhaustively checked: every combination of every tool control, physical devices, other browser engines, assistive technologies, maximum files, long-running memory behavior, native print dialogs and all concurrent-tab races. See [the release report](PHASE6-RELEASE-REPORT.md) for remaining limits and manual acceptance steps.
