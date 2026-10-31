import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { strToU8, zipSync, unzipSync } from "fflate";
import * as XLSX from "xlsx";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { readSpreadsheet, rowsToCsv, sheetsToPdf, sheetsToXlsx, typedCell, safeSheetTitle, cellToText, DEFAULT_CSV_OPTIONS, DEFAULT_SHEET_PDF } from "@/features/convert/domain/sheets";
import { inspectZip, isUnsafeEntryName, readZipDirectory, readZipEntry } from "@/features/convert/domain/zip";
import { baseNameOf, extensionMismatch, outputName, sniff, requirePdf, checkSize } from "@/features/convert/domain/detect";
import { inspectFile } from "@/features/convert/domain/file-info";
import { buildLines, extractPdfText, setPdfjsLoader } from "@/features/convert/domain/pdf-text";
import { setFontLoader } from "@/features/convert/domain/pdf-layout";
import { describeError, ConversionError } from "@/features/convert/domain/errors";
import { parseCsvText } from "@/features/data/domain/parse";

const FONT_DIR = path.resolve("node_modules/pdfjs-dist/standard_fonts");
const font = (n: string) => new Uint8Array(fs.readFileSync(path.join(FONT_DIR, `LiberationSans-${n}.ttf`)));

beforeAll(() => {
  setPdfjsLoader(async () => legacyPdfjs as unknown as typeof import("pdfjs-dist"));
  setFontLoader(async () => ({ regular: font("Regular"), bold: font("Bold"), italic: font("Italic"), boldItalic: font("BoldItalic") }));
});

const enc = (s: string) => new Uint8Array(new TextEncoder().encode(s));

function workbook(sheets: Record<string, unknown[][]>, formulas: Record<string, string> = {}): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true });
    for (const [ref, f] of Object.entries(formulas)) {
      ws[ref] = { t: "n", v: 42, f };
      const range = XLSX.utils.decode_range(ws["!ref"]!);
      const cell = XLSX.utils.decode_cell(ref);
      range.e.c = Math.max(range.e.c, cell.c);
      range.e.r = Math.max(range.e.r, cell.r);
      ws["!ref"] = XLSX.utils.encode_range(range);
    }
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

describe("XLSX → CSV", () => {
  it("keeps values, Unicode, quotes, line breaks and dates, never running formulas", async () => {
    const bytes = workbook(
      { Sales: [["Name", "Note", "When", "Qty", "Paid"], ["Zoë", 'said "hi", then left', new Date(2026, 2, 4), 3.5, true], ["東京", "line1\nline2", null, -2, false]], Other: [["x"]] },
      { F2: "SUM(D2:D3)" },
    );
    const wb = await readSpreadsheet({ name: "book.xlsx", bytes });
    expect(wb.sheets.map((s) => s.name)).toEqual(["Sales", "Other"]);
    expect(wb.warnings.join(" ")).toMatch(/formula cell.*never runs formulas/);
    const csv = rowsToCsv(wb.sheets[0]!.rows, { ...DEFAULT_CSV_OPTIONS, bom: false });
    // Reopen the CSV with the real parser and compare.
    const back = parseCsvText(csv, ",");
    expect(back.ok && back.rows).toEqual([
      ["Name", "Note", "When", "Qty", "Paid", ""],
      ["Zoë", 'said "hi", then left', "2026-03-04", "3.5", "TRUE", "42"],
      ["東京", "line1\nline2", "", "-2", "FALSE", ""],
    ]);
  });

  it("protects against formula injection by default, and can be turned off", () => {
    const rows = [["=HYPERLINK(\"http://evil\")", "+1+1", "-cmd", "@SUM(A1)", "\tx", -5, "safe"]];
    expect(rowsToCsv(rows, { ...DEFAULT_CSV_OPTIONS, bom: false, lineEnding: "\n" })).toBe(`"'=HYPERLINK(""http://evil"")",'+1+1,'-cmd,'@SUM(A1),'\tx,-5,safe\n`);
    expect(rowsToCsv([["=1+1"]], { ...DEFAULT_CSV_OPTIONS, bom: false, protectFormulas: false, lineEnding: "\n" })).toBe("=1+1\n");
  });

  it("supports other delimiters, BOM and pads ragged rows", () => {
    const csv = rowsToCsv([["a;b", "c"], ["d"]], { delimiter: ";", bom: true, protectFormulas: true, lineEnding: "\r\n" });
    expect(csv).toBe('\uFEFF"a;b";c\r\nd;\r\n');
  });

  it("formats numbers without float noise", () => {
    expect(cellToText(0.1 + 0.2)).toBe("0.3");
    expect(cellToText(1e21)).toBe("1e+21");
    expect(cellToText(null)).toBe("");
  });
});

describe("CSV → XLSX", () => {
  it("creates typed cells conservatively and keeps IDs as text", () => {
    expect(typedCell("42", true)).toBe(42);
    expect(typedCell("-3.25", true)).toBe(-3.25);
    expect(typedCell("007", true)).toBe("007");
    expect(typedCell("+923001234567", true)).toBe("+923001234567");
    expect(typedCell("1,200", true)).toBe("1,200");
    expect(typedCell("1234567890123456789", true)).toBe("1234567890123456789");
    expect(typedCell("TRUE", true)).toBe(true);
    expect(typedCell("2026-02-30", true)).toBe("2026-02-30");
    expect(typedCell("2026-02-28", true)).toEqual(new Date(Date.UTC(2026, 1, 28)));
    expect(typedCell(" 5", true)).toBe(" 5");
    expect(typedCell("42", false)).toBe("42");
    expect(typedCell("", true)).toBeNull();
  });

  it("writes an XLSX that reopens with the same values, text formulas stay text", async () => {
    const csv = 'Name,Amount,Date,ID,Formula\r\n"Café, Ltd",1200.5,2026-01-15,00123,=1+1\r\nПривет,-7,,42,"multi\nline"\r\n';
    const wb = await readSpreadsheet({ name: "data.csv", bytes: enc(csv) });
    const bytes = await sheetsToXlsx([{ name: "data", rows: wb.sheets[0]!.rows }]);
    const back = XLSX.read(bytes, { type: "array", cellFormula: true, cellDates: true });
    const ws = back.Sheets.data!;
    expect(ws.A1!.v).toBe("Name");
    expect(ws.A2!.v).toBe("Café, Ltd");
    expect(ws.B2).toMatchObject({ t: "n", v: 1200.5 });
    expect(ws.C2!.t).toBe("d");
    expect((ws.C2!.v as Date).toISOString().slice(0, 10)).toBe("2026-01-15");
    expect(ws.D2).toMatchObject({ t: "s", v: "00123" });
    expect(ws.E2).toMatchObject({ t: "s", v: "=1+1" });
    expect(ws.E2!.f).toBeUndefined();
    expect(ws.A3!.v).toBe("Привет");
    expect(ws.E3!.v).toBe("multi\nline");
  });

  it("refuses to cut values longer than an Excel cell holds", async () => {
    await expect(sheetsToXlsx([{ name: "s", rows: [["x".repeat(40_000)]] }])).rejects.toMatchObject({ code: "limit" });
  });

  it("makes sheet names Excel accepts", () => {
    expect(safeSheetTitle("a/b:c*?[d]")).toBe("a b c   d");
    expect(safeSheetTitle("x".repeat(40))).toHaveLength(31);
    expect(safeSheetTitle("''")).toBe("Sheet1");
  });

  it("detects delimiters and decodes Windows-1252", async () => {
    const latin = new Uint8Array([0x4e, 0x61, 0x6d, 0x65, 0x3b, 0x43, 0x69, 0x74, 0x79, 0x0a, 0x5a, 0x6f, 0xeb, 0x3b, 0x4d, 0xfc, 0x6e, 0x63, 0x68, 0x65, 0x6e, 0x0a]);
    const wb = await readSpreadsheet({ name: "l.csv", bytes: latin });
    expect(wb.delimiter).toBe(";");
    expect(wb.sheets[0]!.rows[1]).toEqual(["Zoë", "München"]);
    expect(wb.warnings.join(" ")).toMatch(/Windows-1252/);
  });
});

describe("spreadsheet → PDF", () => {
  const rows = [["Product", "Price", "Notes"], ...Array.from({ length: 120 }, (_, i) => [`Item ${i + 1}`, i * 1.5, i === 3 ? "Zürich — naïve café" : ""])];

  it("prints every row, repeats the header on each page and right-aligns numbers", async () => {
    const res = await sheetsToPdf([{ name: "Prices", rows }], { ...DEFAULT_SHEET_PDF, landscape: false });
    expect(res.pageCount).toBeGreaterThan(1);
    const text = await extractPdfText({ name: "s.pdf", bytes: res.bytes });
    const pages = text.pages.map((p) => buildLines(p.items).map((l) => l.text));
    for (const lines of pages) expect(lines.some((l) => l.startsWith("Product"))).toBe(true);
    const all = pages.flat().join("\n");
    expect(all).toContain("Item 120");
    expect(all).toContain("Zürich — naïve café");
  });

  it("honours orientation, page size and margins", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const land = await sheetsToPdf([{ name: "s", rows: rows.slice(0, 5) }], { ...DEFAULT_SHEET_PDF, pageSize: "letter", landscape: true });
    const size = (await PDFDocument.load(land.bytes)).getPage(0).getSize();
    expect([Math.round(size.width), Math.round(size.height)]).toEqual([792, 612]);
    await expect(sheetsToPdf([{ name: "s", rows: rows.slice(0, 2) }], { ...DEFAULT_SHEET_PDF, margin: 50, pageSize: "a4", landscape: false })).resolves.toBeTruthy();
  });

  it("continues wide sheets across pages at 100% and warns", async () => {
    const wide = [Array.from({ length: 30 }, (_, i) => `Column header ${i + 1}`), Array.from({ length: 30 }, (_, i) => `value ${i + 1}`)];
    const res = await sheetsToPdf([{ name: "Wide", rows: wide }], { ...DEFAULT_SHEET_PDF, scaleMode: "percent", scale: 100 });
    expect(res.pageCount).toBeGreaterThan(1);
    expect(res.warnings.join(" ")).toMatch(/continue on following pages/);
    const text = await extractPdfText({ name: "w.pdf", bytes: res.bytes });
    const all = text.pages.flatMap((p) => buildLines(p.items).map((l) => l.text)).join(" ");
    expect(all).toContain("value 30");
  });

  it("fit-to-width keeps a moderately wide sheet on one page", async () => {
    const wide = [Array.from({ length: 12 }, (_, i) => `Header ${i + 1}`), Array.from({ length: 12 }, (_, i) => `v${i}`)];
    const res = await sheetsToPdf([{ name: "W", rows: wide }], DEFAULT_SHEET_PDF);
    expect(res.pageCount).toBe(1);
  });

  it("rejects empty sheets", async () => {
    await expect(sheetsToPdf([{ name: "e", rows: [] }])).rejects.toMatchObject({ code: "no-content" });
  });
});

describe("ZIP safety (DOCX/XLSX archives)", () => {
  it("flags path traversal and absolute names", () => {
    for (const bad of ["../evil.xml", "word/../../x", "/etc/passwd", "C:\\win.ini", "\\\\server\\x", "a\0b"]) expect(isUnsafeEntryName(bad)).toBe(true);
    expect(isUnsafeEntryName("word/document.xml")).toBe(false);
    const zip = zipSync({ "../evil.txt": strToU8("x"), "word/document.xml": strToU8("<w/>") });
    expect(() => readZipDirectory(zip)).toThrow(/unsafe path/);
  });

  it("stops a ZIP bomb by measuring real output, not headers", () => {
    const bomb = zipSync({ "word/document.xml": new Uint8Array(20 * 1024 * 1024) }, { level: 9 });
    expect(bomb.length).toBeLessThan(100 * 1024);
    expect(() => inspectZip(bomb, { maxEntries: 10, maxTotalBytes: 5 * 1024 * 1024, maxEntryBytes: 5 * 1024 * 1024 })).toThrow(/ZIP bomb/);
  });

  it("detects lying size headers", () => {
    const zip = zipSync({ "a.xml": new Uint8Array(50_000) });
    // Patch the central directory's uncompressed size to 10 bytes.
    const dv = new DataView(zip.buffer);
    for (let i = zip.length - 22; i >= 0; i--) {
      if (dv.getUint32(i, true) === 0x02014b50) {
        dv.setUint32(i + 24, 10, true);
        break;
      }
    }
    expect(() => inspectZip(zip)).toThrow(/different size/);
  });

  it("rejects encrypted entries, too many entries and truncated archives", () => {
    const zip = zipSync({ "a.xml": strToU8("hello") });
    const flagged = zip.slice();
    const dv = new DataView(flagged.buffer);
    for (let i = flagged.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x02014b50) dv.setUint16(i + 8, 1, true);
    expect(() => inspectZip(flagged)).toThrow(/encrypted/);
    const many = zipSync(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`f${i}.xml`, strToU8("x")])));
    expect(() => inspectZip(many, { maxEntries: 10, maxTotalBytes: 1e9, maxEntryBytes: 1e9 })).toThrow(/internal parts/);
    expect(() => readZipDirectory(zip.slice(0, zip.length - 30))).toThrow(ConversionError);
  });

  it("reads entries and detects macros in workbooks", async () => {
    const files = unzipSync(workbook({ S: [["a"]] }));
    files["xl/vbaProject.bin"] = strToU8("macro");
    const bytes = zipSync(files);
    expect(inspectZip(bytes).hasMacros).toBe(true);
    expect(Array.from(readZipEntry(bytes, "xl/vbaProject.bin")!)).toEqual(Array.from(strToU8("macro")));
    const wb = await readSpreadsheet({ name: "m.xlsm.xlsx", bytes });
    expect(wb.warnings[0]).toMatch(/macros.*never run/);
  });
});

describe("file detection and validation", () => {
  it("identifies formats by content, not name", () => {
    expect(sniff(enc("%PDF-1.7"))).toBe("pdf");
    expect(sniff(workbook({ S: [["a"]] }))).toBe("xlsx");
    expect(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniff(enc("a,b\n1,2"))).toBe("text");
    expect(sniff(new Uint8Array([0, 1, 2, 3]))).toBe("binary");
    expect(sniff(new Uint8Array())).toBe("empty");
    expect(extensionMismatch("pdf", "invoice.docx")).toBe(true);
    expect(extensionMismatch("pdf", "invoice.PDF")).toBe(false);
  });

  it("rejects misleading extensions, empty and oversized files", () => {
    expect(() => requirePdf({ name: "fake.pdf", bytes: enc("MZ\x90\x00 not a pdf") })).toThrow(/not a PDF/);
    expect(() => checkSize({ name: "e.pdf", bytes: new Uint8Array() }, 10)).toThrow(/empty/);
    expect(() => checkSize({ name: "big.pdf", bytes: new Uint8Array(11) }, 10)).toThrow(/limit/);
    expect(describeError(new Error("boom"))).toMatch(/conversion failed: boom/);
  });

  it("makes safe output names from hostile input names", () => {
    expect(outputName("../../etc/passwd.docx", "pdf")).toBe("passwd.pdf");
    expect(outputName("C:\\Users\\x\\Report Q1.pdf", "docx")).toBe("Report_Q1.docx");
    expect(outputName('a<b>:"c|?*.xlsx', "csv")).toBe("a_b_c.csv");
    expect(outputName("CON.txt", "docx")).toBe("converted.docx");
    expect(outputName(".hidden", "pdf")).toBe("hidden.pdf");
    expect(outputName("\u202Egnp.exe.pdf", "docx")).not.toMatch(/[\\/]/);
    expect(baseNameOf("a.b.c")).toBe("a.b");
  });

  it("reports file information with honest warnings", async () => {
    const xlsx = await inspectFile({ name: "report.pdf", bytes: workbook({ Q1: [["a"]], "R&D": [["b"]] }) });
    expect(xlsx.format).toBe("xlsx");
    expect(xlsx.extensionMismatch).toBe(true);
    expect(xlsx.details.find((d) => d.label === "Sheets")?.value).toBe("2: Q1, R&D");
    expect(xlsx.convertWith).toContain("xlsx-to-csv");

    const text = await inspectFile({ name: "data.csv", bytes: enc("\uFEFFa;b\r\n1;2\r\n") });
    expect(text.details).toEqual(expect.arrayContaining([{ label: "Encoding", value: "UTF-8 with BOM" }, { label: "Detected delimiter", value: ";" }, { label: "Line endings", value: "Windows (CRLF)" }]));

    const empty = await inspectFile({ name: "x.pdf", bytes: new Uint8Array() });
    expect(empty.error).toMatch(/empty/);

    const broken = await inspectFile({ name: "x.pdf", bytes: enc("%PDF-1.7 nonsense") });
    expect(broken.error).toBeTruthy();
    expect(broken.convertWith).toEqual([]);

    const unsafe = await inspectFile({ name: "../secret.txt", bytes: enc("hi") });
    expect(unsafe.unsafeName).toBe(true);
    expect(unsafe.safeName).toBe("secret.txt");
  });
});

describe("conversion tools in the registry", () => {
  it("are searchable by the words people use and every inspector link points to a real tool", async () => {
    const { searchTools, TOOL_BY_SLUG, toolsInCategory } = await import("@/config/tool-registry");
    const { hasToolImplementation } = await import("@/features/tools/components/tool-renderer");
    expect(searchTools("pdf to word")[0]?.slug).toBe("pdf-to-docx");
    expect(searchTools("excel to csv")[0]?.slug).toBe("xlsx-to-csv");
    expect(searchTools("compress pdf").map((t) => t.slug)).toContain("pdf-optimize");
    const slugs = ["pdf-to-docx", "docx-to-pdf", "docx-to-text", "txt-to-docx", "xlsx-to-csv", "csv-to-xlsx", "spreadsheet-to-pdf", "pdf-table-extractor", "pdf-optimize", "file-inspector"];
    for (const s of slugs) {
      expect(TOOL_BY_SLUG.get(s)?.category, s).toBe("pdf");
      expect(hasToolImplementation(s), s).toBe(true);
    }
    expect(toolsInCategory("pdf").length).toBeGreaterThanOrEqual(19);
    const { inspectFile } = await import("@/features/convert/domain/file-info");
    const report = await inspectFile({ name: "a.pdf", bytes: new Uint8Array(await (await import("pdf-lib")).PDFDocument.create().then((d) => (d.addPage(), d.save()))) });
    for (const s of report.convertWith) expect(TOOL_BY_SLUG.has(s), s).toBe(true);
  });
});

describe("Smart Data Import also stops ZIP bombs (shared guard)", () => {
  it("rejects a workbook that expands far beyond its size", { timeout: 90_000 }, async () => {
    const { readDataFile } = await import("@/features/data/domain/parse");
    const files = unzipSync(workbook({ S: [["a"]] }));
    files["xl/media/huge.bin"] = new Uint8Array(160 * 1024 * 1024); // limit per part: 150 MB
    const bomb = zipSync(files, { level: 9 });
    expect(bomb.length).toBeLessThan(2 * 1024 * 1024);
    const res = await readDataFile({ name: "bomb.xlsx", size: bomb.length, bytes: bomb });
    expect(res.ok).toBe(false);
    expect(!res.ok && res.error).toMatch(/ZIP bomb/);
  });
});
