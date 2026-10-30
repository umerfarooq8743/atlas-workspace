import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PDFDocument, StandardFonts } from "pdf-lib";
import * as XLSX from "xlsx";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { Wrapper } from "./helpers";
import { setPdfjsLoader, extractPdfText, buildLines } from "@/features/convert/domain/pdf-text";
import { setFontLoader } from "@/features/convert/domain/pdf-layout";
import { modelToDocx } from "@/features/convert/domain/docx-write";
import { readDocx } from "@/features/convert/domain/docx-read";
import { modelToText } from "@/features/convert/domain/model";
import { parseCsvText } from "@/features/data/domain/parse";
import {
  CsvToXlsxTool,
  DocxToPdfTool,
  DocxToTextTool,
  FileInspectorTool,
  PdfOptimizeTool,
  PdfTableExtractorTool,
  PdfToDocxTool,
  SpreadsheetToPdfTool,
  TxtToDocxTool,
  XlsxToCsvTool,
} from "@/features/convert/components/convert-tools";

/* Capture downloads instead of clicking an <a download>. */
const downloads: Array<{ name: string; blob: Blob }> = [];
vi.mock("@/lib/export/download", async (orig) => {
  const actual = await orig<typeof import("@/lib/export/download")>();
  return { ...actual, downloadBlob: (blob: Blob, name: string) => downloads.push({ name, blob }) };
});

const FONT_DIR = path.resolve("node_modules/pdfjs-dist/standard_fonts");
const font = (n: string) => new Uint8Array(fs.readFileSync(path.join(FONT_DIR, `LiberationSans-${n}.ttf`)));
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAVBQEDHGxMBwAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

beforeAll(() => {
  setPdfjsLoader(async () => legacyPdfjs as unknown as typeof import("pdfjs-dist"));
  setFontLoader(async () => ({ regular: font("Regular"), bold: font("Bold"), italic: font("Italic"), boldItalic: font("BoldItalic") }));
});

const created: string[] = [];
const revoked: string[] = [];
beforeEach(() => {
  downloads.length = 0;
  created.length = 0;
  revoked.length = 0;
  let n = 0;
  URL.createObjectURL = vi.fn(() => {
    const u = `blob:test/${++n}`;
    created.push(u);
    return u;
  });
  URL.revokeObjectURL = vi.fn((u: string) => void revoked.push(u));
});
afterEach(() => vi.useRealTimers());

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const fileOf = (data: Uint8Array | string, name: string, type = "") => new File([typeof data === "string" ? data : data.slice().buffer], name, { type });

/** Drops files on the tool's drop zone, like a person dragging them in. */
function drop(file: File) {
  const zone = screen.getByRole("button", { name: /Drop .* or click to choose/ });
  fireEvent.drop(zone, { dataTransfer: { files: [file] } });
}

async function lastDownload(count = 1) {
  await waitFor(() => expect(downloads).toHaveLength(count), { timeout: 15_000 });
  return downloads[downloads.length - 1]!;
}

async function samplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([595, 842]);
  page.drawText("Invoice Summary", { x: 50, y: 780, size: 22, font: bold });
  page.drawText("Thank you for your business.", { x: 50, y: 740, size: 11, font: helv });
  [["Item", "Qty", "Total"], ["Paper", "2", "10.00"], ["Ink", "1", "25.50"]].forEach((r, i) => r.forEach((t, c) => page.drawText(t, { x: [50, 250, 400][c]!, y: 700 - i * 18, size: 11, font: helv })));
  return doc.save();
}

async function sampleDocx() {
  const { bytes } = await modelToDocx({
    warnings: [],
    blocks: [
      { kind: "heading", level: 1, runs: [{ text: "Project Plan" }] },
      { kind: "paragraph", runs: [{ text: "Owner: Zoë Ångström" }] },
      { kind: "list", ordered: false, items: [{ runs: [{ text: "Design" }], level: 0 }, { runs: [{ text: "Build" }], level: 0 }] },
      { kind: "table", rows: [[[{ text: "Phase" }], [{ text: "Weeks" }]], [[{ text: "Alpha" }], [{ text: "3" }]]] },
      { kind: "image", mime: "image/png", data: PNG, width: 2, height: 3, alt: "chart" },
    ],
  });
  return bytes;
}

const pdfText = async (bytes: Uint8Array) => (await extractPdfText({ name: "x.pdf", bytes })).pages.flatMap((p) => buildLines(p.items).map((l) => l.text)).join("\n");

describe("document conversions: upload → validate → convert → download", () => {
  it("TXT → DOCX from pasted text produces a Word file with the same text", async () => {
    const user = userEvent.setup();
    render(<TxtToDocxTool />, { wrapper: Wrapper });
    await user.type(screen.getByLabelText("Text"), "Hello Ünïcødé{Enter}second line{Enter}{Enter}New paragraph");
    expect(screen.getByRole("region", { name: "Document preview" })).toHaveTextContent("New paragraph");
    await user.click(screen.getByRole("button", { name: "Create DOCX" }));
    await user.click(await screen.findByRole("button", { name: "Download" }));
    const out = await lastDownload();
    expect(out.name).toBe("Document.docx");
    const back = await readDocx({ name: out.name, bytes: await bytesOf(out.blob) });
    expect(modelToText(back.model)).toBe("Hello Ünïcødé\nsecond line\n\nNew paragraph");
  });

  it("DOCX → PDF shows a preview and warnings first, then a PDF containing the text", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocxToPdfTool />, { wrapper: Wrapper });
    drop(fileOf(await sampleDocx(), "plan.docx"));
    expect(await screen.findByRole("region", { name: "Document preview" })).toHaveTextContent("Project Plan");
    expect(screen.getByText(/Headers and footers.*not carried over/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Convert to PDF" }));
    await user.click(await screen.findByRole("button", { name: "Download" }));
    const out = await lastDownload();
    expect(out.name).toBe("plan.pdf");
    const text = await pdfText(await bytesOf(out.blob));
    expect(text).toContain("Project Plan");
    expect(text).toContain("Owner: Zoë Ångström");
    expect(text).toMatch(/Alpha\s+3/);
    // Object URLs made for image previews are released when the preview goes away.
    unmount();
    const imageUrls = created;
    expect(imageUrls.length).toBeGreaterThan(0);
    for (const u of imageUrls) expect(revoked).toContain(u);
  });

  it("DOCX → text extracts lists and tables", async () => {
    render(<DocxToTextTool />, { wrapper: Wrapper });
    drop(fileOf(await sampleDocx(), "plan.docx"));
    const area = (await screen.findByLabelText("Extracted text")) as HTMLTextAreaElement;
    expect(area.value).toContain("• Design");
    expect(area.value).toContain("Phase\tWeeks");
    await userEvent.setup().click(screen.getByRole("button", { name: "Download" }));
    const out = await lastDownload();
    expect(out.name).toBe("plan.txt");
    expect((await out.blob.text()).replace(/^﻿/, "")).toContain("Alpha\t3");
  });

  it("PDF → DOCX reports real progress and produces an editable document", async () => {
    const user = userEvent.setup();
    render(<PdfToDocxTool />, { wrapper: Wrapper });
    drop(fileOf(await samplePdf(), "invoice.pdf", "application/pdf"));
    await user.click(await screen.findByRole("button", { name: "Convert to DOCX" }));
    expect((await screen.findAllByText(/exact visual fidelity is not guaranteed/)).length).toBeGreaterThan(0);
    await user.click(await screen.findByRole("button", { name: "Download" }));
    const out = await lastDownload();
    expect(out.name).toBe("invoice.docx");
    const back = await readDocx({ name: out.name, bytes: await bytesOf(out.blob) });
    expect(back.model.blocks[0]).toMatchObject({ kind: "heading" });
    expect(modelToText(back.model)).toContain("Paper\t2\t10.00");
  });
});

describe("spreadsheet conversions", () => {
  it("CSV → XLSX keeps IDs as text and numbers as numbers", async () => {
    const user = userEvent.setup();
    render(<CsvToXlsxTool />, { wrapper: Wrapper });
    drop(fileOf("ID;Name;Amount\n007;Zoë;12.5\n008;=cmd|' /C calc'!A0;-3\n", "people.csv", "text/csv"));
    expect(await screen.findByRole("option", { name: /Detect \(found ;\)/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Convert to XLSX" }));
    await user.click(await screen.findByRole("button", { name: "Download" }));
    const out = await lastDownload();
    const wb = XLSX.read(await bytesOf(out.blob), { type: "array", cellFormula: true });
    const ws = wb.Sheets[wb.SheetNames[0]!]!;
    expect(ws.A2).toMatchObject({ t: "s", v: "007" });
    expect(ws.C2).toMatchObject({ t: "n", v: 12.5 });
    expect(ws.B3).toMatchObject({ t: "s", v: "=cmd|' /C calc'!A0" });
    expect(ws.B3!.f).toBeUndefined();
  });

  it("XLSX → CSV exports every selected sheet with formula protection", async () => {
    const user = userEvent.setup();
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Name", "Note"], ["Ana", "=HYPERLINK(\"x\")"]]), "First");
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["City"], ["Москва"]]), "Second");
    render(<XlsxToCsvTool />, { wrapper: Wrapper });
    drop(fileOf(new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer), "book.xlsx"));
    await user.click(await screen.findByRole("button", { name: "Select all" }));
    await user.click(screen.getByRole("button", { name: "Convert 2 sheets" }));
    const buttons = await screen.findAllByRole("button", { name: "Download" });
    for (const b of buttons) await user.click(b);
    await lastDownload(2);
    expect(downloads.map((d) => d.name)).toEqual(["book-First.csv", "book-Second.csv"]);
    const first = parseCsvText((await downloads[0]!.blob.text()).replace(/^﻿/, ""), ",");
    expect(first.ok && first.rows[1]).toEqual(["Ana", "'=HYPERLINK(\"x\")"]);
    expect(await downloads[1]!.blob.text()).toContain("Москва");
  });

  it("CSV → PDF uses the chosen orientation and keeps every row", async () => {
    const user = userEvent.setup();
    render(<SpreadsheetToPdfTool />, { wrapper: Wrapper });
    const rows = ["Name,Score", ...Array.from({ length: 80 }, (_, i) => `Person ${i + 1},${i}`)].join("\n");
    drop(fileOf(rows, "scores.csv", "text/csv"));
    await user.selectOptions(await screen.findByLabelText("Orientation"), "portrait");
    await user.click(screen.getByRole("button", { name: "Create PDF" }));
    await user.click(await screen.findByRole("button", { name: "Download" }));
    const out = await lastDownload();
    const bytes = await bytesOf(out.blob);
    const page = (await PDFDocument.load(bytes)).getPage(0).getSize();
    expect(page.height).toBeGreaterThan(page.width);
    expect(await pdfText(bytes)).toContain("Person 80");
  });

  it("PDF tables → CSV", async () => {
    const user = userEvent.setup();
    render(<PdfTableExtractorTool />, { wrapper: Wrapper });
    drop(fileOf(await samplePdf(), "invoice.pdf", "application/pdf"));
    await user.click(await screen.findByRole("button", { name: "Find tables" }));
    expect(await screen.findByText(/1 table found/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Download CSV" }));
    const out = await lastDownload();
    expect(out.name).toBe("invoice-tables.csv");
    const parsed = parseCsvText((await out.blob.text()).replace(/^﻿/, ""), ",");
    expect(parsed.ok && parsed.rows).toEqual([
      ["Item", "Qty", "Total"],
      ["Paper", "2", "10.00"],
      ["Ink", "1", "25.50"],
    ]);
  });
});

describe("validation, errors and safety", () => {
  it("rejects a PDF renamed to .docx with a clear message", async () => {
    render(<DocxToPdfTool />, { wrapper: Wrapper });
    drop(fileOf(await samplePdf(), "report.docx"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/not a Word document.*PDF document/);
    expect(screen.queryByRole("button", { name: "Convert to PDF" })).not.toBeInTheDocument();
  });

  it("rejects empty and corrupt files", async () => {
    const { unmount } = render(<CsvToXlsxTool />, { wrapper: Wrapper });
    drop(fileOf("", "empty.csv"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/empty/);
    unmount();
    render(<DocxToTextTool />, { wrapper: Wrapper });
    const docx = await sampleDocx();
    drop(fileOf(docx.slice(0, 400), "broken.docx"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/damaged|not a Word document/);
  });

  it("rejects oversized files before reading them", async () => {
    render(<TxtToDocxTool />, { wrapper: Wrapper });
    await userEvent.setup().click(screen.getByRole("radio", { name: "Upload .txt" }));
    drop(new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.txt", { type: "text/plain" }));
    expect(await screen.findByText(/huge\.txt.*The limit is 10(\.0)? MB/)).toBeInTheDocument();
    expect(screen.queryByTestId("selected-file")).not.toBeInTheDocument();
  });

  it("does not offer a bigger file as 'optimised'", async () => {
    const user = userEvent.setup();
    render(<PdfOptimizeTool />, { wrapper: Wrapper });
    drop(fileOf(await samplePdf(), "small.pdf"));
    const input = await samplePdf();
    await user.click(await screen.findByRole("button", { name: "Optimise" }));
    const result = await screen.findByText(/No smaller file was produced|% smaller\)/);
    if (/No smaller/.test(result.textContent ?? "")) {
      expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
    } else {
      await user.click(screen.getByRole("button", { name: "Download" }));
      const out = await lastDownload();
      expect(out.blob.size).toBeLessThan(input.length);
    }
  });

  it("drops a result that arrives after reset", async () => {
    const { renderHook } = await import("@testing-library/react");
    const { useConversion } = await import("@/features/convert/components/convert-kit");
    const { result } = renderHook(() => useConversion<string>());
    let finish!: (v: string) => void;
    act(() => void result.current.run(() => new Promise<string>((r) => (finish = r))));
    expect(result.current.busy).toBe(true);
    act(() => result.current.reset());
    await act(async () => finish("late"));
    expect(result.current.result).toBeNull();
    expect(result.current.busy).toBe(false);
  });

  it("ignores repeated clicks while converting", async () => {
    const user = userEvent.setup();
    render(<TxtToDocxTool />, { wrapper: Wrapper });
    await user.type(screen.getByLabelText("Text"), "abc");
    const button = screen.getByRole("button", { name: "Create DOCX" });
    await act(async () => {
      button.click();
      button.click();
      button.click();
    });
    expect(await screen.findAllByRole("button", { name: "Download" })).toHaveLength(1);
  });

  it("file inspector reveals misleading extensions and unsafe names", async () => {
    render(<FileInspectorTool />, { wrapper: Wrapper });
    drop(fileOf(await samplePdf(), "..\\photo.jpg"));
    expect(await screen.findByText("PDF document")).toBeInTheDocument();
    expect(screen.getAllByText(/doesn't match the contents/).length).toBeGreaterThan(0);
    expect(screen.getByText(/unsafe on some systems/)).toBeInTheDocument();
    // Tests don't load next.config (trailingSlash), so the slash may be missing here.
    expect(screen.getByRole("link", { name: "PDF to Word (DOCX)" }).getAttribute("href")).toMatch(/^\/tools\/pdf\/pdf-to-docx\/?$/);
  });

  it("hostile DOCX content never reaches the DOM as HTML", async () => {
    const { bytes } = await modelToDocx({ warnings: [], blocks: [{ kind: "paragraph", runs: [{ text: '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>' }] }] });
    render(<DocxToTextTool />, { wrapper: Wrapper });
    drop(fileOf(bytes, "evil.docx"));
    const area = (await screen.findByLabelText("Extracted text")) as HTMLTextAreaElement;
    expect(area.value).toContain("<script>");
    expect(document.querySelector("script")).toBeNull();
    expect(document.querySelector("img[src='x']")).toBeNull();
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });
});
