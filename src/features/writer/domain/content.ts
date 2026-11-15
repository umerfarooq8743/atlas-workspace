/*
 * The document content model: ProseMirror/Tiptap JSON, restricted to an
 * allowlist of nodes, marks and attributes. Every document that is stored,
 * imported, restored from a backup or rendered passes through
 * `sanitizeContent`, which never trusts its input:
 *  - unknown node types are converted to paragraphs (their text is kept)
 *    and reported, never silently dropped;
 *  - unknown marks and attributes are removed;
 *  - links keep only http(s), mailto and tel URLs;
 *  - images keep only embedded PNG/JPEG/GIF/WebP data, never remote URLs
 *    (which would make the browser fetch them);
 *  - size and nesting depth are limited.
 */

export interface PMMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface PMNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PMNode[];
  marks?: PMMark[];
  text?: string;
}

export const EMPTY_DOC: PMNode = { type: "doc", content: [{ type: "paragraph" }] };

export const CONTENT_LIMITS = {
  /** Serialized size of the whole content (images included). */
  maxBytes: 30 * 1024 * 1024,
  maxDepth: 40,
  maxNodes: 200_000,
  /** One embedded image (decoded). */
  maxImageBytes: 5 * 1024 * 1024,
} as const;

const BLOCKS = new Set(["doc", "paragraph", "heading", "blockquote", "bulletList", "orderedList", "listItem", "table", "tableRow", "tableHeader", "tableCell", "image", "pageBreak", "horizontalRule", "codeBlock", "hardBreak", "text"]);
const MARKS = new Set(["bold", "italic", "underline", "strike", "code", "link", "textStyle", "highlight"]);

const HEX = /^#[0-9a-fA-F]{3,8}$/;
const RGB = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/;
const safeColor = (v: unknown) => (typeof v === "string" && (HEX.test(v) || RGB.test(v)) ? v : null);

/** Links Toolnest will keep: web, email and phone links. Everything else (javascript:, data:, file:…) is removed. */
export function safeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  const h = href.trim();
  if (!h || h.length > 2048 || /[\u0000-\u001f\u007f]/.test(h)) return null;
  if (/^mailto:[^\s]+$/i.test(h) || /^tel:[+\d][\d\s().-]{2,30}$/i.test(h)) return h;
  try {
    const u = new URL(h);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

/** A typed link without a scheme ("example.com") becomes https://…; returns null when unsafe. */
export function normalizeLinkInput(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t)) return safeHref(t);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return safeHref(`mailto:${t}`);
  return safeHref(`https://${t.replace(/^\/+/, "")}`);
}

const IMAGE_DATA = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

/** Embedded image data Toolnest will keep. Remote URLs are refused so nothing is fetched. */
export function safeImageSrc(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const m = IMAGE_DATA.exec(src);
  if (!m) return null;
  const bytes = Math.floor((m[2]!.length * 3) / 4);
  return bytes <= CONTENT_LIMITS.maxImageBytes ? src : null;
}

export interface SanitizeReport {
  /** Unknown block types converted to paragraphs, by type. */
  converted: Record<string, number>;
  removedLinks: number;
  removedImages: number;
  removedMarks: number;
}

export class ContentError extends Error {}

const clampInt = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : null);

function cleanAttrs(type: string, attrs: Record<string, unknown> | undefined, report: SanitizeReport): Record<string, unknown> | undefined {
  const a = attrs ?? {};
  const out: Record<string, unknown> = {};
  const align = ["left", "center", "right", "justify"].includes(a.textAlign as string) ? a.textAlign : null;
  switch (type) {
    case "paragraph":
    case "heading": {
      if (type === "heading") out.level = clampInt(a.level, 1, 6) ?? 1;
      if (align) out.textAlign = align;
      const indent = clampInt(a.indent, 0, 8);
      if (indent) out.indent = indent;
      const lh = typeof a.lineHeight === "string" && /^(1|1\.15|1\.5|2|2\.5|3)$/.test(a.lineHeight) ? a.lineHeight : null;
      if (lh) out.lineHeight = lh;
      break;
    }
    case "orderedList":
      out.start = clampInt(a.start, 1, 100_000) ?? 1;
      break;
    case "tableCell":
    case "tableHeader": {
      out.colspan = clampInt(a.colspan, 1, 50) ?? 1;
      out.rowspan = clampInt(a.rowspan, 1, 500) ?? 1;
      if (Array.isArray(a.colwidth) && a.colwidth.every((w) => typeof w === "number" && w > 0 && w < 5000)) out.colwidth = a.colwidth;
      const bg = safeColor(a.backgroundColor);
      if (bg) out.backgroundColor = bg;
      break;
    }
    case "image": {
      const src = safeImageSrc(a.src);
      if (!src) {
        report.removedImages++;
        return undefined;
      }
      out.src = src;
      if (typeof a.alt === "string") out.alt = a.alt.slice(0, 500);
      if (typeof a.title === "string") out.title = a.title.slice(0, 500);
      const w = clampInt(a.width, 16, 2000);
      if (w) out.width = w;
      const h = clampInt(a.height, 16, 4000);
      if (h) out.height = h;
      break;
    }
    case "codeBlock":
      if (typeof a.language === "string" && /^[a-z0-9+#-]{1,20}$/i.test(a.language)) out.language = a.language;
      break;
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanMarks(marks: unknown, report: SanitizeReport): PMMark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: PMMark[] = [];
  for (const m of marks) {
    if (!m || typeof m !== "object" || !MARKS.has((m as PMMark).type)) {
      report.removedMarks++;
      continue;
    }
    const mark = m as PMMark;
    const a = mark.attrs ?? {};
    if (mark.type === "link") {
      const href = safeHref(a.href);
      if (!href) {
        report.removedLinks++;
        continue;
      }
      out.push({ type: "link", attrs: { href, target: "_blank", rel: "noopener noreferrer nofollow" } });
    } else if (mark.type === "textStyle") {
      const attrs: Record<string, unknown> = {};
      const color = safeColor(a.color);
      if (color) attrs.color = color;
      if (typeof a.fontSize === "string" && /^\d{1,3}(\.\d)?(pt|px)$/.test(a.fontSize)) attrs.fontSize = a.fontSize;
      if (Object.keys(attrs).length) out.push({ type: "textStyle", attrs });
    } else if (mark.type === "highlight") {
      const color = safeColor(a.color);
      out.push(color ? { type: "highlight", attrs: { color } } : { type: "highlight" });
    } else out.push({ type: mark.type });
  }
  return out.length ? out : undefined;
}

/**
 * Returns a cleaned deep copy of `input` and what was changed. Throws
 * ContentError for input that isn't a document at all or exceeds limits.
 */
export function sanitizeContent(input: unknown): { doc: PMNode; report: SanitizeReport } {
  const report: SanitizeReport = { converted: {}, removedLinks: 0, removedImages: 0, removedMarks: 0 };
  if (!input || typeof input !== "object" || (input as PMNode).type !== "doc") throw new ContentError("The content is not a document.");
  let count = 0;
  const walk = (raw: unknown, depth: number): PMNode | null => {
    if (++count > CONTENT_LIMITS.maxNodes) throw new ContentError("The document is too large (too many elements).");
    if (depth > CONTENT_LIMITS.maxDepth) throw new ContentError("The document is nested too deeply.");
    if (!raw || typeof raw !== "object") return null;
    const node = raw as PMNode;
    let type = typeof node.type === "string" ? node.type : "";
    if (type === "text") {
      if (typeof node.text !== "string" || node.text === "") return null;
      const marks = cleanMarks(node.marks, report);
      return marks ? { type: "text", text: node.text, marks } : { type: "text", text: node.text };
    }
    if (!BLOCKS.has(type)) {
      report.converted[type || "(unnamed)"] = (report.converted[type || "(unnamed)"] ?? 0) + 1;
      type = "paragraph";
    }
    const attrs = cleanAttrs(type, node.attrs, report);
    if (type === "image" && !attrs) return null;
    const out: PMNode = { type };
    if (attrs) out.attrs = attrs;
    if (Array.isArray(node.content)) {
      const kids = node.content.map((c) => walk(c, depth + 1)).filter((c): c is PMNode => c !== null);
      // A converted unknown block keeps only its text.
      const flat = BLOCKS.has(node.type) ? kids : kids.flatMap((k) => (k.type === "text" || k.type === "hardBreak" ? [k] : collectInline(k)));
      if (flat.length) out.content = flat;
    }
    return out;
  };
  const doc = walk(input, 0)!;
  if (!doc.content?.length) doc.content = [{ type: "paragraph" }];
  const size = JSON.stringify(doc).length;
  if (size > CONTENT_LIMITS.maxBytes) throw new ContentError(`The document is ${(size / 1024 / 1024).toFixed(1)} MB. The limit is ${CONTENT_LIMITS.maxBytes / 1024 / 1024} MB; remove or shrink some images.`);
  return { doc, report };
}

function collectInline(n: PMNode): PMNode[] {
  if (n.type === "text" || n.type === "hardBreak") return [n];
  return (n.content ?? []).flatMap(collectInline);
}

/** Human-readable summary of what sanitizing changed (empty when nothing). */
export function describeReport(r: SanitizeReport): string[] {
  const out: string[] = [];
  const conv = Object.entries(r.converted);
  if (conv.length) out.push(`${conv.reduce((n, [, c]) => n + c, 0)} unsupported element${conv.reduce((n, [, c]) => n + c, 0) === 1 ? " was" : "s were"} turned into plain paragraphs (${conv.map(([t]) => t).join(", ")}); their text was kept.`);
  if (r.removedLinks) out.push(`${r.removedLinks} link${r.removedLinks === 1 ? " was" : "s were"} removed because ${r.removedLinks === 1 ? "it wasn't a" : "they weren't"} web, email or phone link${r.removedLinks === 1 ? "" : "s"} (the text was kept).`);
  if (r.removedImages) out.push(`${r.removedImages} image${r.removedImages === 1 ? " was" : "s were"} removed: only embedded PNG, JPEG, GIF or WebP images up to 5 MB are kept, and external images are never loaded.`);
  return out;
}

/* ----------------------------------- Text ----------------------------------- */

const BLOCK_TEXT = new Set(["paragraph", "heading", "codeBlock", "tableCell", "tableHeader", "listItem", "blockquote"]);

/** Plain text: blocks separated by newlines, table cells by tabs, list items with markers. */
export function docToText(doc: PMNode): string {
  const lines: string[] = [];
  const inline = (n: PMNode): string => (n.type === "text" ? (n.text ?? "") : n.type === "hardBreak" ? "\n" : n.type === "image" ? `[Image${n.attrs?.alt ? `: ${String(n.attrs.alt)}` : ""}]` : (n.content ?? []).map(inline).join(""));
  const block = (n: PMNode, prefix = "", depth = 0) => {
    switch (n.type) {
      case "doc":
      case "blockquote":
        (n.content ?? []).forEach((c) => block(c, n.type === "blockquote" ? "> " : prefix, depth));
        break;
      case "bulletList":
      case "orderedList": {
        const start = Number(n.attrs?.start ?? 1);
        (n.content ?? []).forEach((item, i) => {
          const marker = n.type === "bulletList" ? "•" : `${start + i}.`;
          (item.content ?? []).forEach((c, j) => {
            if (c.type === "bulletList" || c.type === "orderedList") block(c, prefix, depth + 1);
            else lines.push(`${prefix}${"  ".repeat(depth)}${j === 0 ? `${marker} ` : "  "}${inline(c)}`);
          });
        });
        break;
      }
      case "table":
        (n.content ?? []).forEach((row) => lines.push((row.content ?? []).map((cell) => (cell.content ?? []).map(inline).join(" ").replace(/[\t\n]+/g, " ")).join("\t")));
        break;
      case "pageBreak":
        lines.push("\f");
        break;
      case "horizontalRule":
        lines.push("---");
        break;
      case "image":
        lines.push(inline(n));
        break;
      default:
        if (BLOCK_TEXT.has(n.type) || n.content) lines.push(prefix + inline(n));
    }
  };
  block(doc);
  return lines.join("\n");
}

/** Words: runs of letters/digits (CJK characters count one each, as word processors do). */
export function countWords(text: string): number {
  const cjk = text.match(/[぀-ヿ㐀-䶿一-鿿가-힯]/g)?.length ?? 0;
  const rest = text.replace(/[぀-ヿ㐀-䶿一-鿿가-힯]/g, " ");
  const words = rest.match(/[\p{L}\p{N}]+(?:['’\-.][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  return words + cjk;
}

/** Characters as people count them (emoji and accented letters are one each), with and without spaces. */
export function countCharacters(text: string): { withSpaces: number; withoutSpaces: number } {
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  const clean = text.replace(/\f/g, "");
  const count = (s: string) => (seg ? [...seg.segment(s)].length : [...s].length);
  return { withSpaces: count(clean.replace(/\n/g, "")), withoutSpaces: count(clean.replace(/\s/g, "")) };
}
