import fs from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { strToU8, unzipSync, zipSync } from "fflate";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument } from "pdf-lib";
import { countCharacters, countWords, describeReport, docToText, normalizeLinkInput, safeHref, safeImageSrc, sanitizeContent, ContentError, type PMNode } from "@/features/writer/domain/content";
import { exportDocx, exportDocxWithReport, toHalfPoints, toHex } from "@/features/writer/domain/docx-export";
import { detectDocxFeatures, describeFeatures, importDocument, modelToContent } from "@/features/writer/domain/docx-import";
import { exportPdf } from "@/features/writer/domain/pdf-export";
import { createWriterDocument, DEFAULT_LAYOUT, pageLabel, writerRepository, type WriterDocument } from "@/features/writer/schemas/document";
import { setFontLoader } from "@/features/convert/domain/pdf-layout";
import { buildLines, extractPdfText, setPdfjsLoader } from "@/features/convert/domain/pdf-text";
import { buildBackup, parseImport } from "@/features/documents/services/library";
import { createMemoryAdapter, type StorageAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";
import { listQuarantine } from "@/lib/storage/repository";

const FONT_DIR = path.resolve("node_modules/pdfjs-dist/standard_fonts");
const font = (n: string) => new Uint8Array(fs.readFileSync(path.join(FONT_DIR, `LiberationSans-${n}.ttf`)));
beforeAll(() => {
  setPdfjsLoader(async () => legacyPdfjs as unknown as typeof import("pdfjs-dist"));
  setFontLoader(async () => ({ regular: font("Regular"), bold: font("Bold"), italic: font("Italic"), boldItalic: font("BoldItalic") }));
});
let adapter: StorageAdapter;
beforeEach(() => {
  adapter = createMemoryAdapter();
  __setStorageForTesting(adapter);
});

// 2×3 red PNG.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAVBQEDHGxMBwAAAABJRU5ErkJggg==";

const t = (text: string, marks?: PMNode["marks"]): PMNode => (marks ? { type: "text", text, marks } : { type: "text", text });
const p = (...content: PMNode[]): PMNode => ({ type: "paragraph", content });

const RICH: PMNode = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1, textAlign: "center" }, content: [t("Quarterly Report")] },
    { type: "paragraph", attrs: { textAlign: "justify", lineHeight: "1.5", indent: 1 }, content: [t("Revenue grew "), t("18%", [{ type: "bold" }]), t(" in Zürich and Москва. "), t("Visit us", [{ type: "link", attrs: { href: "https://example.com/" } }]), t(" "), t("red", [{ type: "textStyle", attrs: { color: "#dc2626", fontSize: "14pt" } }]), t(" "), t("marked", [{ type: "highlight", attrs: { color: "#fef08a" } }])] },
    { type: "heading", attrs: { level: 2 }, content: [t("Highlights")] },
    { type: "bulletList", content: [{ type: "listItem", content: [p(t("First")), { type: "bulletList", content: [{ type: "listItem", content: [p(t("Nested"))] }] }] }, { type: "listItem", content: [p(t("Second"))] }] },
    { type: "orderedList", attrs: { start: 1 }, content: [{ type: "listItem", content: [p(t("Step one"))] }, { type: "listItem", content: [p(t("Step two"))] }] },
    { type: "blockquote", content: [p(t("A quoted line"))] },
    { type: "table", content: [{ type: "tableRow", content: [{ type: "tableHeader", content: [p(t("Region"))] }, { type: "tableHeader", content: [p(t("Units"))] }] }, { type: "tableRow", content: [{ type: "tableCell", content: [p(t("North"))] }, { type: "tableCell", attrs: { backgroundColor: "#dcfce7" }, content: [p(t("120"))] }] }] },
    { type: "image", attrs: { src: PNG, alt: "red block", width: 40, height: 60 } },
    { type: "pageBreak" },
    p(t("After the break")),
  ],
};

const docOf = (content: PMNode, extra: Partial<WriterDocument> = {}): WriterDocument => ({ ...createWriterDocument("Report", content), ...extra });

describe("links, images and sanitizing", () => {
  it("keeps only web, email and phone links", () => {
    expect(safeHref("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeHref("mailto:ana@example.com")).toBe("mailto:ana@example.com");
    expect(safeHref("tel:+92 300 1234567")).toBe("tel:+92 300 1234567");
    for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>", "file:///etc/passwd", "vbscript:x", "//evil.test", "https://ex\u0000ample.com", ""]) expect(safeHref(bad), bad).toBeNull();
    expect(normalizeLinkInput("example.com/page")).toBe("https://example.com/page");
    expect(normalizeLinkInput("ana@example.com")).toBe("mailto:ana@example.com");
    expect(normalizeLinkInput("javascript:alert(1)")).toBeNull();
  });

  it("keeps only embedded raster images, never remote ones", () => {
    expect(safeImageSrc(PNG)).toBe(PNG);
    expect(safeImageSrc("https://evil.test/track.png")).toBeNull();
    expect(safeImageSrc("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBeNull();
    expect(safeImageSrc(`data:image/png;base64,${"A".repeat(8 * 1024 * 1024)}`)).toBeNull();
  });

  it("removes hostile content and reports what changed, keeping text", () => {
    const hostile = {
      type: "doc",
      content: [
        { type: "paragraph", attrs: { onclick: "alert(1)", textAlign: "center" }, content: [t("click", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]), t(" x", [{ type: "script" }])] },
        { type: "iframe", attrs: { src: "https://evil.test" }, content: [t("inside frame")] },
        { type: "image", attrs: { src: "https://evil.test/pixel.gif" } },
        { type: "paragraph", content: [t("big", [{ type: "textStyle", attrs: { color: "expression(alert(1))", fontSize: "12pt" } }])] },
      ],
    };
    const { doc, report } = sanitizeContent(hostile);
    expect(JSON.stringify(doc)).not.toMatch(/javascript|onclick|evil|expression|script/);
    expect(doc.content![0]).toEqual({ type: "paragraph", attrs: { textAlign: "center" }, content: [t("click"), t(" x")] });
    expect(doc.content![1]).toEqual({ type: "paragraph", content: [t("inside frame")] });
    expect(doc.content![2]).toEqual({ type: "paragraph", content: [t("big", [{ type: "textStyle", attrs: { fontSize: "12pt" } }])] });
    expect(report).toMatchObject({ converted: { iframe: 1 }, removedLinks: 1, removedImages: 1, removedMarks: 1 });
    expect(describeReport(report).join(" ")).toMatch(/iframe.*text was kept.*link.*removed.*image.*never loaded/s);
  });

  it("rejects non-documents, excessive nesting and oversized content", () => {
    expect(() => sanitizeContent({ type: "paragraph" })).toThrow(ContentError);
    let deep: PMNode = t("x");
    for (let i = 0; i < 60; i++) deep = { type: "blockquote", content: [deep] };
    expect(() => sanitizeContent({ type: "doc", content: [deep] })).toThrow(/nested too deeply/);
    const huge = { type: "doc", content: Array.from({ length: 4000 }, () => p(t("y".repeat(8000)))) };
    expect(() => sanitizeContent(huge)).toThrow(/limit is 30 MB/);
  });
});

describe("text and counts", () => {
  it("extracts text with list markers and tab-separated tables", () => {
    const text = docToText(RICH);
    expect(text).toContain("Quarterly Report");
    expect(text).toContain("• First");
    expect(text).toContain("  • Nested");
    expect(text).toContain("2. Step two");
    expect(text).toContain("> A quoted line");
    expect(text).toContain("North\t120");
    expect(text).toContain("[Image: red block]");
  });
  it("counts words and characters like a word processor", () => {
    expect(countWords("Hello, world! It's 2026 — don't panic.")).toBe(6);
    expect(countWords("漢字かな")).toBe(4);
    expect(countWords("e-mail state-of-the-art")).toBe(2);
    expect(countWords("   ")).toBe(0);
    expect(countCharacters("Zoë 😀\nok")).toEqual({ withSpaces: 7, withoutSpaces: 6 });
  });
  it("formats page labels", () => {
    expect(pageLabel("Page {page} of {pages}", 2, 9)).toBe("Page 2 of 9");
    expect(toHex("#abc")).toBe("AABBCC");
    expect(toHex("rgb(220, 38, 38)")).toBe("DC2626");
    expect(toHalfPoints("14pt")).toBe(28);
    expect(toHalfPoints("16px")).toBe(24);
  });
});

describe("DOCX round trip", () => {
  it("exports a real Word file that reimports with headings, lists, tables, links and images", async () => {
    const bytes = await exportDocx(docOf(RICH));
    expect(new TextDecoder("latin1").decode(bytes.subarray(0, 2))).toBe("PK");
    const files = unzipSync(bytes);
    const xml = new TextDecoder().decode(files["word/document.xml"]!);
    expect(xml).toContain('w:val="Heading1"');
    expect(xml).toContain('<w:jc w:val="center"/>');
    expect(xml).toContain('<w:jc w:val="both"/>');
    expect(xml).toContain('w:color w:val="DC2626"');
    expect(xml).toContain('w:sz w:val="28"');
    expect(xml).toContain('w:fill="FEF08A"');
    expect(xml).toMatch(/<w:br w:type="page"\/>/);
    expect(xml).toContain('w:line="360"');
    const back = await importDocument({ name: "report.docx", bytes });
    const kinds = back.content.content!.map((n) => n.type);
    expect(kinds).toEqual(expect.arrayContaining(["heading", "paragraph", "bulletList", "orderedList", "table", "image", "pageBreak"]));
    const text = docToText(back.content);
    expect(text).toContain("Revenue grew 18% in Zürich and Москва.");
    expect(text).toContain("  • Nested");
    expect(text).toContain("North\t120");
    const link = JSON.stringify(back.content).match(/"href":"([^"]+)"/)?.[1];
    expect(link).toBe("https://example.com/");
    const img = back.content.content!.find((n) => n.type === "image")!;
    expect(img.attrs?.src).toMatch(/^data:image\/png;base64,/);
    expect(back.warnings.join(" ")).toMatch(/Fonts, exact spacing/);
  });

  it("writes page setup, headers, footers and page-number fields", async () => {
    const doc = docOf(RICH, { page: { size: "letter", orientation: "landscape", margins: { top: 10, right: 12, bottom: 14, left: 16 } }, layout: { ...DEFAULT_LAYOUT, header: { text: "Atlas Inc.", align: "left" }, footer: { text: "", align: "center" }, pageNumbers: { enabled: true, position: "footer", align: "right", format: "Page {page} of {pages}" }, differentFirstPage: true } });
    const files = unzipSync(await exportDocx(doc));
    const xml = new TextDecoder().decode(files["word/document.xml"]!);
    expect(xml).toMatch(/<w:pgSz [^>]*w:orient="landscape"/);
    expect(xml).toMatch(/w:top="567"/);
    expect(xml).toContain("<w:titlePg");
    const footers = Object.keys(files).filter((k) => /^word\/footer\d+\.xml$/.test(k)).map((k) => new TextDecoder().decode(files[k]!));
    expect(footers.join("")).toMatch(/PAGE/);
    expect(footers.join("")).toMatch(/NUMPAGES/);
    const headers = Object.keys(files).filter((k) => /^word\/header\d+\.xml$/.test(k)).map((k) => new TextDecoder().decode(files[k]!));
    expect(headers.join("")).toContain("Atlas Inc.");
  });

  it("reports content it can't write", async () => {
    const webp = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
    const res = await exportDocxWithReport(docOf({ type: "doc", content: [{ type: "image", attrs: { src: webp } }, p(t("bad\u0001char"))] }));
    expect(res.warnings.join(" ")).toMatch(/1 WebP image was left out/);
    expect(res.warnings.join(" ")).toMatch(/1 invisible control character/);
  });

  it("imports plain text and Markdown-lite", async () => {
    const res = await importDocument({ name: "notes.md", bytes: new TextEncoder().encode("# Title\n- one\n- two\n\nPlain ünïcode") });
    expect(res.content.content!.map((n) => n.type)).toEqual(["heading", "bulletList", "paragraph"]);
    expect(res.format).toBe("txt");
  });

  it("builds nested lists from flat levels", () => {
    const c = modelToContent({ warnings: [], blocks: [{ kind: "list", ordered: false, items: [{ runs: [{ text: "a" }], level: 0 }, { runs: [{ text: "b" }], level: 1 }, { runs: [{ text: "c" }], level: 2 }, { runs: [{ text: "d" }], level: 0 }] }] });
    expect(docToText(c)).toBe("• a\n  • b\n    • c\n• d");
  });
});

describe("import report for unsupported Word features", () => {
  async function withParts(parts: Record<string, string>, docXmlPatch?: (xml: string) => string) {
    const files = unzipSync(await exportDocx(docOf({ type: "doc", content: [p(t("Body text"))] })));
    for (const [k, v] of Object.entries(parts)) files[k] = strToU8(v);
    if (docXmlPatch) files["word/document.xml"] = strToU8(docXmlPatch(new TextDecoder().decode(files["word/document.xml"]!)));
    return zipSync(files);
  }
  it("detects tracked changes, comments, fields, text boxes, columns, embedded objects and macros", async () => {
    const bytes = await withParts({ "word/comments.xml": "<w:comments/>", "word/embeddings/oleObject1.bin": "x", "word/vbaProject.bin": "macro", "word/charts/chart1.xml": "<c/>" }, (xml) => xml.replace("<w:body>", '<w:body><w:p><w:ins w:id="1"><w:r><w:t>new</w:t></w:r></w:ins><w:r><w:fldChar w:fldCharType="begin"/></w:r></w:p><w:p><w:r><w:txbxContent/></w:r></w:p>').replace("<w:sectPr", '<w:sectPr><w:cols w:num="2"/></w:sectPr><w:sectPr'));
    const f = detectDocxFeatures(bytes);
    expect(f).toMatchObject({ trackedChanges: true, comments: true, fields: true, textBoxes: true, columns: true, embeddedObjects: true, macros: true, charts: true });
    const text = describeFeatures(f).join(" ");
    expect(text).toMatch(/Tracked changes.*accepted/);
    expect(text).toMatch(/Macros.*never run/);
    const res = await importDocument({ name: "complex.docx", bytes });
    expect(res.warnings.join(" ")).toMatch(/Comments are not imported/);
    expect(res.warnings.filter((w) => /macros/i.test(w))).toHaveLength(1);
    expect(docToText(res.content)).toContain("Body text");
  });

  it("rejects malformed, disguised and ZIP-bomb files", { timeout: 90_000 }, async () => {
    await expect(importDocument({ name: "x.docx", bytes: strToU8("not a zip") })).rejects.toThrow(/not a Word document/);
    await expect(importDocument({ name: "x.docx", bytes: new Uint8Array() })).rejects.toThrow(/empty/);
    const files = unzipSync(await exportDocx(docOf(RICH)));
    files["word/media/huge.bin"] = new Uint8Array(160 * 1024 * 1024);
    await expect(importDocument({ name: "bomb.docx", bytes: zipSync(files, { level: 9 }) })).rejects.toThrow(/ZIP bomb/);
  });
});

describe("PDF export", () => {
  it("creates a PDF whose text, pages, headers and page numbers can be read back", async () => {
    const doc = docOf(RICH, { layout: { ...DEFAULT_LAYOUT, header: { text: "Confidential", align: "center" }, pageNumbers: { enabled: true, position: "footer", align: "center", format: "Page {page} of {pages}" } } });
    const res = await exportPdf(doc);
    expect(res.pageCount).toBe(2);
    const text = await extractPdfText({ name: "x.pdf", bytes: res.bytes });
    const pages = text.pages.map((pg) => buildLines(pg.items).map((l) => l.text).join("\n"));
    expect(pages[0]).toContain("Quarterly Report");
    expect(pages[0]).toContain("Москва");
    expect(pages[0]).toContain("North 120");
    expect(pages[0]).toContain("Confidential");
    expect(pages[0]).toContain("Page 1 of 2");
    expect(pages[1]).toContain("After the break");
    expect(pages[1]).toContain("Page 2 of 2");
    const pdf = await PDFDocument.load(res.bytes);
    expect(pdf.getPage(0).node.Annots()?.size()).toBeGreaterThan(0);
  });
  it("honours page size, orientation and the first-page option", async () => {
    const res = await exportPdf(docOf({ type: "doc", content: [p(t("one")), { type: "pageBreak" }, p(t("two"))] }, { page: { size: "letter", orientation: "landscape", margins: { top: 20, right: 20, bottom: 20, left: 20 } }, layout: { ...DEFAULT_LAYOUT, footer: { text: "Footer {page}", align: "left" }, differentFirstPage: true } }));
    const size = (await PDFDocument.load(res.bytes)).getPage(0).getSize();
    expect([Math.round(size.width), Math.round(size.height)]).toEqual([792, 612]);
    const text = await extractPdfText({ name: "x.pdf", bytes: res.bytes });
    expect(text.pages[0]!.items.map((i) => i.str).join(" ")).not.toContain("Footer");
    expect(text.pages[1]!.items.map((i) => i.str).join(" ")).toContain("Footer 2");
  });
  it("refuses margins that leave no room (a guard beyond the 60 mm schema limit)", async () => {
    await expect(exportPdf(docOf(RICH, { page: { size: "a4", orientation: "landscape", margins: { top: 100, right: 20, bottom: 100, left: 20 } } }))).rejects.toThrow(/margins are too large/);
  });
});

describe("storage", () => {
  it("saves and reloads documents, sanitizing content on the way in", async () => {
    const saved = await writerRepository.create(docOf({ type: "doc", content: [p(t("hi", [{ type: "link", attrs: { href: "javascript:x" } }]))] }));
    const back = await writerRepository.getOrThrow(saved.id);
    expect(back.content).toEqual({ type: "doc", content: [p(t("hi"))] });
    expect(back.page.size).toBe("a4");
  });
  it("moves corrupt records to recovery", async () => {
    await adapter.put("documents", { id: "d1", kind: "document", schemaVersion: 1, title: "x", createdAt: 1, updatedAt: 1, content: { type: "paragraph" } });
    expect(await writerRepository.list()).toEqual([]);
    expect((await listQuarantine(async () => adapter))[0]!.reason).toMatch(/not a document/);
  });
  it("is included in backups; older backups still import", async () => {
    await writerRepository.create(docOf(RICH));
    const backup = await buildBackup();
    expect(backup.documents.documents).toHaveLength(1);
    const parsed = parseImport(JSON.stringify(backup), "b.json");
    expect(parsed.documents).toHaveLength(1);
    expect(parseImport(JSON.stringify({ format: "atlas-workspace-backup", version: 1, documents: { resumes: [], notes: [], banners: [], snippets: [], datasets: [], workbooks: [] }, assets: [] }), "old.json").invalid).toEqual([]);
  });
});
