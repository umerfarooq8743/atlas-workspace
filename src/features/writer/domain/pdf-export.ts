import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { addLink, embedFonts, fontFor, missingGlyphWarning, mmToPt, type Fonts } from "@/features/convert/domain/pdf-layout";
import { imageSize } from "@/features/convert/domain/model";
import type { PMMark, PMNode } from "./content";
import { pageDimensions, pageLabel, type WriterDocument } from "../schemas/document";

/*
 * Writer content → PDF, built on Phase 2's pdf-lib primitives (embedded
 * Liberation Sans, clickable links). This is where real pages are decided:
 * the editor shows a page-width canvas and manual page breaks, while
 * automatic page boundaries are computed here from the page size, margins
 * and text.
 */

const BASE_PT = 11;
const HEADING_PT = [24, 18, 15, 13, 12, 11];
const TEXT = rgb(0.1, 0.1, 0.12);
const LINK = rgb(0.05, 0.3, 0.75);
const GREY = rgb(0.45, 0.45, 0.5);

function parseColor(c: unknown): RGB | null {
  if (typeof c !== "string") return null;
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})/i.exec(c);
  if (h) {
    const v = h[1]!.length === 3 ? h[1]!.split("").map((x) => x + x).join("") : h[1]!;
    return rgb(parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255);
  }
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(c);
  return m ? rgb(Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255) : null;
}

function sizeOf(marks: PMMark[] | undefined, base: number): number {
  const fs = marks?.find((m) => m.type === "textStyle")?.attrs?.fontSize;
  if (typeof fs !== "string") return base;
  const m = /^(\d+(?:\.\d+)?)(pt|px)$/.exec(fs);
  return m ? Math.max(4, Math.min(96, m[2] === "px" ? Number(m[1]) * 0.75 : Number(m[1]))) : base;
}

interface Frag {
  text: string;
  font: PDFFont;
  size: number;
  width: number;
  color: RGB;
  highlight?: RGB;
  underline?: boolean;
  strike?: boolean;
  link?: string;
  space?: boolean;
}

export interface PdfExportResult {
  bytes: Uint8Array;
  pageCount: number;
  warnings: string[];
}

export async function exportPdf(doc: Pick<WriterDocument, "title" | "content" | "page" | "layout">): Promise<PdfExportResult> {
  const pdf = await PDFDocument.create();
  const fonts: Fonts = await embedFonts(pdf);
  const dims = pageDimensions(doc.page);
  const W = mmToPt(dims.widthMm);
  const H = mmToPt(dims.heightMm);
  const m = doc.page.margins;
  const left = mmToPt(m.left);
  const right = W - mmToPt(m.right);
  const top = H - mmToPt(m.top);
  const bottom = mmToPt(m.bottom);
  if (right - left < 72 || top - bottom < 72) throw new Error("The margins are too large for this page size. Use smaller margins.");
  const warnings: string[] = [];
  let skippedImages = 0;

  let page: PDFPage = pdf.addPage([W, H]);
  let y = top;
  const newPage = () => {
    page = pdf.addPage([W, H]);
    y = top;
  };
  const ensure = (h: number) => {
    if (y - h < bottom && y < top) newPage();
  };

  /* ------------------------------- Inline layout ------------------------------ */
  const frags = (nodes: PMNode[] = [], base: number, forceBold = false): Array<Frag | "br"> => {
    const out: Array<Frag | "br"> = [];
    for (const n of nodes) {
      if (n.type === "hardBreak") {
        out.push("br");
        continue;
      }
      if (n.type !== "text" || !n.text) continue;
      const mk = new Set((n.marks ?? []).map((x) => x.type));
      const font = fontFor(fonts, { bold: mk.has("bold") || forceBold, italic: mk.has("italic") });
      const size = sizeOf(n.marks, base) * (mk.has("superscript") || mk.has("subscript") ? 0.7 : 1);
      const link = n.marks?.find((x) => x.type === "link")?.attrs?.href as string | undefined;
      const color = link ? LINK : (parseColor(n.marks?.find((x) => x.type === "textStyle")?.attrs?.color) ?? TEXT);
      const hl = n.marks?.find((x) => x.type === "highlight");
      const highlight = hl ? (parseColor(hl.attrs?.color) ?? rgb(1, 0.94, 0.54)) : undefined;
      for (const token of fonts.clean(n.text).split(/(\s+)/)) {
        if (!token) continue;
        const space = /^\s+$/.test(token);
        const t = space ? " " : token;
        out.push({ text: t, font, size, width: font.widthOfTextAtSize(t, size), color, highlight, underline: mk.has("underline") || Boolean(link), strike: mk.has("strike"), link, space });
      }
    }
    return out;
  };

  const wrap = (items: Array<Frag | "br">, maxWidth: number): Frag[][] => {
    const lines: Frag[][] = [[]];
    let w = 0;
    for (const it of items) {
      if (it === "br") {
        lines.push([]);
        w = 0;
        continue;
      }
      const cur = lines[lines.length - 1]!;
      if (it.space) {
        if (w > 0) {
          cur.push(it);
          w += it.width;
        }
        continue;
      }
      if (w + it.width > maxWidth && w > 0) {
        while (cur.length && cur[cur.length - 1]!.space) cur.pop();
        lines.push([]);
        w = 0;
      }
      if (it.width > maxWidth) {
        // Hard-break very long words.
        let chunk = "";
        for (const ch of it.text) {
          if (it.font.widthOfTextAtSize(chunk + ch, it.size) > maxWidth && chunk) {
            lines[lines.length - 1]!.push({ ...it, text: chunk, width: it.font.widthOfTextAtSize(chunk, it.size) });
            lines.push([]);
            chunk = ch;
          } else chunk += ch;
        }
        const width = it.font.widthOfTextAtSize(chunk, it.size);
        lines[lines.length - 1]!.push({ ...it, text: chunk, width });
        w = width;
      } else {
        lines[lines.length - 1]!.push(it);
        w += it.width;
      }
    }
    for (const l of lines) while (l.length && l[l.length - 1]!.space) l.pop();
    return lines;
  };

  const drawLines = (lines: Frag[][], x0: number, width: number, align: string, lineHeight: number, base: number, marker?: { text: string; x: number }) => {
    lines.forEach((line, i) => {
      const size = Math.max(base, ...line.map((f) => f.size));
      const lh = size * 1.25 * lineHeight;
      ensure(lh);
      const baseline = y - size;
      const lineW = line.reduce((s, f) => s + f.width, 0);
      let x = align === "center" ? x0 + (width - lineW) / 2 : align === "right" ? x0 + width - lineW : x0;
      const gaps = line.filter((f) => f.space).length;
      const extra = align === "justify" && i < lines.length - 1 && gaps ? (width - lineW) / gaps : 0;
      if (i === 0 && marker) page.drawText(marker.text, { x: marker.x, y: baseline, size: base, font: fonts.regular, color: TEXT });
      for (const f of line) {
        const fw = f.width + (f.space ? extra : 0);
        if (f.highlight) page.drawRectangle({ x, y: baseline - f.size * 0.22, width: fw, height: f.size * 1.15, color: f.highlight });
        if (!f.space) page.drawText(f.text, { x, y: baseline, size: f.size, font: f.font, color: f.color });
        if (f.underline) page.drawLine({ start: { x, y: baseline - f.size * 0.12 }, end: { x: x + fw, y: baseline - f.size * 0.12 }, thickness: Math.max(0.4, f.size / 18), color: f.color });
        if (f.strike) page.drawLine({ start: { x, y: baseline + f.size * 0.3 }, end: { x: x + fw, y: baseline + f.size * 0.3 }, thickness: Math.max(0.4, f.size / 18), color: f.color });
        if (f.link && !f.space) addLink(pdf, page, [x, baseline - f.size * 0.25, x + fw, baseline + f.size * 0.85], f.link);
        x += fw;
      }
      y -= lh;
    });
  };

  const paragraph = (n: PMNode, opts: { base?: number; bold?: boolean; indent?: number; marker?: string; after?: number; quote?: boolean } = {}) => {
    const base = opts.base ?? BASE_PT;
    const a = n.attrs ?? {};
    const indent = (opts.indent ?? 0) + (Number(a.indent) || 0) * 24;
    const x0 = left + indent;
    const width = right - x0;
    const items = frags(n.content, base, opts.bold);
    const lines = wrap(items, width);
    const startY = y;
    const startPage = page;
    drawLines(lines.length ? lines : [[]], x0, width, String(a.textAlign ?? "left"), Number(a.lineHeight) || 1.15, base, opts.marker ? { text: opts.marker, x: x0 - base * 1.2 } : undefined);
    if (opts.quote && page === startPage) page.drawLine({ start: { x: x0 - 8, y: startY }, end: { x: x0 - 8, y }, thickness: 2, color: rgb(0.75, 0.75, 0.8) });
    y -= opts.after ?? base * 0.6;
  };

  const image = (n: PMNode) => {
    const src = String(n.attrs?.src ?? "");
    const mm = /^data:(image\/[a-z]+);base64,(.*)$/.exec(src);
    if (!mm || (mm[1] !== "image/png" && mm[1] !== "image/jpeg")) {
      skippedImages++;
      return;
    }
    const bin = atob(mm[2]!);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, mime: mm[1] as "image/png" | "image/jpeg" };
  };

  const drawImage = async (n: PMNode) => {
    const img = image(n);
    if (!img) return;
    const embedded = img.mime === "image/png" ? await pdf.embedPng(img.bytes) : await pdf.embedJpg(img.bytes);
    const natural = imageSize(img.bytes, img.mime) ?? { width: embedded.width, height: embedded.height };
    // Editor widths are CSS pixels (96 dpi); PDF points are 72 dpi.
    let w = (Number(n.attrs?.width) || natural.width) * 0.75;
    let h = (Number(n.attrs?.height) || (natural.height * (Number(n.attrs?.width) || natural.width)) / natural.width) * 0.75;
    const scale = Math.min(1, (right - left) / w, (top - bottom) / h);
    w *= scale;
    h *= scale;
    ensure(h);
    page.drawImage(embedded, { x: left, y: y - h, width: w, height: h });
    y -= h + 8;
  };

  const table = (n: PMNode) => {
    const rows = n.content ?? [];
    const cols = Math.max(1, ...rows.map((r) => (r.content ?? []).reduce((s, c) => s + (Number(c.attrs?.colspan) || 1), 0)));
    const colW = (right - left) / cols;
    const pad = 4;
    const size = BASE_PT * 0.92;
    for (const row of rows) {
      const cells = row.content ?? [];
      let col = 0;
      const laid = cells.map((cell) => {
        const span = Number(cell.attrs?.colspan) || 1;
        const x = left + col * colW;
        const w = colW * span;
        col += span;
        const inline = (cell.content ?? []).flatMap((p, i) => [...(i ? (["br"] as const) : []), ...frags(p.content, size, cell.type === "tableHeader")]);
        return { cell, x, w, lines: wrap(inline as Array<Frag | "br">, w - pad * 2) };
      });
      const height = Math.max(1, ...laid.map((l) => l.lines.length)) * size * 1.3 + pad * 2;
      ensure(Math.min(height, top - bottom));
      const rowTop = y;
      for (const l of laid) {
        const fill = parseColor(l.cell.attrs?.backgroundColor) ?? (l.cell.type === "tableHeader" ? rgb(0.95, 0.95, 0.96) : null);
        if (fill) page.drawRectangle({ x: l.x, y: rowTop - height, width: l.w, height, color: fill });
        y = rowTop - pad;
        drawLines(l.lines.length ? l.lines : [[]], l.x + pad, l.w - pad * 2, String(l.cell.content?.[0]?.attrs?.textAlign ?? "left"), 1, size);
        page.drawRectangle({ x: l.x, y: rowTop - height, width: l.w, height, borderColor: rgb(0.72, 0.72, 0.76), borderWidth: 0.6 });
      }
      y = rowTop - height;
    }
    y -= BASE_PT * 0.8;
  };

  const list = (n: PMNode, depth: number) => {
    const ordered = n.type === "orderedList";
    const start = Number(n.attrs?.start ?? 1);
    (n.content ?? []).forEach((item, i) => {
      let first = true;
      for (const c of item.content ?? []) {
        if (c.type === "bulletList" || c.type === "orderedList") list(c, depth + 1);
        else if (c.type === "paragraph" || c.type === "heading") {
          paragraph(c, { indent: 20 + depth * 20, marker: first ? (ordered ? `${start + i}.` : depth % 2 ? "◦" : "•") : undefined, after: BASE_PT * 0.25 });
          first = false;
        }
      }
    });
    y -= BASE_PT * 0.3;
  };

  const blocks = async (nodes: PMNode[] = [], ctx: { quote?: boolean } = {}) => {
    for (const n of nodes) {
      switch (n.type) {
        case "paragraph":
          paragraph(n, ctx.quote ? { indent: 18, quote: true } : {});
          break;
        case "heading": {
          const size = HEADING_PT[(Number(n.attrs?.level) || 1) - 1]!;
          ensure(size * 3);
          y -= size * 0.35;
          paragraph(n, { base: size, bold: true, after: size * 0.35 });
          break;
        }
        case "blockquote":
          await blocks(n.content, { quote: true });
          break;
        case "bulletList":
        case "orderedList":
          list(n, 0);
          break;
        case "table":
          table(n);
          break;
        case "image":
          await drawImage(n);
          break;
        case "pageBreak":
          newPage();
          break;
        case "horizontalRule":
          ensure(12);
          page.drawLine({ start: { x: left, y: y - 6 }, end: { x: right, y: y - 6 }, thickness: 0.8, color: GREY });
          y -= 14;
          break;
        case "codeBlock":
          paragraph({ type: "paragraph", content: n.content }, { base: BASE_PT * 0.9 });
          break;
        default:
          if (n.content) await blocks(n.content, ctx);
      }
    }
  };

  await blocks(doc.content.content);

  /* --------------------------- Headers and footers --------------------------- */
  const L = doc.layout;
  const pages = pdf.getPages();
  const total = pages.length;
  const band = (p: PDFPage, text: string, align: string, yPos: number) => {
    const t = fonts.clean(text);
    if (!t) return;
    const size = 9;
    const w = fonts.regular.widthOfTextAtSize(t, size);
    const x = align === "left" ? left : align === "right" ? right - w : (left + right - w) / 2;
    p.drawText(t, { x, y: yPos, size, font: fonts.regular, color: GREY });
  };
  pages.forEach((p, i) => {
    if (L.differentFirstPage && i === 0) return;
    const n = i + 1;
    const fill = (t: string) => t.replace(/\{page\}/g, String(n)).replace(/\{pages\}/g, String(total));
    const pn = L.pageNumbers.enabled ? pageLabel(L.pageNumbers.format, n, total) : "";
    const headerY = H - mmToPt(m.top) / 2;
    const footerY = mmToPt(m.bottom) / 2 - 3;
    const headerText = fill(L.header.text.trim());
    const footerText = fill(L.footer.text.trim());
    if (pn && L.pageNumbers.position === "header") {
      if (headerText && L.header.align !== L.pageNumbers.align) band(p, headerText, L.header.align, headerY);
      band(p, headerText && L.header.align === L.pageNumbers.align ? `${headerText}    ${pn}` : pn, L.pageNumbers.align, headerY);
    } else if (headerText) band(p, headerText, L.header.align, headerY);
    if (pn && L.pageNumbers.position === "footer") {
      if (footerText && L.footer.align !== L.pageNumbers.align) band(p, footerText, L.footer.align, footerY);
      band(p, footerText && L.footer.align === L.pageNumbers.align ? `${footerText}    ${pn}` : pn, L.pageNumbers.align, footerY);
    } else if (footerText) band(p, footerText, L.footer.align, footerY);
  });

  pdf.setTitle(fonts.clean(doc.title));
  pdf.setCreator("Atlas Workspace");
  pdf.setProducer("Atlas Workspace (pdf-lib)");
  const miss = missingGlyphWarning(fonts.missing());
  if (miss) warnings.push(miss);
  if (skippedImages) warnings.push(`${skippedImages} GIF or WebP image${skippedImages === 1 ? " was" : "s were"} left out of the PDF; PNG and JPEG images are included.`);
  return { bytes: await pdf.save({ useObjectStreams: true }), pageCount: total, warnings };
}
