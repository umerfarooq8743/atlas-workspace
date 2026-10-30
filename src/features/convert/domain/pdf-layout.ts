import { PDFDocument, PDFName, PDFString, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { wrapLines } from "@/features/tools/transformations/pdf";
import type { Block, DocModel, Run } from "./model";

/*
 * A small PDF layout engine on pdf-lib, used for DOCX → PDF and
 * spreadsheet → PDF. Text is set in Liberation Sans (embedded and
 * subset), which covers Latin, Greek and Cyrillic. Characters the font has
 * no glyph for (for example emoji or Chinese) are replaced with “?” and
 * counted, so the person is told instead of getting invisible text.
 */

export interface FontSet {
  regular: Uint8Array;
  bold: Uint8Array;
  italic: Uint8Array;
  boldItalic: Uint8Array;
}

export const FONT_BASE_URL = "/vendor/fonts/";

let fontLoader: () => Promise<FontSet> = async () => {
  const get = async (name: string) => {
    const res = await fetch(`${FONT_BASE_URL}${name}`);
    if (!res.ok) throw new Error(`Font ${name} could not be loaded (${res.status}).`);
    return new Uint8Array(await res.arrayBuffer());
  };
  const [regular, bold, italic, boldItalic] = await Promise.all(["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSans-Italic.ttf", "LiberationSans-BoldItalic.ttf"].map(get));
  return { regular: regular!, bold: bold!, italic: italic!, boldItalic: boldItalic! };
};

let fontCache: Promise<FontSet> | null = null;

/** Test hook: provide font bytes directly. */
export function setFontLoader(loader: () => Promise<FontSet>) {
  fontLoader = loader;
  fontCache = null;
}

function loadFonts(): Promise<FontSet> {
  fontCache ??= fontLoader().catch((e) => {
    fontCache = null;
    throw e;
  });
  return fontCache;
}

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
  /** Replaces characters without a glyph; counts them in `missing`. */
  clean: (text: string) => string;
  missing: () => number;
}

export async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  const [{ default: fontkit }, set] = await Promise.all([import("@pdf-lib/fontkit"), loadFonts()]);
  doc.registerFontkit(fontkit);
  const coverage = fontkit.create(set.regular as unknown as Buffer) as unknown as { hasGlyphForCodePoint(cp: number): boolean };
  const [regular, bold, italic, boldItalic] = await Promise.all([set.regular, set.bold, set.italic, set.boldItalic].map((b) => doc.embedFont(b, { subset: true })));
  let missing = 0;
  const cache = new Map<number, boolean>();
  const has = (cp: number) => {
    let v = cache.get(cp);
    if (v === undefined) {
      v = coverage.hasGlyphForCodePoint(cp);
      cache.set(cp, v);
    }
    return v;
  };
  const clean = (text: string) => {
    let out = "";
    for (const ch of text.replace(/\t/g, "    ")) {
      const cp = ch.codePointAt(0)!;
      if (cp < 32 || (cp >= 0x7f && cp < 0xa0) || cp === 0xfe0f || cp === 0x200d) continue; // controls, emoji joiners
      if (has(cp)) out += ch;
      else {
        missing++;
        out += "?";
      }
    }
    return out;
  };
  return { regular: regular!, bold: bold!, italic: italic!, boldItalic: boldItalic!, clean, missing: () => missing };
}

export function fontFor(fonts: Fonts, r: { bold?: boolean; italic?: boolean }): PDFFont {
  return r.bold ? (r.italic ? fonts.boldItalic : fonts.bold) : r.italic ? fonts.italic : fonts.regular;
}

export function missingGlyphWarning(count: number): string | null {
  return count ? `${count} character${count === 1 ? "" : "s"} (such as emoji, Chinese, Arabic or Hindi) ${count === 1 ? "is" : "are"} not covered by the PDF font and ${count === 1 ? "was" : "were"} replaced with “?”.` : null;
}

export const PAGE_SIZES = {
  a4: { label: "A4", width: 595.28, height: 841.89 },
  letter: { label: "US Letter", width: 612, height: 792 },
  legal: { label: "US Legal", width: 612, height: 1008 },
  a3: { label: "A3", width: 841.89, height: 1190.55 },
} as const;
export type PageSizeId = keyof typeof PAGE_SIZES;

export const mmToPt = (mm: number) => (mm / 25.4) * 72;

/** Adds a clickable URI link over a rectangle. */
export function addLink(doc: PDFDocument, page: PDFPage, rect: [number, number, number, number], url: string) {
  const annot = doc.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Rect: rect,
    Border: [0, 0, 0],
    A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
  });
  const ref = doc.context.register(annot);
  const annots = page.node.lookup(PDFName.of("Annots"));
  if (annots && "push" in annots) (annots as unknown as { push(r: unknown): void }).push(ref);
  else page.node.set(PDFName.of("Annots"), doc.context.obj([ref]));
}

/* ------------------------------ Document → PDF ------------------------------ */

export interface DocPdfOptions {
  pageSize: PageSizeId;
  landscape: boolean;
  /** Millimetres. */
  margin: number;
  /** Body text size in points. */
  fontSize: number;
}

export const DEFAULT_DOC_PDF: DocPdfOptions = { pageSize: "a4", landscape: false, margin: 20, fontSize: 11 };

interface Frag {
  text: string;
  font: PDFFont;
  width: number;
  underline?: boolean;
  link?: string;
}

const TEXT = rgb(0.1, 0.1, 0.12);
const LINK = rgb(0.05, 0.3, 0.75);
const RULE = rgb(0.7, 0.7, 0.74);

class Layout {
  page!: PDFPage;
  y = 0;
  readonly width: number;
  readonly height: number;
  readonly margin: number;
  pageCount = 0;

  constructor(
    readonly doc: PDFDocument,
    readonly fonts: Fonts,
    o: DocPdfOptions,
  ) {
    const s = PAGE_SIZES[o.pageSize];
    [this.width, this.height] = o.landscape ? [s.height, s.width] : [s.width, s.height];
    this.margin = mmToPt(o.margin);
    this.newPage();
  }

  get contentWidth() {
    return this.width - this.margin * 2;
  }

  newPage() {
    this.page = this.doc.addPage([this.width, this.height]);
    this.y = this.height - this.margin;
    this.pageCount++;
  }

  ensure(h: number) {
    if (this.y - h < this.margin && this.y < this.height - this.margin) this.newPage();
  }

  /** Word-wraps styled runs into lines of fragments. */
  wrapRuns(runs: Run[], size: number, maxWidth: number, forceBold = false): Frag[][] {
    const lines: Frag[][] = [[]];
    let lineWidth = 0;
    const push = (f: Frag) => {
      lines[lines.length - 1]!.push(f);
      lineWidth += f.width;
    };
    for (const r of runs) {
      const font = fontFor(this.fonts, { bold: r.bold || forceBold, italic: r.italic });
      const parts = this.fonts.clean(r.text.replace(/\n/g, " ")).split(" ");
      parts.forEach((part, pi) => {
        if (pi > 0) {
          lines.push([]);
          lineWidth = 0;
        }
        for (const token of part.split(/(\s+)/)) {
          if (!token) continue;
          const isSpace = /^\s+$/.test(token);
          const t = isSpace ? " " : token;
          const w = font.widthOfTextAtSize(t, size);
          if (isSpace) {
            if (lineWidth > 0) push({ text: t, font, width: w, underline: r.underline || Boolean(r.link), link: r.link });
            continue;
          }
          if (lineWidth + w > maxWidth && lineWidth > 0) {
            // Drop trailing space before breaking.
            const cur = lines[lines.length - 1]!;
            while (cur.length && /^\s+$/.test(cur[cur.length - 1]!.text)) cur.pop();
            lines.push([]);
            lineWidth = 0;
          }
          if (w > maxWidth) {
            // A single word wider than the line: hard-break it.
            let chunk = "";
            for (const ch of t) {
              if (font.widthOfTextAtSize(chunk + ch, size) > maxWidth && chunk) {
                push({ text: chunk, font, width: font.widthOfTextAtSize(chunk, size), underline: r.underline, link: r.link });
                lines.push([]);
                lineWidth = 0;
                chunk = ch;
              } else chunk += ch;
            }
            if (chunk) push({ text: chunk, font, width: font.widthOfTextAtSize(chunk, size), underline: r.underline || Boolean(r.link), link: r.link });
          } else push({ text: t, font, width: w, underline: r.underline || Boolean(r.link), link: r.link });
        }
      });
    }
    return lines;
  }

  drawLine(frags: Frag[], x: number, baseline: number, size: number) {
    let cx = x;
    for (const f of frags) {
      if (f.text.trim() || f.underline) {
        this.page.drawText(f.text, { x: cx, y: baseline, size, font: f.font, color: f.link ? LINK : TEXT });
        if (f.underline) this.page.drawLine({ start: { x: cx, y: baseline - size * 0.12 }, end: { x: cx + f.width, y: baseline - size * 0.12 }, thickness: Math.max(0.4, size / 18), color: f.link ? LINK : TEXT });
        if (f.link) addLink(this.doc, this.page, [cx, baseline - size * 0.25, cx + f.width, baseline + size * 0.85], f.link);
      }
      cx += f.width;
    }
  }

  paragraph(runs: Run[], size: number, opts: { indent?: number; bold?: boolean; spaceAfter?: number; marker?: string } = {}) {
    const indent = opts.indent ?? 0;
    const lh = size * 1.35;
    const lines = this.wrapRuns(runs, size, this.contentWidth - indent, opts.bold);
    lines.forEach((frags, i) => {
      this.ensure(lh);
      const baseline = this.y - size;
      if (i === 0 && opts.marker) {
        const mw = this.fonts.regular.widthOfTextAtSize(opts.marker, size);
        this.page.drawText(opts.marker, { x: this.margin + indent - mw - size * 0.4, y: baseline, size, font: this.fonts.regular, color: TEXT });
      }
      this.drawLine(frags, this.margin + indent, baseline, size);
      this.y -= lh;
    });
    this.y -= opts.spaceAfter ?? size * 0.6;
  }

  async image(block: Extract<Block, { kind: "image" }>): Promise<boolean> {
    if (block.mime === "image/gif") return false;
    const img = block.mime === "image/png" ? await this.doc.embedPng(block.data) : await this.doc.embedJpg(block.data);
    // Images are placed at 96 dpi (as Word does), shrunk to fit the page.
    const maxH = this.height - this.margin * 2;
    const scale = Math.min(0.75, this.contentWidth / block.width, maxH / block.height);
    const w = block.width * scale;
    const h = block.height * scale;
    this.ensure(h);
    this.page.drawImage(img, { x: this.margin, y: this.y - h, width: w, height: h });
    this.y -= h + 8;
    return true;
  }

  table(rows: Run[][][], size: number) {
    const cols = Math.max(...rows.map((r) => r.length));
    const pad = 4;
    // Column widths proportional to content (min 8% each), filling the content width.
    const natural = Array.from({ length: cols }, (_, c) => Math.max(20, ...rows.map((r) => Math.min(300, this.fonts.regular.widthOfTextAtSize(this.fonts.clean((r[c] ?? []).map((x) => x.text).join("")), size)))));
    const sum = natural.reduce((a, b) => a + b, 0);
    const minW = this.contentWidth * 0.08;
    let widths = natural.map((w) => Math.max(minW, (w / sum) * this.contentWidth));
    const k = this.contentWidth / widths.reduce((a, b) => a + b, 0);
    widths = widths.map((w) => w * k);
    const lh = size * 1.3;
    for (const row of rows) {
      const cellLines = widths.map((w, c) => this.wrapRuns(row[c] ?? [], size, w - pad * 2));
      const height = Math.max(...cellLines.map((l) => l.length)) * lh + pad * 2;
      this.ensure(Math.min(height, this.height - this.margin * 2));
      let x = this.margin;
      const top = this.y;
      cellLines.forEach((lines, c) => {
        let y = top - pad;
        for (const frags of lines) {
          if (y - lh < this.margin) break; // a single row taller than a page is cut at the page end
          this.drawLine(frags, x + pad, y - size, size);
          y -= lh;
        }
        this.page.drawRectangle({ x, y: Math.max(this.margin, top - height), width: widths[c]!, height: Math.min(height, top - this.margin), borderColor: RULE, borderWidth: 0.6 });
        x += widths[c]!;
      });
      this.y = Math.max(this.margin, top - height);
    }
    this.y -= size * 0.8;
  }
}

const HEADING_SCALE = [1.8, 1.45, 1.25, 1.1, 1.0, 1.0];

/** Lays out a document model as a PDF. */
export async function modelToPdf(model: DocModel, options: DocPdfOptions = DEFAULT_DOC_PDF): Promise<{ bytes: Uint8Array; pageCount: number; warnings: string[] }> {
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  const L = new Layout(doc, fonts, options);
  const size = options.fontSize;
  let skippedGifs = 0;
  for (const b of model.blocks) {
    switch (b.kind) {
      case "heading": {
        const s = size * HEADING_SCALE[b.level - 1]!;
        L.ensure(s * 3);
        L.y -= s * 0.4;
        L.paragraph(b.runs, s, { bold: true, spaceAfter: s * 0.4 });
        break;
      }
      case "paragraph":
        L.paragraph(b.runs, size);
        break;
      case "list":
        b.items.forEach((item, i) => {
          const marker = b.ordered ? `${b.items.slice(0, i + 1).filter((x) => x.level === item.level).length}.` : item.level % 2 ? "◦" : "•";
          L.paragraph(item.runs, size, { indent: 18 + item.level * 18, marker, spaceAfter: size * 0.25 });
        });
        L.y -= size * 0.4;
        break;
      case "table":
        L.table(b.rows, size * 0.9);
        break;
      case "image":
        if (!(await L.image(b))) skippedGifs++;
        break;
      case "pageBreak":
        L.newPage();
        break;
    }
  }
  if (model.title) doc.setTitle(fonts.clean(model.title));
  doc.setCreator("Atlas Workspace");
  doc.setProducer("Atlas Workspace (pdf-lib)");
  const warnings: string[] = [];
  const miss = missingGlyphWarning(fonts.missing());
  if (miss) warnings.push(miss);
  if (skippedGifs) warnings.push(`${skippedGifs} GIF image${skippedGifs === 1 ? " was" : "s were"} left out because PDF output supports PNG and JPEG only.`);
  return { bytes: await doc.save({ useObjectStreams: true }), pageCount: doc.getPageCount(), warnings };
}

/** Plain-text cell wrapping for the sheet renderer. */
export function wrapCell(text: string, maxWidth: number, font: PDFFont, size: number): string[] {
  return wrapLines(text, maxWidth, (s) => font.widthOfTextAtSize(s, size));
}
