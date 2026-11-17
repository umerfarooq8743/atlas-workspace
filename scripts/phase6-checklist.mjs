// Run after completed browser audits: node --import tsx scripts/phase6-checklist.mjs
import { readFile, writeFile, readdir } from "node:fs/promises";
import { TOOLS, toolHref } from "../src/config/tool-registry.ts";
const read = async (name) => JSON.parse(await readFile(`reports/phase6/${name}.json`, "utf8"));
const desktop = await read("browser-accessibility");
const mobile = await read("browser-mobile");
const responsive = await read("browser-responsive");
const data = await read("data-accessibility");
if ([desktop, mobile].some((r) => r.results.length !== r.routes.length) || responsive.results.length !== 160 || data.length !== 8) throw new Error("Browser audit is incomplete; refusing to publish a complete checklist.");
const results = [...desktop.results, ...mobile.results, ...responsive.results];
const failed = (r) => Boolean(r.error || r.status !== 200 || r.errors.length || r.failedAssets.length || r.remoteOrigins.length || r.scrollWidth > r.width + 1);
const desktopByRoute = new Map(desktop.results.map((r) => [r.route, r]));
const mobileByRoute = new Map(mobile.results.map((r) => [r.route, r]));
const files = await readdir("tests/e2e");
const sources = await Promise.all(files.filter((f) => f.endsWith(".spec.ts")).map(async (f) => [f, await readFile(`tests/e2e/${f}`, "utf8")]));
const escape = (s) => s.replaceAll("|", "\\|");
const status = (r) => !r ? "Not checked" : failed(r) ? "Review required" : "Pass";
const axeStatus = (r) => !r?.accessibility ? "Not checked" : r.accessibility.violations.length ? `${r.accessibility.violations.length} rules flagged` : "No violations detected";
const lines = [
  "# Phase 6 verification checklist", "",
  "Generated from the completed production browser audit artifacts by `node --import tsx scripts/phase6-checklist.mjs`.", "",
  "A route pass means HTTP 200, expected page/empty state rendered, no page errors, no failed assets, no unexpected remote requests, and no document overflow. It does not mean every control or option was exercised. Accessibility results are automated axe checks, not WCAG certification. Workflow references identify source files containing the tool slug; inspect their assertions for the exact exercised behavior.", "",
  `- ${desktop.results.length} desktop routes and ${mobile.results.length} mobile routes.`,
  `- ${responsive.results.length} representative route/theme/width combinations; 320, 390, 768, 1440, 1920px in Light and Dark.`,
  "- Eight additional populated Data Import accessibility checks: Profile and Analyse at 320/1440px in both themes.",
  `- Route/layout/runtime findings: ${results.filter(failed).length}.`,
  `- Automated accessibility violations across these scans: ${results.reduce((n, r) => n + (r.accessibility?.violations.length ?? 0), 0) + data.reduce((n, r) => n + r.violations.length, 0)} rule occurrences.`, "",
  "## Tool-by-tool", "",
  "| Tool / canonical route | Desktop 1440 | Mobile 320 | Axe, Dark 1440 | Explicit E2E references |", "| --- | --- | --- | --- | --- |",
];
for (const tool of TOOLS) {
  const route = toolHref(tool);
  const references = sources.filter(([, text]) => text.includes(tool.slug)).map(([name]) => `[${name}](../tests/e2e/${name})`).join(", ") || "No individual workflow reference; route smoke only";
  lines.push(`| ${escape(tool.name)} · ${route} | ${status(desktopByRoute.get(route))} | ${status(mobileByRoute.get(route))} | ${axeStatus(desktopByRoute.get(route))} | ${references} |`);
}
lines.push("", "## Other routes", "", "| Route | Desktop | Mobile | Axe, Dark 1440 |", "| --- | --- | --- | --- |");
const tools = new Set(TOOLS.map(toolHref));
for (const route of desktop.routes.filter((r) => !tools.has(r))) lines.push(`| ${route} | ${status(desktopByRoute.get(route))} | ${status(mobileByRoute.get(route))} | ${axeStatus(desktopByRoute.get(route))} |`);
lines.push("", "## Functional journey coverage", "", "| Area | Assertions exercised | Test sources |", "| --- | --- | --- |");
const workflows = [
  ["Discovery & shell", "Homepage and module links, search/palette, categories, templates, saved-document continuation, collapse/theme persistence, intro prepaint/Escape/session/reduced-motion", "platform.spec.ts, tools.spec.ts, premium-ui.spec.ts, card-icons.spec.ts"],
  ["Resume", "Create/edit/reload, template changes, long Unicode pagination, JSON import/export, print-view preparation", "resume.spec.ts, platform.spec.ts"],
  ["Banners & notes", "Create/reopen/edit, real PNG dimensions, Markdown export, document search, backup import, invalid imports and storage fallback", "workspace.spec.ts, platform.spec.ts"],
  ["Writer", "Formatting and shortcuts; tables/images/links; autosave/reload; real DOCX/PDF/TXT artifacts reopened by parsers; import errors; keyboard and narrow screens", "writer.spec.ts"],
  ["Sheets", "Values/formulas/recalculation, history, formats, sheets/ranges, import/export and responsive editor", "sheets.spec.ts"],
  ["Data import", "CSV/XLSX/sheet/header detection, profiling, mapping, corrections/deduplication, charts, cancellation, explicit import, persistence, actual exports and failed save", "data-import.spec.ts"],
  ["Data intelligence upgrade", "Filtered statistics/chart/report, true report JSON contents, zero unconfirmed saved datasets, IQR signals, worker use/recovery, populated views in two themes at four widths", "data-intelligence.spec.ts"],
  ["Conversion", "PDF/DOCX/XLSX/CSV/text flows, real outputs, Unicode, malformed/disguised/oversized files, optimization and file inspection", "convert.spec.ts"],
  ["Files & regressions", "ZIP/rename safety and outputs, regex/JSON timeouts, blocked Markdown requests, blob cleanup, static prefetch routing, 16 mobile overflow regressions", "file-tools.spec.ts, release-regression.spec.ts, tool-layout-regression.spec.ts"],
];
for (const row of workflows) lines.push(`| ${row.map(escape).join(" | ")} |`);
lines.push("", "Not exhaustively checked: every combination of every tool control, physical devices, other browser engines, assistive technologies, maximum files, long-running memory behavior, native print dialogs and all concurrent-tab races. See [the release report](PHASE6-RELEASE-REPORT.md) for remaining limits and manual acceptance steps.", "");
const target = "AUDIT-REPORT.md";
const original = await readFile(target, "utf8");
const marker = /<!-- BEGIN:TOOLNEST-CHECKLIST -->[\s\S]*?<!-- END:TOOLNEST-CHECKLIST -->/;
if (!marker.test(original)) throw new Error("AUDIT-REPORT.md is missing its checklist markers; no additional Markdown file was created.");
const checklist = lines.map((line, index) => index === 0 ? "## Phase 6 route and workflow checklist" : /^#{1,5} /.test(line) ? `#${line}` : line).join("\n").replaceAll("(../tests/", "(tests/").replaceAll("(PHASE6-RELEASE-REPORT.md)", "(AUDIT-REPORT.md#historical-phase-6-release-verification)");
await writeFile(target, original.replace(marker, `<!-- BEGIN:TOOLNEST-CHECKLIST -->\n${checklist}\n<!-- END:TOOLNEST-CHECKLIST -->`));
console.log(`Checklist: ${TOOLS.length} tools, ${desktop.routes.length} routes, ${results.length} route/view checks, ${data.length} populated accessibility checks.`);
