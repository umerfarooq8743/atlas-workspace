import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { BANNER_PRESETS } from "@/config/banner-presets";
import { areaToolCount, PRODUCT_AREAS } from "@/config/product-areas";
import { CURRENT_RELEASE, isNewTool, relatedTools, TOOL_BY_SLUG, TOOL_CATEGORIES, TOOLS, searchTools, toolsInCategory } from "@/config/tool-registry";
import { bannerSchema, createBanner } from "@/features/banners/schemas/banner";
import { BANNER_CATEGORIES, BANNER_TEMPLATES, BLANK_TEMPLATE, contentFor, DEFAULT_CONTENT, templateById } from "@/features/banners/templates";
import { resumeDocumentSchema, TEMPLATE_IDS } from "@/features/resume/schemas/resume";
import { createResume } from "@/features/resume/services/operations";
import { SAMPLE_RESUME } from "@/features/resume/services/sample-data";
import { buildTemplateBlocks } from "@/features/resume/templates/blocks";
import { TEMPLATE_CATEGORIES, TEMPLATE_LIST, TEMPLATES, templateMatches } from "@/features/resume/templates/registry";
import { buildResumeView } from "@/features/resume/templates/view-model";
import {
  addPageNumbers,
  addWatermark,
  describePageSize,
  extractPages,
  formatPageLabel,
  imagesToPdf,
  loadPdf,
  mergePdfs,
  parsePageRanges,
  readPdfInfo,
  rotatePages,
  splitEvery,
  textToPdf,
  toWinAnsi,
  wrapLines,
  writePdfMetadata,
} from "@/features/tools/transformations/pdf";

async function makePdf(pages: number, size: [number, number] = [595.28, 841.89]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage(size);
  return doc.save();
}

// 1×1 transparent PNG.
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("PDF page ranges", () => {
  it("parses lists, open ranges and reversed ranges", () => {
    expect(parsePageRanges("1-3, 5", 10).pages).toEqual([0, 1, 2, 4]);
    expect(parsePageRanges("8-", 10).pages).toEqual([7, 8, 9]);
    expect(parsePageRanges("-2", 10).pages).toEqual([0, 1]);
    expect(parsePageRanges("3-1", 10).pages).toEqual([2, 1, 0]);
    expect(parsePageRanges("", 10).pages).toEqual([]);
  });
  it("rejects invalid input", () => {
    expect(parsePageRanges("0", 5).error).toMatch(/between 1 and 5/);
    expect(parsePageRanges("6", 5).error).toMatch(/between 1 and 5/);
    expect(parsePageRanges("a-b", 5).error).toMatch(/not a page/);
  });
  it("formats labels and page sizes", () => {
    expect(formatPageLabel("Page {n} of {total}", 2, 9)).toBe("Page 2 of 9");
    expect(describePageSize(595.28, 841.89)).toBe("A4 · 210 × 297 mm");
    expect(describePageSize(792, 612)).toBe("US Letter · 279 × 216 mm");
    expect(describePageSize(100, 100)).toBe("35 × 35 mm");
  });
});

describe("PDF operations", () => {
  it("merges, extracts and splits", async () => {
    const merged = await mergePdfs([await makePdf(2), await makePdf(3)]);
    expect((await readPdfInfo(merged)).pageCount).toBe(5);
    const extracted = await extractPages(merged, [4, 0]);
    expect((await readPdfInfo(extracted)).pageCount).toBe(2);
    const parts = await splitEvery(merged, 2);
    expect(await Promise.all(parts.map(async (p) => (await readPdfInfo(p)).pageCount))).toEqual([2, 2, 1]);
    await expect(mergePdfs([await makePdf(1)])).rejects.toThrow(/at least two/);
    await expect(extractPages(merged, [])).rejects.toThrow(/at least one/);
    await expect(splitEvery(merged, 0)).rejects.toThrow();
  });
  it("rotates selected pages cumulatively", async () => {
    const pdf = await makePdf(3);
    const once = await rotatePages(pdf, 90, [1]);
    expect((await readPdfInfo(once)).pages.map((p) => p.rotation)).toEqual([0, 90, 0]);
    const all = await rotatePages(once, 270);
    expect((await readPdfInfo(all)).pages.map((p) => p.rotation)).toEqual([270, 0, 270]);
  });
  it("adds page numbers and watermarks without changing page count", async () => {
    const pdf = await makePdf(3);
    const numbered = await addPageNumbers(pdf, { position: "bottom-right", format: "{n}/{total}", startAt: 1, fontSize: 10, skipFirst: true, margin: 20 });
    expect((await readPdfInfo(numbered)).pageCount).toBe(3);
    expect(numbered.byteLength).toBeGreaterThan(pdf.byteLength);
    const marked = await addWatermark(pdf, { text: "DRAFT ✓", fontSize: 40, opacity: 0.2, angle: 45, color: "#ff0000" });
    expect((await readPdfInfo(marked)).pageCount).toBe(3);
    await expect(addWatermark(pdf, { text: "  ", fontSize: 40, opacity: 0.2, angle: 45, color: "#ff0000" })).rejects.toThrow(/watermark text/);
  });
  it("builds PDFs from images and text", async () => {
    const fromImages = await imagesToPdf([{ bytes: PNG, type: "image/png" }, { bytes: PNG, type: "image/png" }], "a4");
    expect((await readPdfInfo(fromImages)).pageCount).toBe(2);
    const fit = await imagesToPdf([{ bytes: PNG, type: "image/png" }], "fit", 10);
    expect((await readPdfInfo(fit)).pages[0]).toMatchObject({ width: 21, height: 21 });
    await expect(imagesToPdf([], "a4")).rejects.toThrow();
    const long = Array.from({ length: 200 }, (_, i) => `Line ${i} with some words`).join("\n");
    const text = await textToPdf(long, { fontSize: 11, mono: false, size: "a4", title: "Notes" });
    const info = await readPdfInfo(text);
    expect(info.pageCount).toBeGreaterThan(1);
    expect(info.title).toBe("Notes");
  });
  it("edits metadata", async () => {
    const out = await writePdfMetadata(await makePdf(1), { title: "T", author: "A", subject: "S", keywords: "a, b" });
    const info = await readPdfInfo(out);
    expect(info).toMatchObject({ title: "T", author: "A", subject: "S" });
    expect(info.keywords).toContain("a");
  });
  it("rejects non-PDF input", async () => {
    await expect(loadPdf(new TextEncoder().encode("hello"))).rejects.toThrow(/not a PDF/);
  });
  it("wraps lines and sanitises text for standard fonts", () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapLines("aaa bbb ccc", 75, measure)).toEqual(["aaa bbb", "ccc"]);
    expect(wrapLines("abcdefghij", 50, measure)).toEqual(["abcde", "fghij"]);
    expect(wrapLines("a\n\nb", 100, measure)).toEqual(["a", "", "b"]);
    expect(toWinAnsi("héllo 你好")).toBe("héllo ??");
  });
});

describe("tool registry (2026.10)", () => {
  it("has more than 100 tools across seven categories", () => {
    expect(TOOLS.length).toBeGreaterThanOrEqual(100);
    expect(TOOL_CATEGORIES.map((c) => c.id)).toEqual(["text", "json", "web", "developer", "pdf", "image", "productivity"]);
    for (const c of TOOL_CATEGORIES) expect(toolsInCategory(c.id).length).toBeGreaterThanOrEqual(5);
  });
  it("marks only current-release tools as new", () => {
    const fresh = TOOLS.filter(isNewTool);
    expect(fresh.length).toBeGreaterThanOrEqual(40);
    fresh.forEach((t) => expect(t.added).toBe(CURRENT_RELEASE));
    expect(isNewTool(TOOL_BY_SLUG.get("json-formatter")!)).toBe(false);
  });
  it("finds new tools by search and suggests related tools", () => {
    expect(searchTools("merge pdf")[0]?.slug).toBe("pdf-merge");
    expect(searchTools("typescript").map((t) => t.slug)).toContain("json-to-typescript");
    const related = relatedTools("pdf-merge");
    expect(related).toHaveLength(4);
    expect(related.map((t) => t.slug)).not.toContain("pdf-merge");
    related.forEach((t) => expect([t.category, ...(t.alsoIn ?? [])]).toContain("pdf"));
    expect(relatedTools("missing")).toEqual([]);
  });
  it("product areas link to real routes and count real tools", () => {
    for (const a of PRODUCT_AREAS) {
      expect(a.href.startsWith("/")).toBe(true);
      a.highlights.forEach((h) => {
        const m = /^\/tools\/([^/]+)\/([^/]+)\/$/.exec(h.href);
        if (m) expect(TOOL_BY_SLUG.get(m[2]!)?.category, h.href).toBe(m[1]);
      });
    }
    expect(areaToolCount(PRODUCT_AREAS.find((a) => a.id === "files")!)).toBe(toolsInCategory("pdf").length);
  });
});

describe("resume template registry", () => {
  it("defines at least 40 templates matching the schema ids", () => {
    expect(TEMPLATE_LIST.length).toBeGreaterThanOrEqual(40);
    expect(new Set(TEMPLATE_LIST.map((t) => t.id))).toEqual(new Set(TEMPLATE_IDS));
    for (const t of TEMPLATE_LIST) {
      expect(TEMPLATES[t.id]).toBe(t);
      expect(t.categories.length).toBeGreaterThan(0);
      t.categories.forEach((c) => expect(TEMPLATE_CATEGORIES.map((x) => x.id)).toContain(c));
      expect(t.defaultAccent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(t.baseScale).toBeGreaterThan(0.8);
      expect(t.baseScale).toBeLessThan(1.1);
      if (t.layout.kind === "two-column") expect(t.layout.sidebarSections?.length).toBeGreaterThan(0);
    }
  });
  it("gives every template a distinct visual signature", () => {
    const signature = (t: (typeof TEMPLATE_LIST)[number]) => JSON.stringify([t.id.length < 0, t.layout, t.features, t.look ?? t.id, t.fonts, t.defaultAccent]);
    expect(new Set(TEMPLATE_LIST.map(signature)).size).toBe(TEMPLATE_LIST.length);
    const looks = TEMPLATE_LIST.filter((t) => t.look).map((t) => JSON.stringify([t.layout.kind, t.layout.sidebar, t.look, t.fonts]));
    expect(new Set(looks).size).toBe(looks.length);
  });
  it("has ATS-friendly single-column options and photo templates", () => {
    const ats = TEMPLATE_LIST.filter((t) => t.atsFriendly);
    expect(ats.length).toBeGreaterThanOrEqual(15);
    ats.forEach((t) => expect(t.layout.kind, `${t.id} is marked ATS-friendly`).toBe("single"));
    expect(TEMPLATE_LIST.filter((t) => t.look?.photo && t.look.photo !== "none").every((t) => t.categories.includes("photo"))).toBe(true);
  });
  it("filters by category and search query", () => {
    expect(TEMPLATE_LIST.filter((t) => templateMatches(t, "", "academic")).map((t) => t.id)).toEqual(expect.arrayContaining(["ivy", "scholar", "researcher"]));
    expect(TEMPLATE_LIST.filter((t) => templateMatches(t, "data scientist", "all")).map((t) => t.id)).toContain("quant");
    expect(TEMPLATE_LIST.filter((t) => templateMatches(t, "zzzz", "all"))).toEqual([]);
  });
  it("renders the same content in every template", () => {
    for (const id of TEMPLATE_IDS) {
      const doc = { ...SAMPLE_RESUME, settings: { ...SAMPLE_RESUME.settings, templateId: id } };
      const view = buildResumeView(doc);
      const blocks = buildTemplateBlocks(view);
      const keys = [...blocks.main, ...blocks.sidebar].map((b) => b.key);
      expect(new Set(keys).size, `${id} has duplicate block keys`).toBe(keys.length);
      // Every visible entry appears exactly once, whichever column it lands in.
      for (const s of view.sections) for (const e of s.items) expect(keys.some((k) => k === e.id || k.startsWith(`${e.id}-`)), `${id} lost ${e.id}`).toBe(true);
    }
  });
});

describe("resume photo field", () => {
  it("accepts small data URLs and discards anything else", () => {
    const base = createResume();
    const ok = resumeDocumentSchema.parse({ ...base, profile: { ...base.profile, photo: "data:image/jpeg;base64,AAAA" } });
    expect(ok.profile.photo).toBe("data:image/jpeg;base64,AAAA");
    const bad = resumeDocumentSchema.parse({ ...base, profile: { ...base.profile, photo: "https://tracker.example/pixel.png" } });
    expect(bad.profile.photo).toBe("");
    const legacy = { ...base, profile: { fullName: "Old" } };
    expect(resumeDocumentSchema.parse(legacy).profile).toMatchObject({ fullName: "Old", photo: "" });
  });
  it("keeps documents that use an original template id valid", () => {
    const old = { ...createResume(), settings: { ...createResume().settings, templateId: "compact" } };
    expect(resumeDocumentSchema.parse(old).settings.templateId).toBe("compact");
  });
});

describe("banner templates (2026.10)", () => {
  it("provides at least 25 templates with unique ids and valid categories", () => {
    expect(BANNER_TEMPLATES.length).toBeGreaterThanOrEqual(25);
    expect(new Set(BANNER_TEMPLATES.map((t) => t.id)).size).toBe(BANNER_TEMPLATES.length);
    const cats = new Set(BANNER_CATEGORIES.map((c) => c.id));
    BANNER_TEMPLATES.forEach((t) => expect(cats.has(t.category as never), t.id).toBe(true));
    BANNER_TEMPLATES.filter((t) => t.presetId).forEach((t) => expect(BANNER_PRESETS.some((p) => p.id === t.presetId), t.id).toBe(true));
    expect(templateById("nope")).toBe(BLANK_TEMPLATE);
    expect(contentFor(templateById("professional"))).toBe(DEFAULT_CONTENT);
  });
  it("build valid, editable designs at every preset size", () => {
    for (const t of BANNER_TEMPLATES) {
      for (const preset of BANNER_PRESETS) {
        const size = { width: preset.width, height: preset.height };
        const built = t.build(size, contentFor(t), preset);
        expect(built.elements.length, `${t.id} @ ${preset.id}`).toBeGreaterThan(1);
        expect(built.elements.some((e) => e.type === "text"), `${t.id} has text`).toBe(true);
        const design = createBanner({ ...size, ...built });
        const parsed = bannerSchema.safeParse(design);
        expect(parsed.success, `${t.id} @ ${preset.id}: ${parsed.success ? "" : parsed.error.issues[0]?.message}`).toBe(true);
        for (const e of built.elements) {
          expect(Number.isFinite(e.x) && Number.isFinite(e.y) && e.width >= 1 && e.height >= 1, `${t.id}/${e.name}`).toBe(true);
          if (e.type === "text") {
            expect(e.fontSize).toBeGreaterThanOrEqual(4);
            expect(e.x + e.width, `${t.id}/${e.name} @ ${preset.id} overflows`).toBeLessThanOrEqual(size.width + 1);
          }
        }
      }
    }
  });
  it("work with custom sizes and empty resume content", () => {
    const empty = { name: "", title: "", skills: [], url: "", contacts: [] };
    for (const t of BANNER_TEMPLATES) {
      for (const size of [{ width: 300, height: 300 }, { width: 3000, height: 400 }, { width: 400, height: 2000 }]) {
        const built = t.build(size, empty);
        expect(bannerSchema.safeParse(createBanner({ ...size, ...built })).success, `${t.id} ${size.width}x${size.height}`).toBe(true);
      }
    }
  });
});
