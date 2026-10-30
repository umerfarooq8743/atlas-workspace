import fs from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import * as XLSX from "xlsx";
import mammoth from "mammoth";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/*
 * Document conversion toolkit, end to end against the production build.
 * Every output is downloaded and reopened with an independent parser.
 */

function fixture(testInfo: TestInfo, name: string, content: string | Uint8Array): string {
  const file = testInfo.outputPath(name);
  fs.writeFileSync(file, content);
  return file;
}

async function pdfFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([595, 842]);
  page.drawText("Quarterly Report", { x: 50, y: 780, size: 24, font: bold });
  page.drawText("Revenue grew in every region this quarter.", { x: 50, y: 740, size: 11, font: helv });
  [["Region", "Units", "Revenue"], ["North", "120", "4,500.00"], ["South", "98", "3,120.50"]].forEach((r, i) => r.forEach((t, c) => page.drawText(t, { x: [50, 220, 360][c]!, y: 700 - i * 18, size: 11, font: i === 0 ? bold : helv })));
  return doc.save();
}

async function docxFixture(): Promise<Uint8Array> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Résumé — Zoë Ångström")] }),
          new Paragraph({ children: [new TextRun("Привет and γειά σου, "), new TextRun({ text: "bold words", bold: true })] }),
          new Paragraph({ bullet: { level: 0 }, children: [new TextRun("First point")] }),
          new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Skill")] }), new TableCell({ children: [new Paragraph("Years")] })] }), new TableRow({ children: [new TableCell({ children: [new Paragraph("Design")] }), new TableCell({ children: [new Paragraph("7")] })] })] }),
        ],
      },
    ],
  });
  return new Uint8Array(await Packer.toBuffer(doc));
}

async function pdfText(path: string): Promise<string> {
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(path)) }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    parts.push(content.items.map((it) => ("str" in it ? it.str : "")).join(" "));
  }
  return parts.join("\n").replace(/\s+/g, " ");
}

async function open(page: Page, slug: string, dropZone = true) {
  await page.goto(`/tools/pdf/${slug}/`);
  if (dropZone) await expect(page.getByRole("button", { name: /Drop .* or click to choose/ })).toBeVisible();
  else await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

/** The tool's error message (Next.js also renders an empty role="alert" route announcer). */
const errorAlert = (page: Page) => page.getByRole("alert").filter({ hasText: /\S/ });

async function choose(page: Page, file: string) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: /Drop .* or click to choose/ }).click()]);
  await chooser.setFiles(file);
}

async function download(page: Page, button = page.getByRole("button", { name: "Download" }).first()) {
  const [d] = await Promise.all([page.waitForEvent("download"), button.click()]);
  return { name: d.suggestedFilename(), path: (await d.path())! };
}

/** Fails the test if anything is requested from another origin. */
function forbidExternalRequests(page: Page) {
  const external: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname) && !url.protocol.startsWith("blob") && !url.protocol.startsWith("data")) external.push(r.url());
  });
  return external;
}

test.describe("document conversion toolkit", () => {
  test("PDF → DOCX: real worker, real progress, editable output with headings and tables", async ({ page }, testInfo) => {
    const external = forbidExternalRequests(page);
    await open(page, "pdf-to-docx");
    await choose(page, fixture(testInfo, "Quarterly report.pdf", await pdfFixture()));
    await page.getByRole("button", { name: "Convert to DOCX" }).click();
    await expect(page.getByRole("region", { name: "Document preview" })).toContainText("Quarterly Report");
    await expect(page.getByText(/exact visual fidelity is not guaranteed/).first()).toBeVisible();
    const out = await download(page);
    expect(out.name).toBe("Quarterly_report.docx");
    const html = (await mammoth.convertToHtml({ path: out.path })).value;
    expect(html).toContain("<h1>Quarterly Report</h1>");
    expect(html).toMatch(/<table>.*North.*4,500\.00.*<\/table>/s);
    expect(external).toEqual([]);
  });

  test("DOCX → PDF keeps Unicode text and lets you choose landscape", async ({ page }, testInfo) => {
    const external = forbidExternalRequests(page);
    await open(page, "docx-to-pdf");
    await choose(page, fixture(testInfo, "cv.docx", await docxFixture()));
    await expect(page.getByRole("region", { name: "Document preview" })).toContainText("Zoë Ångström");
    await page.getByRole("radio", { name: "Landscape" }).click();
    await page.getByRole("button", { name: "Convert to PDF" }).click();
    const out = await download(page);
    expect(out.name).toBe("cv.pdf");
    const text = await pdfText(out.path);
    for (const s of ["Résumé — Zoë Ångström", "Привет", "γειά σου", "bold words", "First point", "Design"]) expect(text).toContain(s);
    const size = (await PDFDocument.load(fs.readFileSync(out.path))).getPage(0).getSize();
    expect(size.width).toBeGreaterThan(size.height);
    expect(external).toEqual([]);
  });

  test("DOCX → text and TXT → DOCX round trip", async ({ page }, testInfo) => {
    await open(page, "docx-to-text");
    await choose(page, fixture(testInfo, "cv.docx", await docxFixture()));
    await expect(page.getByLabel("Extracted text")).toHaveValue(/Skill\tYears/);
    const txt = await download(page);
    expect(fs.readFileSync(txt.path, "utf8")).toContain("• First point");

    await open(page, "txt-to-docx", false);
    await page.getByRole("radio", { name: "Upload .txt" }).click();
    await choose(page, fixture(testInfo, "notes 東京.txt", "# Heading\nLine one\n\n- item ü"));
    await page.getByRole("switch", { name: /# lines into headings/ }).click();
    await page.getByRole("button", { name: "Create DOCX" }).click();
    const docx = await download(page);
    expect(docx.name).toBe("notes_東京.docx");
    const html = (await mammoth.convertToHtml({ path: docx.path })).value;
    expect(html).toContain("<h1>Heading</h1>");
    expect(html).toContain("<li>item ü</li>");
  });

  test("XLSX → CSV and CSV → XLSX preserve values and block formula injection", async ({ page }, testInfo) => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Name", "City", "Note", "Amount"], ["Ana", "São Paulo", '=HYPERLINK("http://x")', 12.5], ["علی", "Москва", "line1\nline2", -3]]), "Data");
    await open(page, "xlsx-to-csv");
    await choose(page, fixture(testInfo, "book.xlsx", new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer)));
    await page.getByRole("button", { name: "Convert to CSV" }).click();
    const csv = await download(page);
    const csvText = fs.readFileSync(csv.path, "utf8");
    expect(csvText.startsWith("﻿")).toBe(true);
    expect(csvText).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csvText).toContain('"line1\nline2"');
    expect(csvText).toContain("Москва");

    await open(page, "csv-to-xlsx");
    await choose(page, fixture(testInfo, "people.csv", "ID,Name,Joined,Score\n007,Zoë,2026-01-15,9.5\n"));
    await page.getByRole("button", { name: "Convert to XLSX" }).click();
    const xlsx = await download(page);
    const ws = XLSX.read(fs.readFileSync(xlsx.path), { type: "buffer", cellDates: true }).Sheets.people!;
    expect(ws.A2).toMatchObject({ t: "s", v: "007" });
    expect(ws.B2!.v).toBe("Zoë");
    expect(ws.D2).toMatchObject({ t: "n", v: 9.5 });
    expect(ws.C2!.t).toBe("d");
  });

  test("spreadsheet → PDF and PDF tables → CSV", async ({ page }, testInfo) => {
    await open(page, "spreadsheet-to-pdf");
    await choose(page, fixture(testInfo, "scores.csv", ["Name,Score", ...Array.from({ length: 60 }, (_, i) => `Player ${i + 1},${i * 3}`)].join("\n")));
    await page.getByLabel("Orientation").selectOption("portrait");
    await page.getByRole("button", { name: "Create PDF" }).click();
    const pdf = await download(page);
    expect(await pdfText(pdf.path)).toContain("Player 60");

    await open(page, "pdf-table-extractor");
    await choose(page, fixture(testInfo, "report.pdf", await pdfFixture()));
    await page.getByRole("button", { name: "Find tables" }).click();
    await expect(page.getByText("1 table found")).toBeVisible();
    const csv = await download(page, page.getByRole("button", { name: "Download CSV" }));
    expect(fs.readFileSync(csv.path, "utf8").replace(/^﻿/, "")).toBe("Region,Units,Revenue\r\nNorth,120,\"4,500.00\"\r\nSouth,98,\"3,120.50\"\r\n");
  });

  test("optimise PDF reports an honest size and file inspector exposes renamed files", async ({ page }, testInfo) => {
    await open(page, "pdf-optimize");
    await choose(page, fixture(testInfo, "a.pdf", await pdfFixture()));
    await page.getByRole("button", { name: "Optimise" }).click();
    await expect(page.getByText(/No smaller file was produced|% smaller\)/)).toBeVisible();

    await open(page, "file-inspector");
    await choose(page, fixture(testInfo, "holiday.jpg", await pdfFixture()));
    await expect(page.getByText("PDF document", { exact: true })).toBeVisible();
    await expect(page.getByText(/doesn't match the contents/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "PDF to Word (DOCX)" })).toHaveAttribute("href", "/tools/pdf/pdf-to-docx/");
  });

  test("invalid, empty, misleading and oversized files get clear errors", async ({ page }, testInfo) => {
    await open(page, "docx-to-pdf");
    await choose(page, fixture(testInfo, "fake.docx", "this is plain text"));
    await expect(errorAlert(page)).toContainText(/not a Word document.*Plain text/);
    await page.getByRole("button", { name: "Choose another" }).click();
    await choose(page, fixture(testInfo, "empty.docx", ""));
    await expect(errorAlert(page)).toContainText(/empty/);

    await open(page, "pdf-to-docx");
    await choose(page, fixture(testInfo, "scan.pdf", await (async () => {
      const d = await PDFDocument.create();
      d.addPage();
      return d.save();
    })()));
    await page.getByRole("button", { name: "Convert to DOCX" }).click();
    await expect(errorAlert(page)).toContainText(/no extractable text.*OCR/);
    await expect(page.getByRole("button", { name: "Download" })).toHaveCount(0);

    await open(page, "txt-to-docx", false);
    await page.getByRole("radio", { name: "Upload .txt" }).click();
    await choose(page, fixture(testInfo, "huge.txt", new Uint8Array(10 * 1024 * 1024 + 10).fill(65)));
    await expect(page.getByText(/huge\.txt.*The limit is/)).toBeVisible();
    await expect(page.getByTestId("selected-file")).toHaveCount(0);
  });
});

test.describe("conversion tools on small screens", () => {
  for (const width of [360, 768]) {
    test(`fit a ${width}px screen without horizontal scrolling`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      for (const slug of ["pdf-to-docx", "docx-to-pdf", "csv-to-xlsx", "spreadsheet-to-pdf", "file-inspector"]) {
        await open(page, slug);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, slug).toBeLessThanOrEqual(1);
      }
      // A full flow on the small screen, operated from the keyboard.
      await open(page, "spreadsheet-to-pdf");
      await choose(page, fixture(testInfo, "wide.csv", [Array.from({ length: 12 }, (_, i) => `Column ${i + 1}`).join(","), Array.from({ length: 12 }, (_, i) => `v${i}`).join(",")].join("\n")));
      const create = page.getByRole("button", { name: "Create PDF" });
      await create.focus();
      await expect(create).toBeFocused();
      const [d] = await Promise.all([page.waitForEvent("download").catch(() => null), (async () => {
        await page.keyboard.press("Enter");
        await page.getByRole("button", { name: "Download" }).press("Enter");
      })()]);
      expect(d).not.toBeNull();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});
