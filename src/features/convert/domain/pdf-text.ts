import { ConversionError } from "./errors";
import { LIMITS, requirePdf, type InputFile } from "./detect";
import type { Block, DocModel, ListItem } from "./model";

/*
 * Reading text from PDFs with pdf.js, and rebuilding structure from text
 * positions. A PDF stores positioned glyphs, not paragraphs or tables, so
 * the structure is inferred:
 *  - items on the same baseline form a line; big horizontal gaps split a
 *    line into segments (possible table cells);
 *  - lines close together with the same font size form a paragraph;
 *  - lines in a clearly larger font than the body text become headings;
 *  - lines starting with •, -, – or "1." become list items;
 *  - runs of lines with two or more aligned segments become tables.
 * Scanned (image-only) pages contain no text; Toolnest has no OCR, so they are
 * reported, never "converted" into empty output.
 *
 * The pdf.js module is injected so tests can use its Node build.
 */

export type PdfjsModule = typeof import("pdfjs-dist");

/** Where the pdf.js worker is served from (copied into /public by scripts/copy-vendor-assets.mjs). */
export const PDF_WORKER_URL = "/vendor/pdfjs/pdf.worker.min.mjs";

let pdfjsLoader: () => Promise<PdfjsModule> = async () => {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
  return pdfjs;
};

/** Test hook: use another pdf.js build (e.g. the legacy Node build). */
export function setPdfjsLoader(loader: () => Promise<PdfjsModule>) {
  pdfjsLoader = loader;
}

export interface TextItem {
  str: string;
  x: number;
  /** Baseline, measured from the bottom of the page. */
  y: number;
  width: number;
  fontSize: number;
}

export interface PageText {
  /** 1-based. */
  page: number;
  width: number;
  height: number;
  items: TextItem[];
}

export interface PdfTextResult {
  pageCount: number;
  pages: PageText[];
  /** 1-based numbers of pages without any extractable text (likely scanned). */
  imageOnlyPages: number[];
}

/** Extracts positioned text from the chosen pages (all when omitted). */
export async function extractPdfText(file: InputFile, options: { pages?: number[]; maxPages?: number; onProgress?: (done: number, total: number) => void } = {}): Promise<PdfTextResult> {
  requirePdf(file, LIMITS.pdfText);
  const pdfjs = await pdfjsLoader();
  const task = pdfjs.getDocument({
    data: file.bytes.slice(),
    // Never fetch anything (no remote fonts or CMaps) and never render XFA forms.
    // PDF JavaScript is not run: pdf.js only executes it with a scripting sandbox, which is not set up here.
    enableXfa: false,
    useWorkerFetch: false,
    disableFontFace: true,
    useSystemFonts: false,
    stopAtErrors: false,
    verbosity: 0,
  });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch (e) {
    const name = (e as { name?: string })?.name ?? "";
    if (name === "PasswordException") throw new ConversionError("encrypted", "This PDF is password-protected. Open it in a PDF reader, remove the password and try again.");
    throw new ConversionError("corrupt", `The PDF could not be read. It may be damaged. (${e instanceof Error ? e.message : String(e)})`);
  }
  try {
    const pageCount = doc.numPages;
    const maxPages = options.maxPages ?? LIMITS.pdfTextPages;
    const wanted = options.pages?.length ? options.pages : Array.from({ length: pageCount }, (_, i) => i + 1);
    if (wanted.length > maxPages) throw new ConversionError("limit", `This PDF has ${wanted.length} pages to read. The limit is ${maxPages} pages at a time; choose a page range.`);
    const pages: PageText[] = [];
    const imageOnlyPages: number[] = [];
    for (const n of wanted) {
      if (n < 1 || n > pageCount) throw new ConversionError("limit", `Page ${n} does not exist; the PDF has ${pageCount} pages.`);
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: TextItem[] = [];
      for (const raw of content.items) {
        if (!("str" in raw)) continue;
        const [a, b, c, d, e, f] = raw.transform as number[];
        const fontSize = Math.hypot(c!, d!) || Math.hypot(a!, b!) || 1;
        if (raw.str === "" && !raw.hasEOL) continue;
        // Rotated text (vertical labels) can't be placed in lines reliably; keep it as its own line.
        items.push({ str: raw.str, x: e!, y: f!, width: raw.width, fontSize });
      }
      if (!items.some((i) => i.str.trim())) imageOnlyPages.push(n);
      pages.push({ page: n, width: viewport.width, height: viewport.height, items });
      page.cleanup();
      options.onProgress?.(pages.length, wanted.length);
    }
    return { pageCount, pages, imageOnlyPages };
  } finally {
    await task.destroy();
  }
}

/* --------------------------------- Lines --------------------------------- */

export interface Segment {
  x0: number;
  x1: number;
  text: string;
}

export interface Line {
  y: number;
  x0: number;
  x1: number;
  fontSize: number;
  text: string;
  segments: Segment[];
}

/**
 * Groups items into lines (same baseline, within half a font size) and
 * splits each line into segments where the gap exceeds `gapFactor` × font size.
 */
export function buildLines(items: TextItem[], gapFactor = 1.2): Line[] {
  // pdf.js inserts whitespace-only items that stretch across gaps; they would
  // glue table columns together. Spaces are re-derived from the gaps instead.
  const sorted = items.filter((i) => i.str.trim() !== "").sort((a, b) => b.y - a.y || a.x - b.x);
  const groups: TextItem[][] = [];
  for (const item of sorted) {
    const g = groups[groups.length - 1];
    const ref = g?.[0];
    if (g && ref && Math.abs(ref.y - item.y) <= Math.max(ref.fontSize, item.fontSize) * 0.5) g.push(item);
    else groups.push([item]);
  }
  const lines: Line[] = [];
  for (const g of groups) {
    g.sort((a, b) => a.x - b.x);
    const fontSize = median(g.map((i) => i.fontSize));
    const segments: Segment[] = [];
    let text = "";
    let cur: Segment | null = null;
    let prevEnd = -Infinity;
    for (const it of g) {
      const gap = it.x - prevEnd;
      if (!cur || gap > fontSize * gapFactor) {
        if (cur) segments.push(cur);
        if (text && !/\s$/.test(text)) text += gap > fontSize * gapFactor ? "  " : " ";
        cur = { x0: it.x, x1: it.x + it.width, text: it.str };
        text += it.str;
      } else {
        const needsSpace = gap > fontSize * 0.15 && !/\s$/.test(cur.text) && !/^\s/.test(it.str);
        cur.text += (needsSpace ? " " : "") + it.str;
        text += (needsSpace ? " " : "") + it.str;
        cur.x1 = Math.max(cur.x1, it.x + it.width);
      }
      prevEnd = Math.max(prevEnd, it.x + it.width);
    }
    if (cur) segments.push(cur);
    const clean = segments.map((s) => ({ ...s, text: s.text.replace(/\s+/g, " ").trim() })).filter((s) => s.text);
    if (!clean.length) continue;
    lines.push({ y: g[0]!.y, x0: clean[0]!.x0, x1: clean[clean.length - 1]!.x1, fontSize, text: text.replace(/\s+/g, " ").trim(), segments: clean });
  }
  return lines;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
}

/* -------------------------------- Tables -------------------------------- */

export interface TableRegion {
  page: number;
  /** Index range in the page's lines (inclusive start, exclusive end). */
  start: number;
  end: number;
  rows: string[][];
}

/** Column intervals from segments of the lines that have the most common segment count. */
function columnIntervals(lines: Line[]): Array<[number, number]> {
  const counts = new Map<number, number>();
  for (const l of lines) if (l.segments.length >= 2) counts.set(l.segments.length, (counts.get(l.segments.length) ?? 0) + 1);
  const modal = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
  const spans = lines
    .filter((l) => l.segments.length === modal)
    .flatMap((l) => l.segments.map((s) => [s.x0, s.x1] as [number, number]))
    .sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [a, b] of spans) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  return merged;
}

/** Places each segment in the column it overlaps most (or the nearest one). */
export function assignColumns(lines: Line[], intervals: Array<[number, number]>): string[][] {
  return lines.map((l) => {
    const row: string[] = Array.from({ length: intervals.length }, () => "");
    for (const s of l.segments) {
      let best = 0;
      let bestScore = -Infinity;
      intervals.forEach(([a, b], i) => {
        const overlap = Math.min(b, s.x1) - Math.max(a, s.x0);
        const score = overlap > 0 ? overlap : -Math.min(Math.abs(s.x0 - b), Math.abs(a - s.x1));
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      });
      row[best] = row[best] ? `${row[best]} ${s.text}` : s.text;
    }
    return row;
  });
}

/**
 * Finds tables: runs of at least `minRows` consecutive lines with two or
 * more segments. A single-segment line between table lines is kept as a
 * (wrapped) row so cell text is not lost.
 */
export function findTables(lines: Line[], page: number, minRows = 2): TableRegion[] {
  const tables: TableRegion[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i]!.segments.length < 2) {
      i++;
      continue;
    }
    let end = i + 1;
    while (end < lines.length) {
      const l = lines[end]!;
      if (l.segments.length >= 2) end++;
      else if (end + 1 < lines.length && lines[end + 1]!.segments.length >= 2 && l.text.length < 80) end++;
      else break;
    }
    const multi = lines.slice(i, end).filter((l) => l.segments.length >= 2).length;
    if (multi >= minRows) {
      const region = lines.slice(i, end);
      const intervals = columnIntervals(region);
      if (intervals.length >= 2) tables.push({ page, start: i, end, rows: assignColumns(region, intervals) });
    }
    i = end;
  }
  return tables;
}

/** Joins rows whose first cell is empty into the row above (wrapped cell text). */
export function mergeWrappedRows(rows: string[][]): string[][] {
  const out: string[][] = [];
  for (const row of rows) {
    const prev = out[out.length - 1];
    if (prev && row[0] === "" && row.some((c) => c !== "")) {
      row.forEach((c, i) => {
        if (c) prev[i] = prev[i] ? `${prev[i]} ${c}` : c;
      });
    } else out.push([...row]);
  }
  return out;
}

export interface TableExtractOptions {
  gapFactor: number;
  mergeWrapped: boolean;
  /** Drop later rows identical to the first row (headers repeated on each page). */
  dropRepeatedHeaders: boolean;
}

export const DEFAULT_TABLE_OPTIONS: TableExtractOptions = { gapFactor: 1.2, mergeWrapped: false, dropRepeatedHeaders: true };

export function tablesFromPages(pages: PageText[], options: TableExtractOptions = DEFAULT_TABLE_OPTIONS): TableRegion[] {
  const out: TableRegion[] = [];
  for (const p of pages) {
    for (const t of findTables(buildLines(p.items, options.gapFactor), p.page)) {
      out.push({ ...t, rows: options.mergeWrapped ? mergeWrappedRows(t.rows) : t.rows });
    }
  }
  return out;
}

/** Combines tables into one grid: widest column count, repeated headers optionally removed. */
export function combineTables(tables: TableRegion[], dropRepeatedHeaders: boolean): string[][] {
  const width = Math.max(0, ...tables.map((t) => Math.max(0, ...t.rows.map((r) => r.length))));
  const rows: string[][] = [];
  const header = tables[0]?.rows[0]?.join("\u0001");
  tables.forEach((t, ti) => {
    t.rows.forEach((r, ri) => {
      if (dropRepeatedHeaders && ti > 0 && ri === 0 && r.join("\u0001") === header) return;
      rows.push([...r, ...Array.from({ length: width - r.length }, () => "")]);
    });
  });
  return rows;
}

/* ------------------------------ PDF → model ------------------------------ */

export interface PdfToDocOptions {
  detectTables: boolean;
  pageBreaks: boolean;
}

const BULLET = /^([•◦▪▫●○■□‣⁃∙·\-–—*])\s+(.*)$/;
const NUMBERED = /^(\d{1,3}|[a-zA-Z])[.)]\s+(.*)$/;

/** Body font size: the size used by the most characters. */
export function bodyFontSize(lines: Line[]): number {
  const weight = new Map<number, number>();
  for (const l of lines) {
    const k = Math.round(l.fontSize * 2) / 2;
    weight.set(k, (weight.get(k) ?? 0) + l.text.length);
  }
  return [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12;
}

/** Rebuilds headings, paragraphs, lists and tables from page text. */
export function pagesToModel(pages: PageText[], options: PdfToDocOptions): DocModel {
  const allLines = pages.map((p) => buildLines(p.items));
  const body = bodyFontSize(allLines.flat());
  const headingSizes = [...new Set(allLines.flat().filter((l) => l.fontSize >= body * 1.15 && l.text.length <= 150).map((l) => Math.round(l.fontSize * 2) / 2))].sort((a, b) => b - a);
  const levelOf = (size: number) => Math.min(6, headingSizes.indexOf(Math.round(size * 2) / 2) + 1) as 1 | 2 | 3 | 4 | 5 | 6;

  const blocks: Block[] = [];
  pages.forEach((p, pi) => {
    const lines = allLines[pi]!;
    if (pi > 0 && options.pageBreaks && blocks.length) blocks.push({ kind: "pageBreak" });
    const tables = options.detectTables ? findTables(lines, p.page, 3).filter((t) => !looksLikeColumns(t)) : [];
    let para: Line[] = [];
    let list: { ordered: boolean; items: ListItem[] } | null = null;
    const flushPara = () => {
      if (para.length) blocks.push({ kind: "paragraph", runs: [{ text: joinLines(para.map((l) => l.text)) }] });
      para = [];
    };
    const flushList = () => {
      if (list) blocks.push({ kind: "list", ...list });
      list = null;
    };
    for (let i = 0; i < lines.length; i++) {
      const table = tables.find((t) => t.start === i);
      if (table) {
        flushPara();
        flushList();
        blocks.push({ kind: "table", rows: table.rows.map((r) => r.map((c) => [{ text: c }])) });
        i = table.end - 1;
        continue;
      }
      const l = lines[i]!;
      const prev = lines[i - 1];
      const size = Math.round(l.fontSize * 2) / 2;
      if (headingSizes.includes(size)) {
        flushPara();
        flushList();
        const last = blocks[blocks.length - 1];
        // A heading wrapped over two lines in the same size stays one heading.
        if (last?.kind === "heading" && prev && Math.round(prev.fontSize * 2) / 2 === size && prev.y - l.y < l.fontSize * 1.6) last.runs[0]!.text += ` ${l.text}`;
        else blocks.push({ kind: "heading", level: levelOf(l.fontSize), runs: [{ text: l.text }] });
        continue;
      }
      const bullet = BULLET.exec(l.text);
      const numbered = !bullet ? NUMBERED.exec(l.text) : null;
      if (bullet || numbered) {
        flushPara();
        const ordered = Boolean(numbered);
        if (list && list.ordered !== ordered) flushList();
        list ??= { ordered, items: [] };
        list.items.push({ runs: [{ text: (bullet ?? numbered)![2]! }], level: 0 });
        continue;
      }
      // A continuation line of the last list item: same block, indented, close below.
      if (list && prev && prev.y - l.y < l.fontSize * 1.6 && l.x0 > (lines[i - 1]?.x0 ?? 0) - 2) {
        const item = list.items[list.items.length - 1]!;
        item.runs[0]!.text = joinLines([item.runs[0]!.text, l.text]);
        continue;
      }
      flushList();
      const gap = prev ? prev.y - l.y : 0;
      if (para.length && (gap > Math.max(l.fontSize, prev!.fontSize) * 1.6 || Math.abs(l.fontSize - prev!.fontSize) > 0.5)) flushPara();
      para.push(l);
    }
    flushPara();
    flushList();
  });
  return { blocks, warnings: [] };
}

/** Two wide "columns" of long text are a two-column page layout, not a table. */
function looksLikeColumns(t: TableRegion): boolean {
  const cells = t.rows.flat().filter(Boolean);
  const avg = cells.reduce((s, c) => s + c.length, 0) / Math.max(1, cells.length);
  return t.rows[0]!.length === 2 && avg > 30;
}

/** Joins wrapped lines; a line ending in a hyphen joins the next without a space. */
export function joinLines(lines: string[]): string {
  return lines.reduce((acc, l) => (!acc ? l : /[-‐]$/.test(acc) && /^[a-z]/.test(l) ? acc + l : `${acc} ${l}`), "");
}

export const PDF_TO_DOCX_LIMITS = [
  "The layout is rebuilt from text positions, so exact visual fidelity is not guaranteed: fonts, colours, columns, spacing and positions are approximated.",
  "Headings are detected from larger text; tables from aligned columns. Check the result before you rely on it.",
  "Images, charts, form fields and annotations are not carried over.",
  "Scanned or image-only pages contain no text. Toolnest has no OCR, so their content cannot be converted.",
];

/** PDF → document model with honest warnings. */
export async function readPdfAsModel(file: InputFile, options: PdfToDocOptions & { pages?: number[]; onProgress?: (done: number, total: number) => void }): Promise<{ model: DocModel; pageCount: number; imageOnlyPages: number[] }> {
  const res = await extractPdfText(file, { pages: options.pages, onProgress: options.onProgress });
  if (res.imageOnlyPages.length === res.pages.length) {
    throw new ConversionError("no-content", "This PDF has no extractable text. It is probably a scanned document or made of images. Converting it would need OCR (text recognition), which Toolnest does not have, so no file was created.");
  }
  const model = pagesToModel(
    res.pages.filter((p) => !res.imageOnlyPages.includes(p.page)),
    options,
  );
  const warnings: string[] = [];
  if (res.imageOnlyPages.length) warnings.push(`Page${res.imageOnlyPages.length === 1 ? "" : "s"} ${res.imageOnlyPages.join(", ")} ${res.imageOnlyPages.length === 1 ? "has" : "have"} no text (probably scanned) and ${res.imageOnlyPages.length === 1 ? "is" : "are"} not in the output. Toolnest has no OCR.`);
  return { model: { ...model, warnings }, pageCount: res.pageCount, imageOnlyPages: res.imageOnlyPages };
}
