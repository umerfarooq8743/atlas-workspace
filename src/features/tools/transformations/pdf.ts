import { degrees, PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";

/*
 * PDF operations built on pdf-lib. Everything runs in the browser; files are
 * never uploaded. Encrypted (password-protected) PDFs are rejected with a
 * clear message because pdf-lib cannot decrypt them.
 */

export const MAX_PDF_BYTES = 100 * 1024 * 1024;

export class PdfError extends Error {}

export async function loadPdf(bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  if (bytes.byteLength > MAX_PDF_BYTES) throw new PdfError("This PDF is larger than 100 MB, which is too big to process safely in the browser.");
  const head = new TextDecoder().decode(new Uint8Array(bytes instanceof Uint8Array ? bytes.slice(0, 1024) : bytes.slice(0, 1024)));
  if (!head.includes("%PDF-")) throw new PdfError("This file is not a PDF.");
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/encrypt/i.test(msg)) throw new PdfError("This PDF is password-protected. Remove the password in a PDF reader first, then try again.");
    throw new PdfError(`The PDF could not be read: ${msg}`);
  }
}

/**
 * Parses a page selection like "1-3, 5, 8-" into zero-based indices.
 * Pages are 1-based for people; out-of-range numbers are reported.
 */
export function parsePageRanges(input: string, pageCount: number): { pages: number[]; error?: string } {
  const text = input.trim();
  if (!text) return { pages: [] };
  const pages: number[] = [];
  for (const raw of text.split(",")) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^(\d*)\s*-\s*(\d*)$/.exec(part);
    let start: number;
    let end: number;
    if (m) {
      start = m[1] ? Number(m[1]) : 1;
      end = m[2] ? Number(m[2]) : pageCount;
    } else if (/^\d+$/.test(part)) {
      start = end = Number(part);
    } else {
      return { pages: [], error: `"${part}" is not a page number or range.` };
    }
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) return { pages: [], error: `Pages must be between 1 and ${pageCount}.` };
    const step = start <= end ? 1 : -1;
    for (let p = start; step > 0 ? p <= end : p >= end; p += step) pages.push(p - 1);
  }
  return { pages };
}

export async function mergePdfs(files: Array<ArrayBuffer | Uint8Array>): Promise<Uint8Array> {
  if (files.length < 2) throw new PdfError("Add at least two PDFs to merge.");
  const out = await PDFDocument.create();
  for (const bytes of files) {
    const src = await loadPdf(bytes);
    const copied = await out.copyPages(src, src.getPageIndices());
    copied.forEach((p) => out.addPage(p));
  }
  return out.save();
}

/** New PDF containing the given zero-based pages in the given order. */
export async function extractPages(bytes: ArrayBuffer | Uint8Array, indices: number[]): Promise<Uint8Array> {
  if (indices.length === 0) throw new PdfError("Choose at least one page.");
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

/** Splits into one PDF per chunk of `every` pages. */
export async function splitEvery(bytes: ArrayBuffer | Uint8Array, every: number): Promise<Uint8Array[]> {
  if (!Number.isInteger(every) || every < 1) throw new PdfError("Split size must be a whole number of pages.");
  const src = await loadPdf(bytes);
  const n = src.getPageCount();
  const parts: Uint8Array[] = [];
  for (let start = 0; start < n; start += every) {
    const out = await PDFDocument.create();
    const idx = Array.from({ length: Math.min(every, n - start) }, (_, i) => start + i);
    const copied = await out.copyPages(src, idx);
    copied.forEach((p) => out.addPage(p));
    parts.push(await out.save());
  }
  return parts;
}

/** Rotates selected pages (all pages when `indices` is empty) by a multiple of 90°. */
export async function rotatePages(bytes: ArrayBuffer | Uint8Array, angle: 90 | 180 | 270, indices: number[] = []): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const targets = indices.length ? indices : doc.getPageIndices();
  for (const i of targets) {
    const page = doc.getPage(i);
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  }
  return doc.save();
}

export type NumberPosition = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";

export interface PageNumberOptions {
  position: NumberPosition;
  format: string;
  startAt: number;
  fontSize: number;
  skipFirst: boolean;
  margin: number;
}

export function formatPageLabel(format: string, n: number, total: number): string {
  return format.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total));
}

function positionFor(pos: NumberPosition, pageW: number, pageH: number, textW: number, size: number, margin: number) {
  const x = pos.endsWith("left") ? margin : pos.endsWith("right") ? pageW - margin - textW : (pageW - textW) / 2;
  const y = pos.startsWith("top") ? pageH - margin - size : margin;
  return { x, y };
}

export async function addPageNumbers(bytes: ArrayBuffer | Uint8Array, o: PageNumberOptions): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const counted = o.skipFirst ? pages.length - 1 : pages.length;
  pages.forEach((page, i) => {
    if (o.skipFirst && i === 0) return;
    const n = o.startAt + (o.skipFirst ? i - 1 : i);
    const label = formatPageLabel(o.format, n, counted + o.startAt - 1);
    const { width, height } = page.getSize();
    const w = font.widthOfTextAtSize(label, o.fontSize);
    const { x, y } = positionFor(o.position, width, height, w, o.fontSize, o.margin);
    page.drawText(label, { x, y, size: o.fontSize, font, color: rgb(0.2, 0.2, 0.24) });
  });
  return doc.save();
}

export interface WatermarkOptions {
  text: string;
  fontSize: number;
  opacity: number;
  angle: number;
  color: string;
}

function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1]!, 16) : 0x888888;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Standard PDF fonts only cover WinAnsi; replace characters they cannot draw. */
export function toWinAnsi(text: string, font?: PDFFont): string {
  return [...text]
    .map((ch) => {
      if (font) {
        try {
          font.encodeText(ch);
          return ch;
        } catch {
          return "?";
        }
      }
      return ch.charCodeAt(0) < 256 ? ch : "?";
    })
    .join("");
}

export async function addWatermark(bytes: ArrayBuffer | Uint8Array, o: WatermarkOptions): Promise<Uint8Array> {
  if (!o.text.trim()) throw new PdfError("Enter watermark text.");
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const text = toWinAnsi(o.text, font);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const w = font.widthOfTextAtSize(text, o.fontSize);
    const rad = (o.angle * Math.PI) / 180;
    // Centre the rotated text on the page.
    const x = width / 2 - (w / 2) * Math.cos(rad) + (o.fontSize / 3) * Math.sin(rad);
    const y = height / 2 - (w / 2) * Math.sin(rad) - (o.fontSize / 3) * Math.cos(rad);
    page.drawText(text, { x, y, size: o.fontSize, font, color: hexToRgb(o.color), opacity: o.opacity, rotate: degrees(o.angle) });
  }
  return doc.save();
}

export const PAGE_SIZES_PT = {
  a4: { label: "A4", width: 595.28, height: 841.89 },
  letter: { label: "US Letter", width: 612, height: 792 },
  fit: { label: "Fit to image", width: 0, height: 0 },
} as const;

export type ImagePageSize = keyof typeof PAGE_SIZES_PT;

export interface ImageInput {
  bytes: Uint8Array;
  type: "image/png" | "image/jpeg";
}

/** One image per page, scaled to fit with a margin and centred. */
export async function imagesToPdf(images: ImageInput[], size: ImagePageSize, margin = 24, landscape = false): Promise<Uint8Array> {
  if (images.length === 0) throw new PdfError("Add at least one image.");
  const doc = await PDFDocument.create();
  for (const img of images) {
    const embedded = img.type === "image/png" ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
    let pw: number;
    let ph: number;
    if (size === "fit") {
      pw = embedded.width + margin * 2;
      ph = embedded.height + margin * 2;
    } else {
      const s = PAGE_SIZES_PT[size];
      [pw, ph] = landscape ? [s.height, s.width] : [s.width, s.height];
    }
    const page = doc.addPage([pw, ph]);
    const scale = Math.min((pw - margin * 2) / embedded.width, (ph - margin * 2) / embedded.height, size === "fit" ? 1 : Infinity);
    const w = embedded.width * scale;
    const h = embedded.height * scale;
    page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return doc.save();
}

/** Greedy word-wrap for a monospaced-agnostic font using real glyph widths. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
    if (!para) {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      const candidate = line + word;
      if (measure(candidate) <= maxWidth || !line) {
        if (measure(candidate) > maxWidth && !line.trim()) {
          // A single word longer than the line: hard-break it.
          let chunk = "";
          for (const ch of word) {
            if (measure(chunk + ch) > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else chunk += ch;
          }
          line = chunk;
        } else line = candidate;
      } else {
        out.push(line.trimEnd());
        line = word.trimStart();
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

export async function textToPdf(text: string, o: { fontSize: number; mono: boolean; size: Exclude<ImagePageSize, "fit">; title: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(o.mono ? StandardFonts.Courier : StandardFonts.Helvetica);
  const safe = toWinAnsi(text, font);
  const { width, height } = PAGE_SIZES_PT[o.size];
  const margin = 56;
  const lineHeight = o.fontSize * 1.4;
  const lines = wrapLines(safe, width - margin * 2, (s) => font.widthOfTextAtSize(s, o.fontSize));
  const perPage = Math.max(1, Math.floor((height - margin * 2) / lineHeight));
  for (let i = 0; i < Math.max(1, lines.length); i += perPage) {
    const page = doc.addPage([width, height]);
    lines.slice(i, i + perPage).forEach((l, j) => {
      page.drawText(l, { x: margin, y: height - margin - o.fontSize - j * lineHeight, size: o.fontSize, font, color: rgb(0.1, 0.1, 0.12) });
    });
  }
  if (o.title.trim()) doc.setTitle(toWinAnsi(o.title.trim()));
  doc.setCreator("Atlas Workspace");
  return doc.save();
}

export interface PdfInfo {
  pageCount: number;
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  pages: Array<{ width: number; height: number; rotation: number }>;
}

export async function readPdfInfo(bytes: ArrayBuffer | Uint8Array): Promise<PdfInfo> {
  const doc = await loadPdf(bytes);
  return {
    pageCount: doc.getPageCount(),
    title: doc.getTitle(),
    author: doc.getAuthor(),
    subject: doc.getSubject(),
    keywords: doc.getKeywords(),
    creator: doc.getCreator(),
    producer: doc.getProducer(),
    creationDate: doc.getCreationDate(),
    modificationDate: doc.getModificationDate(),
    pages: doc.getPages().map((p) => ({ ...p.getSize(), rotation: p.getRotation().angle })),
  };
}

export async function writePdfMetadata(bytes: ArrayBuffer | Uint8Array, meta: { title: string; author: string; subject: string; keywords: string }): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(meta.keywords.split(",").map((k) => k.trim()).filter(Boolean));
  doc.setModificationDate(new Date());
  return doc.save();
}

/** Points to millimetres, for showing page sizes. */
export const ptToMm = (pt: number) => Math.round((pt / 72) * 25.4);

export function describePageSize(w: number, h: number): string {
  const [a, b] = [Math.min(w, h), Math.max(w, h)];
  const near = (x: number, y: number) => Math.abs(a - x) < 3 && Math.abs(b - y) < 3;
  const name = near(595.28, 841.89) ? "A4" : near(612, 792) ? "US Letter" : near(612, 1008) ? "US Legal" : near(841.89, 1190.55) ? "A3" : near(419.53, 595.28) ? "A5" : null;
  return `${name ? `${name} · ` : ""}${ptToMm(w)} × ${ptToMm(h)} mm`;
}
