import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { readDocx } from "@/features/convert/domain/docx-read";
import { modelToDocx } from "@/features/convert/domain/docx-write";
import { modelToText, type DocModel } from "@/features/convert/domain/model";
import { modelToPdf, setFontLoader } from "@/features/convert/domain/pdf-layout";
import {
  buildLines,
  combineTables,
  extractPdfText,
  findTables,
  joinLines,
  mergeWrappedRows,
  pagesToModel,
  readPdfAsModel,
  setPdfjsLoader,
  tablesFromPages,
  type TextItem,
} from "@/features/convert/domain/pdf-text";
import { optimizePdf, inspectForOptimize } from "@/features/convert/domain/optimize";

const FONT_DIR = path.resolve("node_modules/pdfjs-dist/standard_fonts");
const font = (n: string) => new Uint8Array(fs.readFileSync(path.join(FONT_DIR, `LiberationSans-${n}.ttf`)));

beforeAll(() => {
  setPdfjsLoader(async () => legacyPdfjs as unknown as typeof import("pdfjs-dist"));
  setFontLoader(async () => ({ regular: font("Regular"), bold: font("Bold"), italic: font("Italic"), boldItalic: font("BoldItalic") }));
});

/** A PDF with a title, paragraph, bullets and a 3-column table, drawn with real text. */
async function makeReportPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([595, 842]);
  page.drawText("Annual Summary", { x: 50, y: 780, size: 24, font: bold });
  page.drawText("Sales grew strongly this year across", { x: 50, y: 740, size: 11, font: helv });
  page.drawText("every region we operate in.", { x: 50, y: 726, size: 11, font: helv });
  page.drawText("• Faster delivery", { x: 50, y: 700, size: 11, font: helv });
  page.drawText("• Lower costs", { x: 50, y: 686, size: 11, font: helv });
  const rows = [
    ["Region", "Units", "Revenue"],
    ["North", "120", "4,500.00"],
    ["South", "98", "3,120.50"],
    ["East", "143", "5,010.75"],
  ];
  rows.forEach((r, i) => {
    const y = 640 - i * 18;
    page.drawText(r[0]!, { x: 50, y, size: 11, font: i === 0 ? bold : helv });
    page.drawText(r[1]!, { x: 220, y, size: 11, font: i === 0 ? bold : helv });
    page.drawText(r[2]!, { x: 360, y, size: 11, font: i === 0 ? bold : helv });
  });
  const p2 = doc.addPage([595, 842]);
  ["Region", "Units", "Revenue"].forEach((t, c) => p2.drawText(t, { x: [50, 220, 360][c]!, y: 780, size: 11, font: bold }));
  ["West", "77", "2,000.00"].forEach((t, c) => p2.drawText(t, { x: [50, 220, 360][c]!, y: 762, size: 11, font: helv }));
  return doc.save();
}

async function blankPdf(pages = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 300]);
  return doc.save();
}

const item = (str: string, x: number, y: number, fontSize = 10, width = str.length * fontSize * 0.5): TextItem => ({ str, x, y, width, fontSize });

describe("line and table analysis (pure)", () => {
  it("groups items on a baseline and splits on wide gaps", () => {
    const lines = buildLines([item("Name", 10, 100), item("Age", 200, 100.5), item("Alice", 10, 85), item("34", 200, 85), item("Title", 10, 130, 18)]);
    expect(lines.map((l) => l.text)).toEqual(["Title", "Name Age", "Alice 34"]);
    expect(lines[1]!.segments.map((s) => s.text)).toEqual(["Name", "Age"]);
  });

  it("finds a table and assigns right-aligned numbers to the right column", () => {
    const lines = buildLines([item("Item", 10, 100), item("Price", 200, 100), item("Pen", 10, 85), item("1.5", 215, 85), item("Notebook", 10, 70), item("12.25", 205, 70)]);
    const [t] = findTables(lines, 1);
    expect(t!.rows).toEqual([
      ["Item", "Price"],
      ["Pen", "1.5"],
      ["Notebook", "12.25"],
    ]);
  });

  it("merges wrapped rows and drops repeated headers when combining pages", () => {
    expect(mergeWrappedRows([["A", "long text"], ["", "continues"], ["B", "x"]])).toEqual([["A", "long text continues"], ["B", "x"]]);
    const t = (rows: string[][]) => ({ page: 1, start: 0, end: rows.length, rows });
    expect(combineTables([t([["H1", "H2"], ["a", "b"]]), t([["H1", "H2"], ["c", "d"]])], true)).toEqual([["H1", "H2"], ["a", "b"], ["c", "d"]]);
    expect(combineTables([t([["H1", "H2"], ["a", "b"]]), t([["H1", "H2"]])], false)).toHaveLength(3);
  });

  it("joins hyphenated line ends", () => {
    expect(joinLines(["a well-", "known fact", "and more"])).toBe("a well-known fact and more");
  });

  it("rebuilds headings, paragraphs and lists", () => {
    const model = pagesToModel(
      [{ page: 1, width: 600, height: 800, items: [item("Big Title", 10, 700, 22), item("First line of text that", 10, 660), item("continues here.", 10, 648), item("• one", 10, 620), item("• two", 10, 606)] }],
      { detectTables: true, pageBreaks: true },
    );
    expect(model.blocks.map((b) => b.kind)).toEqual(["heading", "paragraph", "list"]);
    expect(modelToText(model)).toContain("First line of text that continues here.");
  });
});

describe("PDF text extraction with pdf.js", () => {
  it("extracts text and tables from a real PDF", async () => {
    const bytes = await makeReportPdf();
    const res = await extractPdfText({ name: "report.pdf", bytes });
    expect(res.pageCount).toBe(2);
    expect(res.imageOnlyPages).toEqual([]);
    const tables = tablesFromPages(res.pages);
    const grid = combineTables(tables, true);
    expect(grid).toEqual([
      ["Region", "Units", "Revenue"],
      ["North", "120", "4,500.00"],
      ["South", "98", "3,120.50"],
      ["East", "143", "5,010.75"],
      ["West", "77", "2,000.00"],
    ]);
  });

  it("converts a PDF to an editable DOCX that reopens with its structure", async () => {
    const { model } = await readPdfAsModel({ name: "report.pdf", bytes: await makeReportPdf() }, { detectTables: true, pageBreaks: true });
    const { bytes } = await modelToDocx(model);
    const back = await readDocx({ name: "report.docx", bytes });
    const kinds = back.model.blocks.map((b) => b.kind);
    expect(kinds[0]).toBe("heading");
    expect(kinds).toContain("table");
    expect(kinds).toContain("list");
    const text = modelToText(back.model);
    expect(text).toContain("Annual Summary");
    expect(text).toContain("Sales grew strongly this year across every region we operate in.");
    expect(text).toContain("North\t120\t4,500.00");
  });

  it("refuses image-only (scanned) PDFs instead of producing an empty file", async () => {
    await expect(readPdfAsModel({ name: "scan.pdf", bytes: await blankPdf(2) }, { detectTables: true, pageBreaks: true })).rejects.toMatchObject({ code: "no-content", message: expect.stringMatching(/OCR/) });
  });

  it("rejects corrupt PDFs, non-PDFs and out-of-range pages", async () => {
    const good = await makeReportPdf();
    await expect(extractPdfText({ name: "x.pdf", bytes: new TextEncoder().encode("%PDF-1.7\ngarbage") })).rejects.toMatchObject({ code: "corrupt" });
    await expect(extractPdfText({ name: "x.pdf", bytes: new TextEncoder().encode("hello") })).rejects.toMatchObject({ code: "wrong-type" });
    await expect(extractPdfText({ name: "x.pdf", bytes: good }, { pages: [9] })).rejects.toMatchObject({ code: "limit" });
    await expect(extractPdfText({ name: "x.pdf", bytes: good }, { maxPages: 1 })).rejects.toMatchObject({ code: "limit" });
  });
});

describe("document model to PDF", () => {
  const model: DocModel = {
    title: "Résumé — Zoë",
    warnings: [],
    blocks: [
      { kind: "heading", level: 1, runs: [{ text: "Résumé — Zoë Łukasiewicz" }] },
      { kind: "paragraph", runs: [{ text: "Greek αβγ, Cyrillic Привет, and " }, { text: "a link", link: "https://example.com/" }, { text: " 😀 漢字" }] },
      { kind: "list", ordered: true, items: [{ runs: [{ text: "First" }], level: 0 }, { runs: [{ text: "Second" }], level: 0 }] },
      { kind: "table", rows: [[[{ text: "Key" }], [{ text: "Value" }]], [[{ text: "Long ".repeat(60) }], [{ text: "x" }]]] },
      { kind: "pageBreak" },
      { kind: "paragraph", runs: [{ text: "Second page" }] },
    ],
  };

  it("writes a PDF whose text (including Unicode) can be read back", async () => {
    const { bytes, pageCount, warnings } = await modelToPdf(model);
    expect(pageCount).toBe(2);
    expect(warnings.join(" ")).toMatch(/3 characters.*replaced/);
    const res = await extractPdfText({ name: "out.pdf", bytes });
    const text = res.pages.map((p) => buildLines(p.items).map((l) => l.text).join("\n")).join("\n");
    expect(text).toContain("Résumé — Zoë Łukasiewicz");
    expect(text).toContain("Привет");
    expect(text).toContain("αβγ");
    expect(text).toContain("Second page");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toBe("Résumé — Zoë");
    const annots = doc.getPage(0).node.Annots();
    expect(annots?.size()).toBeGreaterThan(0);
  });
});

describe("PDF optimisation", () => {
  it("never claims a smaller file when it isn't, and keeps every page", async () => {
    const bytes = await makeReportPdf();
    const res = await optimizePdf({ name: "a.pdf", bytes }, "safe");
    expect(res.smaller).toBe(res.after < res.before);
    const back = await PDFDocument.load(res.bytes);
    expect(back.getPageCount()).toBe(2);
  });

  it("drops unreferenced objects in rebuild mode and reports document extras", async () => {
    const doc = await PDFDocument.load(await makeReportPdf());
    // An orphaned 200 KB stream nothing references, as editors often leave behind.
    doc.context.register(doc.context.flateStream(new Uint8Array(200_000).map((_, i) => (i * 7919) % 251)));
    const form = doc.getForm();
    form.createTextField("name").addToPage(doc.getPage(0), { x: 50, y: 50 });
    const bloated = await doc.save();
    const info = await inspectForOptimize({ name: "b.pdf", bytes: bloated });
    expect(info.extras.formFields).toBe(true);
    const res = await optimizePdf({ name: "b.pdf", bytes: bloated }, "rebuild");
    expect(res.smaller).toBe(true);
    expect(res.removed).toContain("fillable form fields");
    const back = await extractPdfText({ name: "c.pdf", bytes: res.bytes });
    expect(back.pages[0]!.items.map((i) => i.str).join(" ")).toContain("Annual Summary");
  });

  it("removes document properties on request", async () => {
    const doc = await PDFDocument.load(await makeReportPdf());
    doc.setAuthor("Secret Author");
    const res = await optimizePdf({ name: "a.pdf", bytes: await doc.save() }, "safe", { removeMetadata: true });
    expect((await PDFDocument.load(res.bytes)).getAuthor() ?? "").toBe("");
  });

  it("rejects password-protected PDFs clearly", async () => {
    // Minimal PDF whose trailer declares encryption.
    // new Uint8Array(): pdf-lib checks instanceof, and jsdom has its own Uint8Array.
    const enc = new Uint8Array(new TextEncoder().encode("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n3 0 obj<</Filter/Standard/V 1/R 2/O(x)/U(x)/P -4>>endobj\ntrailer<</Root 1 0 R/Encrypt 3 0 R>>\n%%EOF"));
    await expect(optimizePdf({ name: "locked.pdf", bytes: enc }, "safe")).rejects.toMatchObject({ code: "encrypted" });
  });
});
