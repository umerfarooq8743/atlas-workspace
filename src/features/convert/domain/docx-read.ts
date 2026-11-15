import { ConversionError } from "./errors";
import { requireDocx, type InputFile } from "./detect";
import { imageSize, safeLink, type Block, type DocModel, type ImageBlock, type ListItem, type Run } from "./model";

/*
 * DOCX → document model, using mammoth (loaded on demand).
 *
 * Safety: the archive is checked first (ZIP-bomb limits, unsafe paths,
 * encryption). Macros are never run (mammoth does not execute anything);
 * external files referenced by the document are never fetched
 * (`externalFileAccess: false`). Mammoth's HTML is parsed with DOMParser,
 * which never runs scripts or loads resources, and is turned into the
 * model; it is never inserted into the page.
 *
 * What survives: headings, paragraphs, bold/italic/underline, links,
 * bulleted and numbered lists (with nesting), tables (as text cells),
 * embedded PNG/JPEG/GIF images, footnotes and endnotes (as a list at the
 * end). What doesn't: headers/footers, fonts, colours, exact spacing and
 * page layout, text-box positions, charts and SmartArt.
 */

export const DOCX_LAYOUT_NOTE = "Headers and footers, fonts, colours, exact spacing, page layout and text-box positions are not carried over.";

// Page breaks become a marker element so they survive conversion (mammoth drops them by default).
const STYLE_MAP = ["u => u", "strike => s", "p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh", "br[type='page'] => hr.atlas-page-break"];

const ALLOWED_IMAGE = new Set(["image/png", "image/jpeg", "image/gif"]);

export interface DocxReadResult {
  model: DocModel;
  hasMacros: boolean;
}

export async function readDocx(file: InputFile): Promise<DocxReadResult> {
  const inspection = requireDocx(file);
  const mod = await import("mammoth");
  const mammoth = (mod as unknown as { default?: typeof mod }).default ?? mod;
  const ab = file.bytes.slice().buffer;
  let result: { value: string; messages: Array<{ type: string; message: string }> };
  try {
    // `buffer` is read by the Node build (tests), `arrayBuffer` by the browser build.
    result = await mammoth.convertToHtml({ arrayBuffer: ab, buffer: ab } as unknown as Parameters<typeof mammoth.convertToHtml>[0], {
      styleMap: STYLE_MAP,
      externalFileAccess: false,
      ignoreEmptyParagraphs: true,
    });
  } catch (e) {
    throw new ConversionError("corrupt", `The Word document could not be read. It may be damaged. (${e instanceof Error ? e.message : String(e)})`);
  }
  const model = htmlToModel(result.value);
  const warnings = [...model.warnings];
  if (inspection.hasMacros) warnings.unshift("This document contains macros. They were ignored and never run.");
  const unrecognised = result.messages.filter((m) => m.type === "warning" && /unrecognised|unsupported/i.test(m.message)).length;
  if (unrecognised) warnings.push(`${unrecognised} formatting instruction${unrecognised === 1 ? " was" : "s were"} not recognised and the text was kept as normal paragraphs.`);
  warnings.push(DOCX_LAYOUT_NOTE);
  if (model.blocks.length === 0) throw new ConversionError("no-content", "The Word document has no text, tables or images that can be converted.");
  return { model: { ...model, warnings }, hasMacros: inspection.hasMacros };
}

/* ------------------------------ HTML → model ------------------------------ */

interface Style {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: string;
}

function decodeDataUri(src: string): { mime: string; data: Uint8Array } | null {
  const m = /^data:([^;,]+);base64,([A-Za-z0-9+/=\s]*)$/.exec(src);
  if (!m) return null;
  try {
    const bin = atob(m[2]!.replace(/\s+/g, ""));
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    return { mime: m[1]!.toLowerCase(), data };
  } catch {
    return null;
  }
}

class Builder {
  blocks: Block[] = [];
  skippedImages = 0;

  image(el: Element): ImageBlock | null {
    const decoded = decodeDataUri(el.getAttribute("src") ?? "");
    if (!decoded || !ALLOWED_IMAGE.has(decoded.mime)) {
      this.skippedImages++;
      return null;
    }
    const mime = decoded.mime as ImageBlock["mime"];
    const size = imageSize(decoded.data, mime);
    if (!size || !size.width || !size.height) {
      this.skippedImages++;
      return null;
    }
    return { kind: "image", mime, data: decoded.data, ...size, alt: el.getAttribute("alt") ?? "" };
  }

  /** Collects inline runs; images found inline are returned separately. */
  inline(node: Node, style: Style, runs: Run[], images: ImageBlock[]): void {
    if (node.nodeType === 3) {
      const text = node.textContent ?? "";
      if (text) runs.push({ text, ...style });
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === "img") {
      const img = this.image(el);
      if (img) images.push(img);
      return;
    }
    if (tag === "br") {
      runs.push({ text: "\n", ...style });
      return;
    }
    if (tag === "ul" || tag === "ol" || tag === "table") return; // handled by block walkers
    const next: Style = { ...style };
    if (tag === "strong" || tag === "b") next.bold = true;
    if (tag === "em" || tag === "i") next.italic = true;
    if (tag === "u") next.underline = true;
    if (tag === "a") {
      const link = safeLink(el.getAttribute("href"));
      if (link) next.link = link;
    }
    el.childNodes.forEach((c) => this.inline(c, next, runs, images));
  }

  runsOf(el: Element): { runs: Run[]; images: ImageBlock[] } {
    const runs: Run[] = [];
    const images: ImageBlock[] = [];
    el.childNodes.forEach((c) => this.inline(c, {}, runs, images));
    return { runs: mergeRuns(runs), images };
  }

  list(el: Element, level: number, items: ListItem[]): void {
    for (const li of Array.from(el.children)) {
      if (li.tagName.toLowerCase() !== "li") continue;
      const { runs, images } = this.runsOf(li);
      items.push({ runs, level });
      for (const child of Array.from(li.children)) {
        const t = child.tagName.toLowerCase();
        if (t === "ul" || t === "ol") this.list(child, level + 1, items);
      }
      images.forEach((img) => this.deferred.push(img));
    }
  }

  deferred: ImageBlock[] = [];

  table(el: Element): Run[][][] {
    const rows: Run[][][] = [];
    for (const tr of Array.from(el.querySelectorAll("tr"))) {
      // Skip rows of nested tables; they are flattened into their cell's text.
      if (tr.closest("table") !== el) continue;
      const cells: Run[][] = [];
      for (const cell of Array.from(tr.children)) {
        const t = cell.tagName.toLowerCase();
        if (t !== "td" && t !== "th") continue;
        const parts: Run[] = [];
        const paras = Array.from(cell.children).filter((c) => /^(p|h[1-6]|li)$/i.test(c.tagName));
        const sources = paras.length ? paras : [cell];
        sources.forEach((p, i) => {
          const { runs, images } = this.runsOf(p);
          if (i > 0) parts.push({ text: "\n" });
          parts.push(...(t === "th" ? runs.map((r) => ({ ...r, bold: true })) : runs));
          images.forEach((img) => this.deferred.push(img));
        });
        cells.push(mergeRuns(parts));
      }
      if (cells.length) rows.push(cells);
    }
    return rows;
  }

  block(el: Element): void {
    const tag = el.tagName.toLowerCase();
    const h = /^h([1-6])$/.exec(tag);
    if (h) {
      const { runs, images } = this.runsOf(el);
      if (runs.some((r) => r.text.trim())) this.blocks.push({ kind: "heading", level: Number(h[1]) as 1, runs });
      this.blocks.push(...images);
    } else if (tag === "p") {
      const { runs, images } = this.runsOf(el);
      if (runs.some((r) => r.text.trim())) this.blocks.push({ kind: "paragraph", runs });
      this.blocks.push(...images);
    } else if (tag === "ul" || tag === "ol") {
      const items: ListItem[] = [];
      this.list(el, 0, items);
      if (items.length) this.blocks.push({ kind: "list", ordered: tag === "ol", items });
    } else if (tag === "table") {
      const rows = this.table(el);
      if (rows.length) this.blocks.push({ kind: "table", rows });
    } else if (tag === "img") {
      const img = this.image(el);
      if (img) this.blocks.push(img);
    } else if (tag === "hr") {
      if (el.classList.contains("atlas-page-break")) this.blocks.push({ kind: "pageBreak" });
    } else {
      // Unknown wrappers (div, section, blockquote…): walk their children.
      const hasBlockChildren = Array.from(el.children).some((c) => /^(p|h[1-6]|ul|ol|table|div|blockquote)$/i.test(c.tagName));
      if (hasBlockChildren) Array.from(el.children).forEach((c) => this.block(c));
      else {
        const { runs, images } = this.runsOf(el);
        if (runs.some((r) => r.text.trim())) this.blocks.push({ kind: "paragraph", runs });
        this.blocks.push(...images);
      }
    }
    if (this.deferred.length) {
      this.blocks.push(...this.deferred);
      this.deferred = [];
    }
  }
}

/** Joins neighbouring runs with identical formatting. */
export function mergeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const prev = out[out.length - 1];
    if (prev && !!prev.bold === !!r.bold && !!prev.italic === !!r.italic && !!prev.underline === !!r.underline && prev.link === r.link) prev.text += r.text;
    else out.push({ ...r });
  }
  return out;
}

/** Parses (untrusted) HTML into the model without rendering or executing it. */
export function htmlToModel(html: string): DocModel {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, "text/html");
  const b = new Builder();
  Array.from(doc.body.children).forEach((el) => b.block(el));
  const warnings: string[] = [];
  if (b.skippedImages) warnings.push(`${b.skippedImages} image${b.skippedImages === 1 ? " is" : "s are"} in a format Toolnest can't convert (for example EMF, WMF, TIFF or SVG) and ${b.skippedImages === 1 ? "was" : "were"} left out.`);
  return { blocks: b.blocks, warnings };
}
