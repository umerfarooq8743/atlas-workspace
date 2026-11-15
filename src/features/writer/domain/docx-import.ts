import { readDocx } from "@/features/convert/domain/docx-read";
import { readZipDirectory, readZipEntry } from "@/features/convert/domain/zip";
import type { Block, DocModel, ListItem, Run } from "@/features/convert/domain/model";
import { readTextFile, textToModel } from "@/features/convert/domain/text";
import type { InputFile } from "@/features/convert/domain/detect";
import { describeReport, sanitizeContent, type PMMark, type PMNode } from "./content";

/*
 * DOCX / TXT → Writer content, reusing Phase 2's safe readers:
 * the archive is checked for ZIP bombs, unsafe paths and encryption;
 * mammoth converts it without running macros or fetching external files;
 * the result is turned into a model and then into editor JSON (never HTML
 * injected into the page) and sanitized.
 *
 * `detectDocxFeatures` looks inside the file for things that can't be
 * preserved, so the import report says what was lost instead of losing it
 * silently.
 */

function runsToNodes(runs: Run[]): PMNode[] {
  const out: PMNode[] = [];
  for (const r of runs) {
    const marks: PMMark[] = [];
    if (r.bold) marks.push({ type: "bold" });
    if (r.italic) marks.push({ type: "italic" });
    if (r.underline) marks.push({ type: "underline" });
    if (r.link) marks.push({ type: "link", attrs: { href: r.link } });
    const parts = r.text.split("\n");
    parts.forEach((p, i) => {
      if (i > 0) out.push({ type: "hardBreak" });
      if (p) out.push(marks.length ? { type: "text", text: p, marks } : { type: "text", text: p });
    });
  }
  return out;
}

function para(runs: Run[]): PMNode {
  const content = runsToNodes(runs);
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

/** Builds nested list nodes from flat items with levels. */
function buildList(items: ListItem[], ordered: boolean): PMNode {
  const make = (): PMNode => ({ type: ordered ? "orderedList" : "bulletList", content: [] });
  const root = make();
  const stack: Array<{ list: PMNode; level: number }> = [{ list: root, level: 0 }];
  for (const item of items) {
    while (stack.length > 1 && stack[stack.length - 1]!.level > item.level) stack.pop();
    let top = stack[stack.length - 1]!;
    if (item.level > top.level) {
      // A deeper item hangs off the previous item of the current list.
      const last = top.list.content![top.list.content!.length - 1];
      if (last) {
        const nested = make();
        last.content = [...(last.content ?? []), nested];
        stack.push({ list: nested, level: item.level });
        top = stack[stack.length - 1]!;
      }
    }
    top.list.content!.push({ type: "listItem", content: [para(item.runs)] });
  }
  return root;
}

/** Phase 2 document model → editor JSON. */
export function modelToContent(model: DocModel): PMNode {
  const content: PMNode[] = [];
  for (const b of model.blocks as Block[]) {
    switch (b.kind) {
      case "heading": {
        const nodes = runsToNodes(b.runs);
        content.push({ type: "heading", attrs: { level: b.level }, ...(nodes.length ? { content: nodes } : {}) });
        break;
      }
      case "paragraph":
        content.push(para(b.runs));
        break;
      case "list":
        if (b.items.length) content.push(buildList(b.items, b.ordered));
        break;
      case "table": {
        const width = Math.max(1, ...b.rows.map((r) => r.length));
        content.push({
          type: "table",
          content: b.rows.map((row) => ({
            type: "tableRow",
            content: Array.from({ length: width }, (_, i) => ({ type: "tableCell", content: [para(row[i] ?? [])] })),
          })),
        });
        break;
      }
      case "image": {
        const scale = Math.min(1, 600 / Math.max(1, b.width));
        content.push({ type: "image", attrs: { src: `data:${b.mime};base64,${bytesToBase64(b.data)}`, alt: b.alt, width: Math.round(b.width * scale), height: Math.round(b.height * scale) } });
        break;
      }
      case "pageBreak":
        content.push({ type: "pageBreak" });
        break;
    }
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

/* ----------------------------- Feature detection ----------------------------- */

export interface DocxFeatures {
  trackedChanges: boolean;
  comments: boolean;
  headersFooters: boolean;
  footnotes: boolean;
  embeddedObjects: boolean;
  fields: boolean;
  textBoxes: boolean;
  columns: boolean;
  equations: boolean;
  charts: boolean;
  macros: boolean;
}

export function detectDocxFeatures(bytes: Uint8Array): DocxFeatures {
  const entries = readZipDirectory(bytes).map((e) => e.name);
  const has = (re: RegExp) => entries.some((n) => re.test(n));
  const xml = new TextDecoder().decode(readZipEntry(bytes, "word/document.xml") ?? new Uint8Array());
  return {
    trackedChanges: /<w:(ins|del|moveFrom|moveTo)\b/.test(xml),
    comments: has(/^word\/comments\.xml$/) || /<w:commentReference\b/.test(xml),
    headersFooters: has(/^word\/(header|footer)\d*\.xml$/),
    footnotes: /<w:(footnoteReference|endnoteReference)\b/.test(xml),
    embeddedObjects: has(/^word\/embeddings\//) || /<w:object\b|<o:OLEObject\b/.test(xml),
    fields: /<w:fldChar\b|<w:fldSimple\b/.test(xml),
    textBoxes: /<w:txbxContent\b/.test(xml),
    columns: /<w:cols\b[^>]*w:num="([2-9]|\d\d)"/.test(xml),
    equations: /<m:oMath/.test(xml),
    charts: has(/^word\/(charts|diagrams)\//),
    macros: has(/(^|\/)vbaProject\.bin$/i),
  };
}

export function describeFeatures(f: DocxFeatures): string[] {
  const out: string[] = [];
  if (f.trackedChanges) out.push("Tracked changes: the text is imported as if all changes were accepted (insertions kept, deletions removed). Revision marks are not kept.");
  if (f.comments) out.push("Comments are not imported.");
  if (f.headersFooters) out.push("The file's headers and footers are not imported. Add them again under Page setup → Header & footer.");
  if (f.footnotes) out.push("Footnotes and endnotes are moved to a numbered list at the end of the document.");
  if (f.fields) out.push("Fields (page numbers, dates, tables of contents, cross-references) are imported as their last shown text, not as live fields.");
  if (f.textBoxes) out.push("Text boxes lose their position; their text is placed in the flow of the document.");
  if (f.columns) out.push("Multi-column page layout is not kept; text flows in one column.");
  if (f.equations) out.push("Equations are not supported and may be missing.");
  if (f.charts) out.push("Charts and SmartArt are not imported.");
  if (f.embeddedObjects) out.push("Embedded objects (for example spreadsheets or OLE objects) are not imported.");
  if (f.macros) out.push("Macros were found. They were not imported and never run.");
  return out;
}

export interface ImportResult {
  content: PMNode;
  warnings: string[];
  format: "docx" | "txt";
}

export async function importDocument(file: InputFile): Promise<ImportResult> {
  if (/\.(txt|text|md|markdown)$/i.test(file.name)) {
    const { text, warnings } = readTextFile(file);
    const { doc, report } = sanitizeContent(modelToContent(textToModel(text, { markdownLite: /\.(md|markdown)$/i.test(file.name) })));
    return { content: doc, warnings: [...warnings, ...describeReport(report)], format: "txt" };
  }
  const { model } = await readDocx(file);
  const features = detectDocxFeatures(file.bytes);
  const { doc, report } = sanitizeContent(modelToContent(model));
  // Phase 2's reader already reports macros; avoid repeating it.
  const warnings = [...describeFeatures({ ...features, macros: false }), ...model.warnings.filter((w) => !/Headers and footers, fonts/.test(w)), ...describeReport(report)];
  warnings.push("Fonts, exact spacing, colours set by styles and page layout are not imported. Headings, paragraphs, bold/italic/underline, links, lists, tables and PNG/JPEG/GIF images are.");
  return { content: doc, warnings: [...new Set(warnings)], format: "docx" };
}
