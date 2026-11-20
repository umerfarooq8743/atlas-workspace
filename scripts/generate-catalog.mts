/*
 * Updates the catalog block in DOCUMENTATION.md from the live registries.
 * and templates in the docs can never drift from what the app ships.
 * Run with: npm run docs:catalog
 */
import fs from "node:fs";
import path from "node:path";
import { BANNER_PRESETS } from "../src/config/banner-presets";
import { PRODUCT_AREAS } from "../src/config/product-areas";
import { getCategory, isNewTool, TOOL_CATEGORIES, TOOLS, toolHref, toolsInCategory } from "../src/config/tool-registry";
import { BANNER_CATEGORIES, BANNER_TEMPLATES } from "../src/features/banners/templates";
import { TEMPLATE_CATEGORIES, TEMPLATE_LIST, type TemplateDefinition } from "../src/features/resume/templates/registry";
import { SUPPORTED_FUNCTIONS } from "../src/features/sheets/domain/formula/evaluate";
import { SHEET_LIMITS } from "../src/features/sheets/domain/model";
import { RECIPES } from "../src/features/intelligence/domain/recipes";
import { COMMANDS } from "../src/features/intelligence/domain/commands";
import { INVOICE_TEMPLATES, TEMPLATE_CATEGORIES as INVOICE_TEMPLATE_CATEGORIES } from "../src/features/invoices/domain/templates";
import { CARD_TEMPLATES, subcategoriesOf } from "../src/features/cards/templates";
// Imported from its defining module: tsx cannot see names re-exported with `export *`.
import { CARD_CATEGORIES } from "../src/features/cards/templates/engine";

/** GitHub heading anchor: lowercase, drop punctuation, spaces become hyphens. */
const anchor = (s: string) => s.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");
const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const lines: string[] = [];
const out = (...l: string[]) => lines.push(...l);

const presetLabel = (id?: string) => {
  const p = BANNER_PRESETS.find((x) => x.id === id);
  return p ? `${p.label} (${p.width}×${p.height})` : "Any size";
};

const layoutLabel = (t: TemplateDefinition) =>
  t.layout.kind === "single" ? "Single column" : `Two columns, ${t.layout.sidebar} sidebar${t.layout.headerInSidebar ? " with name" : ""}`;

out(
  "# Toolnest catalog",
  "",
  "> Generated from the source registries by `npm run docs:catalog`. Do not edit by hand.",
  "",
  `**${TOOLS.length} tools** in ${TOOL_CATEGORIES.length} categories · **${TEMPLATE_LIST.length} resume templates** · **${INVOICE_TEMPLATES.length} invoice templates** · **${CARD_TEMPLATES.length} design studio templates** · **${BANNER_TEMPLATES.length} banner templates** · **${BANNER_PRESETS.length} canvas sizes**`,
  "",
  "Everything runs in the browser. Nothing is uploaded.",
  "",
  "## Contents",
  "",
  "- [Product areas](#product-areas)",
  "- [Tools](#tools)",
  ...TOOL_CATEGORIES.map((c) => `  - [${c.name}](#${anchor(c.name)}) (${toolsInCategory(c.id).length})`),
  "- [Resume templates](#resume-templates)",
  "- [Banner templates](#banner-templates)",
  "- [Banner sizes](#banner-sizes)",
  "- [Invoice templates](#invoice-templates)",
  "- [Design studio templates](#design-studio-templates)",
  "- [Notepad & Code editor](#notepad--code-editor)",
  "- [Smart Data Import & Insights](#smart-data-import--insights)",
  "- [Sheets](#sheets)",
  "- [Writer](#writer)",
  "- [Toolnest Intelligence](#toolnest-intelligence)",
  "",
  "## Product areas",
  "",
  "| Area | What it is for | Start here |",
  "| --- | --- | --- |",
  ...PRODUCT_AREAS.map((a) => `| **${a.name}** | ${esc(a.description)} | ${a.highlights.map((h) => `${h.label} \`${h.href}\``).join("<br>")} |`),
  "",
  "## Tools",
  "",
  "Each tool lives at `/tools/<category>/<slug>/`. 🆕 = added in the current release, ⭐ = popular. A tool may also appear in other categories (\"Also in\").",
  "",
);

for (const c of TOOL_CATEGORIES) {
  const list = TOOLS.filter((t) => t.category === c.id);
  out(`### ${c.name}`, "", esc(c.description), "", "| # | Tool | What it does | Page | Also in |", "| --- | --- | --- | --- | --- |");
  list.forEach((t, i) => {
    const also = (t.alsoIn ?? []).map((x) => getCategory(x).short).join(", ") || "—";
    const note = t.note ? `<br>_Note: ${esc(t.note)}_` : "";
    out(`| ${i + 1} | **${esc(t.name)}**${isNewTool(t) ? " 🆕" : ""}${t.popular ? " ⭐" : ""} | ${esc(t.description)}${note} | \`${toolHref(t)}\` | ${also} |`);
  });
  out("");
}

out(
  "## Resume templates",
  "",
  "All templates render the same resume data through one renderer and paginator, so switching never loses content. ATS = a simple single-column structure that applicant tracking systems read reliably. Pick one at `/resume/templates/` or open one directly with `/resume/?template=<id>`.",
  "",
  "| # | Template | Description | Layout | Categories | ATS | Fonts | Good for |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...TEMPLATE_LIST.map(
    (t, i) =>
      `| ${i + 1} | **${esc(t.name)}** (\`${t.id}\`) | ${esc(t.description)} | ${layoutLabel(t)}${t.look?.photo && t.look.photo !== "none" ? ", photo" : ""} | ${t.categories.map((c) => TEMPLATE_CATEGORIES.find((x) => x.id === c)?.label ?? c).join(", ")} | ${t.atsFriendly ? "✅" : "—"} | ${t.fonts.heading} / ${t.fonts.body} | ${esc(t.roles.join(", "))} |`,
  ),
  "",
  "### Template categories",
  "",
  "| Category | Templates |",
  "| --- | --- |",
  ...TEMPLATE_CATEGORIES.map((c) => `| ${c.label} | ${TEMPLATE_LIST.filter((t) => t.categories.includes(c.id)).map((t) => t.name).join(", ")} |`),
  "",
  "## Banner templates",
  "",
  "Every template is made of editable elements (text, shapes, lines) and adapts to any size. \"Designed for\" is the size it is previewed at by default. Create one at `/banners/?new=1`.",
  "",
  "| # | Template | Description | Category | Designed for |",
  "| --- | --- | --- | --- | --- |",
  ...BANNER_TEMPLATES.map((t, i) => `| ${i + 1} | **${esc(t.name)}** (\`${t.id}\`) | ${esc(t.description)} | ${BANNER_CATEGORIES.find((c) => c.id === t.category)?.label ?? t.category} | ${presetLabel(t.presetId)} |`),
  "",
  "## Banner sizes",
  "",
  "| Preset | Platform | Size (px) | Notes |",
  "| --- | --- | --- | --- |",
  ...BANNER_PRESETS.map((p) => `| ${p.label} | ${p.platform} | ${p.width} × ${p.height} | ${esc(p.note ?? (p.zones.length ? p.zones.map((z) => z.label).join("; ") : "—"))} |`),
  "",
  "## Invoice templates",
  "",
  `${INVOICE_TEMPLATES.length} templates at \`/invoices/\`, in ${INVOICE_TEMPLATE_CATEGORIES.length} styles. Every template supports invoices, quotations, receipts and proforma invoices, any brand colour, a logo, a signature and a payment QR.`,
  "",
  "| Template | Style | Description |",
  "| --- | --- | --- |",
  ...INVOICE_TEMPLATES.map((t) => `| **${t.label}** | ${t.category} | ${esc(t.description)} |`),
  "",
  "## Design studio templates",
  "",
  `${CARD_TEMPLATES.length} templates built on the Banner Studio canvas engine, so every layer stays editable after the quick-fill step. Each opens with realistic sample content.`,
  "",
  "| Category | Studio | Templates | Occasions |",
  "| --- | --- | --- | --- |",
  ...CARD_CATEGORIES.map((c) => {
    const route = c.id === "certificate" ? "/certificates/" : c.id === "menu" ? "/menus/" : c.id === "post" || c.id === "poster" ? "/marketing/" : "/cards/";
    const occ = subcategoriesOf(c.id).map((o) => `${o.label} (${o.count})`).join(", ");
    return `| **${c.label}** | \`${route}\` | ${CARD_TEMPLATES.filter((t) => t.category === c.id).length} | ${esc(occ || "—")} |`;
  }),
  "",
  ...CARD_CATEGORIES.flatMap((c) => {
    const list = CARD_TEMPLATES.filter((t) => t.category === c.id);
    return [
      `<details><summary><strong>${c.label}</strong> (${list.length})</summary>`,
      "",
      "| Template | Occasion | Default size | Other sizes |",
      "| --- | --- | --- | --- |",
      ...list.map((t) => `| ${esc(t.name)} | ${esc(t.subcategory ?? "—")} | ${presetLabel(t.presetId)} | ${esc((t.sizes ?? []).slice(1).map((id) => presetLabel(id)).join(", ") || "—")} |`),
      "",
      "</details>",
      "",
    ];
  }),
  "## Notepad & Code editor",
  "",
  "Open at `/notes/`. Every note can switch between two editors.",
  "",
  "| Feature | Markdown note | Code file (Notepad++ style) |",
  "| --- | --- | --- |",
  "| Formatting | Bold, italic, headings, lists, checklists, quotes, links | — |",
  "| Preview | Edit / split / preview | — |",
  "| Line numbers, folding, bracket matching | — | ✅ |",
  "| Syntax highlighting | — | Plain text, Markdown, JavaScript, TypeScript, JSON, HTML, CSS, XML, SQL |",
  "| Find & replace (regex, case, whole word) | — | Ctrl+F / Ctrl+H |",
  "| Go to line | — | Ctrl+G |",
  "| Multi-cursor / column selection | — | Ctrl+click / Alt+drag |",
  "| Line commands | — | Duplicate Ctrl+D, delete Ctrl+L, move Ctrl+Shift+↑↓, comment Ctrl+Q |",
  "| Line operations | — | Sort (A→Z, Z→A, natural, length), reverse, remove duplicates/empty lines, trim, tabs↔spaces, UPPER/lower/Title/iNVERT case, join, number lines |",
  "| View options | — | Word wrap, show whitespace, tab size 2/4/8, zoom 70–200% |",
  "| Files | Download .md / .txt | Open local files, Save as with the right extension, LF / CRLF / CR line endings |",
  "| Status bar | Words, characters, reading time | Ln, Col, selection, lines, length, EOL, UTF-8 |",
  "| Tabs, tags, pin, favourite, trash, backup | ✅ | ✅ |",
  "",
  "## Smart Data Import & Insights",
  "",
  "Open at `/data-import/`. Files are processed on the device; nothing is uploaded.",
  "",
  "| Step | What you can do |",
  "| --- | --- |",
  "| 1. Upload | CSV, TSV, XLSX or XLS up to 25 MB / 100,000 rows / 500 columns. Choose the worksheet, header row and CSV separator; see the original rows unchanged. |",
  "| 2. Profile | Rows, columns, empty rows, duplicate rows, missing cells, quality score; per column: detected type, filled %, distinct values, examples, numeric/date ranges and warnings. |",
  "| 3. Map columns | Include/exclude, rename, change type, date order, required, analyse and role; select all/none/recommended; reset. |",
  "| 4. Review & clean | Trim spaces, remove empty rows, duplicates by identical rows or key columns, handle invalid and missing values, fix cells with undo; before/after counts; problems report. |",
  "| 5. Analyse | Group by any column; count, sum, average, min or max; date buckets; histograms; filter; bar, column, line and donut charts with table views. |",
  "| 6. Import | Confirmation summary and explicit consent; saved to My Documents. Export CSV, Excel, JSON and a summary at any time. |",
  "",
  "## Sheets",
  "",
  "Open at `/sheets/`. A spreadsheet editor that runs entirely in the browser. It is not a full Microsoft Excel replacement; the supported features are listed here.",
  "",
  `**${SUPPORTED_FUNCTIONS.length} supported functions:** ${SUPPORTED_FUNCTIONS.map((f) => `\`${f}\``).join(", ")}.`,
  "",
  "Operators: `+ - * / ^ & = <> < > <= >=`, unary minus, `%`, parentheses; cell references (`A1`, `$A$1`, `A$1`), ranges (`A1:B9`), whole columns (`A:A`) and other sheets (`Sheet2!A1`, `'Q1 Sales'!A1`). Errors: `#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?`, `#NUM!`, `#N/A`, and `#CIRC!` for circular references.",
  "",
  "| Area | What you can do |",
  "| --- | --- |",
  "| Workbooks | Create, rename, duplicate, delete; autosave; listed in My Documents and included in backups. |",
  "| Sheets | Add, rename (formulas follow), duplicate, reorder, delete with confirmation (formulas that used it show #REF!). |",
  "| Editing | Type or use the formula bar; F2; Enter/Tab/arrows; Ctrl+arrows; range selection; copy/cut/paste (tab-separated text from other apps too); fill down/right; undo/redo; right-click menus. |",
  "| Rows & columns | Insert/delete (formulas adjust), resize, fit width, hide/unhide columns, freeze top rows/left columns, add rows. |",
  "| Formatting | Bold, italic, underline, strikethrough, text and fill colour, alignment, wrap, borders; General, Number, Currency, Percent, Date, Date & time and Text formats with decimals. |",
  "| Data | Sort A→Z/Z→A (blanks last, header row kept), filters by values, blank/non-blank or type, find & replace, go to cell. |",
  "| Charts | Column, bar, line and donut charts from a range, updated live, with a table view. |",
  "| Import | CSV/TSV, XLSX, XLS (or a Smart Data Import dataset) as a new workbook or as new sheets. |",
  "| Export | XLSX (values, formulas with results, number formats, widths, hidden columns, filters), CSV (formula-injection protected), PDF, and an Toolnest file that keeps all formatting. |",
  `| Limits | ${SHEET_LIMITS.maxRows.toLocaleString("en-US")} rows × ${SHEET_LIMITS.maxCols} columns per sheet, ${SHEET_LIMITS.maxSheets} sheets, ${SHEET_LIMITS.maxCells.toLocaleString("en-US")} filled cells per workbook, ${SHEET_LIMITS.maxCellChars.toLocaleString("en-US")} characters per cell. |`,
  "",
  "## Writer",
  "",
  "Open at `/writer/`. A Word-style editor that runs in the browser. It is not Microsoft Word and doesn't promise pixel-perfect compatibility.",
  "",
  "| Area | What you can do |",
  "| --- | --- |",
  "| Documents | Create, rename, duplicate, delete; autosave; restore unsaved work after a failed save; listed in My Documents and included in backups. |",
  "| Text | Bold, italic, underline, strikethrough, font size, text colour, highlight, alignment, indentation, line spacing; Normal, Heading 1–6, Quote and Code styles. |",
  "| Structure | Bulleted and numbered lists with nesting, tables (rows, columns, header row, merge/split, cell colour, resizing), images (insert, paste, drop, resize, alt text), links (web, email, phone only), page breaks, horizontal lines. |",
  "| Tools | Undo/redo, find & replace, word and character counts, keyboard shortcuts help (Ctrl+/). |",
  "| Page setup | A4 or Letter, portrait or landscape, margins, header and footer text, page numbers, no header/footer on the first page. The editor shows page width and manual breaks; exports decide the other page boundaries. |",
  "| Import | .docx (with an import report of what can't be kept, such as tracked changes, comments, fields, text boxes, columns, equations and macros), .txt and .md. |",
  "| Export | Editable .docx (styles, lists, tables, images, page setup, header/footer with page-number fields), PDF, plain text, and an Toolnest file. |",
  "",
);

out("## Toolnest Intelligence", "", `Local workspace reviews at \`/intelligence/\`, ${COMMANDS.length} predefined command intents at \`/intelligence/ask/\`, and ${RECIPES.length} recipes at \`/intelligence/automations/\`. Scans use actual saved records, explain findings and disclose checks not performed. Dataset cleaning and document organization create approved copies; originals stay unchanged. No LLM, remote inference, server or account. See [Intelligence guide](INTELLIGENCE.md) for methods, limits and privacy.`, "", "| Recipe | Category | Behavior |", "| --- | --- | --- |", ...RECIPES.map((r) => `| **${r.name}** | ${r.category} | ${r.description} |`), "", "Supported command examples: " + COMMANDS.map((c) => `\`${c.label}\``).join("; ") + ".", "");

const file = path.join(process.cwd(), "DOCUMENTATION.md");
const original = fs.readFileSync(file, "utf8");
const marker = /<!-- BEGIN:TOOLNEST-CATALOG -->[\s\S]*?<!-- END:TOOLNEST-CATALOG -->/;
if (!marker.test(original)) throw new Error("DOCUMENTATION.md is missing its catalog markers; no additional Markdown file was created.");
const catalog = lines.map((line, index) => index === 0 ? "## Full catalog" : /^#{1,5} /.test(line) ? `#${line}` : line).join("\n").replaceAll("(INTELLIGENCE.md)", "(DOCUMENTATION.md#intelligence-guide)");
fs.writeFileSync(file, original.replace(marker, `<!-- BEGIN:TOOLNEST-CATALOG -->\n${catalog}\n<!-- END:TOOLNEST-CATALOG -->`));
console.log(`Updated ${path.relative(process.cwd(), file)}: ${TOOLS.length} tools, ${TEMPLATE_LIST.length} resume templates, ${INVOICE_TEMPLATES.length} invoice templates, ${CARD_TEMPLATES.length} design studio templates, ${BANNER_TEMPLATES.length} banner templates.`);
