import { describe, expect, it } from "vitest";
import { safeFilename, withExtension } from "@/lib/export/download";
import { TEMPLATE_IDS } from "@/features/resume/schemas/resume";
import * as ops from "@/features/resume/services/operations";
import { analyzeBullet, analyzeResume, findRepeatedWords } from "@/features/resume/services/quality";
import { extractResumePayload, resumeRepository, serializeResume } from "@/features/resume/services/resume-repository";
import { resumePdfFilename } from "@/features/resume/services/pdf-export";
import { SAMPLE_DEVELOPER_RESUME, SAMPLE_RESUME } from "@/features/resume/services/sample-data";
import { buildTemplateBlocks } from "@/features/resume/templates/blocks";
import { paginateBlocks, paginateColumns } from "@/features/resume/templates/paginate";
import { buildResumeView, visibleSections } from "@/features/resume/templates/view-model";
import { contactItems, displayUrl, formatDateRange, formatResumeDate, normalizeUrl, validateDateRange } from "@/features/resume/utils/format";

describe("resume operations", () => {
  it("creates a valid default resume", () => {
    const r = ops.createResume({ title: "Mine" });
    expect(resumeRepository.validate(r).ok).toBe(true);
    expect(r.sections.map((s) => s.type)).toEqual(["summary", "experience", "education", "skills"]);
  });

  it("adds, updates, duplicates, moves and removes entries", () => {
    let r = ops.createResume();
    const exp = r.sections.find((s) => s.type === "experience")!;
    const a = ops.addEntry(r, exp.id, { title: "A" });
    r = a.doc;
    const b = ops.addEntry(r, exp.id, { title: "B" });
    r = b.doc;
    r = ops.updateEntry(r, exp.id, a.entry.id, { subtitle: "Acme", id: "hijack" } as never);
    let items = r.sections.find((s) => s.id === exp.id)!.items;
    expect(items.map((i) => i.title)).toEqual(["A", "B"]);
    expect(items[0]).toMatchObject({ id: a.entry.id, subtitle: "Acme" });
    r = ops.moveEntry(r, exp.id, b.entry.id, -1);
    r = ops.duplicateEntry(r, exp.id, a.entry.id);
    items = r.sections.find((s) => s.id === exp.id)!.items;
    expect(items.map((i) => i.title)).toEqual(["B", "A", "A"]);
    expect(new Set(items.map((i) => i.id)).size).toBe(3);
    r = ops.removeEntry(r, exp.id, b.entry.id);
    expect(r.sections.find((s) => s.id === exp.id)!.items).toHaveLength(2);
  });

  it("reorders and hides sections; non-repeatable sections are not duplicated", () => {
    let r = ops.createResume();
    const first = r.sections[0]!.id;
    r = ops.moveSection(r, first, 1);
    expect(r.sections[1]!.id).toBe(first);
    expect(ops.moveSection(r, r.sections[0]!.id, -1)).toBe(r);
    r = ops.toggleSectionVisibility(r, first);
    expect(r.sections.find((s) => s.id === first)!.visible).toBe(false);
    const again = ops.addSection(r, "experience");
    expect(again.doc.sections.filter((s) => s.type === "experience")).toHaveLength(1);
    const custom1 = ops.addSection(r, "custom");
    const custom2 = ops.addSection(custom1.doc, "custom");
    expect(custom2.doc.sections.filter((s) => s.type === "custom")).toHaveLength(2);
  });

  it("switching templates never changes content", () => {
    let r = ops.cloneResumeWithNewIds(SAMPLE_RESUME);
    const content = JSON.stringify({ profile: r.profile, sections: r.sections });
    for (const t of TEMPLATE_IDS) {
      r = ops.updateSettings(r, { templateId: t, accentColor: "#123456" });
      expect(JSON.stringify({ profile: r.profile, sections: r.sections })).toBe(content);
      expect(resumeRepository.validate(r).ok).toBe(true);
      // Every template renders every visible section.
      const blocks = buildTemplateBlocks(buildResumeView(r));
      expect(blocks.main.length + blocks.sidebar.length).toBeGreaterThan(5);
    }
  });

  it("clones with fresh ids everywhere", () => {
    const c = ops.cloneResumeWithNewIds(SAMPLE_DEVELOPER_RESUME);
    expect(c.id).not.toBe(SAMPLE_DEVELOPER_RESUME.id);
    expect(c.sections.every((s, i) => s.id !== SAMPLE_DEVELOPER_RESUME.sections[i]!.id)).toBe(true);
  });
});

describe("resume import validation", () => {
  it("accepts the export envelope and bare documents", () => {
    const r = ops.createResume();
    expect(resumeRepository.validate(extractResumePayload(serializeResume(r))).ok).toBe(true);
    expect(resumeRepository.validate(extractResumePayload(r)).ok).toBe(true);
  });

  it("fills defaults for missing optional fields", () => {
    const minimal = { id: "r1", kind: "resume", schemaVersion: 1, createdAt: 1, updatedAt: 1 };
    const out = resumeRepository.validate(minimal);
    expect(out.ok).toBe(true);
    expect(out.value?.settings.templateId).toBe("modern");
    expect(out.value?.profile.fullName).toBe("");
  });

  it.each([
    ["wrong kind", { id: "x", kind: "note", schemaVersion: 1, createdAt: 1, updatedAt: 1 }],
    ["bad date", { id: "x", kind: "resume", schemaVersion: 1, createdAt: 1, updatedAt: 1, sections: [{ id: "s", type: "experience", items: [{ id: "e", startDate: "March 2020" }] }] }],
    ["unknown section", { id: "x", kind: "resume", schemaVersion: 1, createdAt: 1, updatedAt: 1, sections: [{ id: "s", type: "hobbies" }] }],
    ["bad colour", { id: "x", kind: "resume", schemaVersion: 1, createdAt: 1, updatedAt: 1, settings: { accentColor: "red" } }],
    ["not an object", "hello"],
  ])("rejects malformed data: %s", (_label, raw) => {
    expect(resumeRepository.validate(raw).ok).toBe(false);
  });
});

describe("formatting", () => {
  it("formats dates in every style", () => {
    expect(formatResumeDate("2024-03", "MMM YYYY")).toBe("Mar 2024");
    expect(formatResumeDate("2024-03", "MMMM YYYY")).toBe("March 2024");
    expect(formatResumeDate("2024-03", "MM/YYYY")).toBe("03/2024");
    expect(formatResumeDate("2024-03", "YYYY")).toBe("2024");
    expect(formatResumeDate("2024", "MMM YYYY")).toBe("2024");
    expect(formatResumeDate("", "MMM YYYY")).toBe("");
  });
  it("formats ranges with present and validates order", () => {
    expect(formatDateRange({ startDate: "2020-01", endDate: "", current: true }, "MMM YYYY")).toBe("Jan 2020 – Present");
    expect(formatDateRange({ startDate: "2020", endDate: "2020", current: false }, "YYYY")).toBe("2020");
    expect(validateDateRange({ startDate: "2021-05", endDate: "2020-01", current: false })).toMatch(/before/);
    expect(validateDateRange({ startDate: "2021-05", endDate: "2021", current: false })).toBeNull();
  });
  it("normalises and displays URLs", () => {
    expect(normalizeUrl("example.com")).toBe("https://example.com");
    expect(normalizeUrl("mailto:a@b.c")).toBe("mailto:a@b.c");
    expect(displayUrl("https://www.example.com/me/")).toBe("example.com/me");
  });
  it("builds contact links", () => {
    const items = contactItems({ ...SAMPLE_RESUME.profile, phone: "+44 (20) 7946-0321" });
    expect(items.find((i) => i.key === "email")?.href).toBe("mailto:zoe.marchetti@example.com");
    expect(items.find((i) => i.key === "phone")?.href).toBe("tel:+442079460321");
    expect(items.find((i) => i.key === "website")?.href).toBe("https://zoemarchetti.design");
  });
});

describe("filenames", () => {
  it("keeps Unicode but strips illegal characters", () => {
    expect(safeFilename('Zoë Łukasiewicz: CV / 2026?')).toBe("Zoë_Łukasiewicz_CV_2026");
    expect(safeFilename("  ...  ")).toBe("document");
    expect(safeFilename("CON")).toBe("document");
    expect(safeFilename("a".repeat(200)).length).toBeLessThanOrEqual(80);
    expect(withExtension("cv", "pdf")).toBe("cv.pdf");
    expect(withExtension("cv.PDF", "pdf")).toBe("cv.PDF");
  });
  it("derives the PDF name from the person's name", () => {
    expect(resumePdfFilename(SAMPLE_RESUME)).toBe("Zoë_Marchetti-Okafor_Resume");
    expect(resumePdfFilename({ profile: { ...SAMPLE_RESUME.profile, fullName: "" }, title: "Design roles" })).toBe("Design_roles");
  });
});

describe("quality checks", () => {
  it("flags missing essentials on an empty resume", () => {
    const report = analyzeResume(ops.createResume());
    const ids = report.issues.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["name", "email", "summary", "experience"]));
    expect(report.score).toBeLessThan(30);
  });
  it("scores a complete sample highly", () => {
    const report = analyzeResume(SAMPLE_RESUME);
    expect(report.issues.filter((i) => i.severity === "error")).toHaveLength(0);
    expect(report.score).toBeGreaterThanOrEqual(80);
  });
  it("detects invalid emails, date order and weak bullets", () => {
    let r = ops.updateProfile(ops.cloneResumeWithNewIds(SAMPLE_RESUME), { email: "not-an-email" });
    const exp = r.sections.find((s) => s.type === "experience")!;
    r = ops.updateEntry(r, exp.id, exp.items[0]!.id, { current: false, startDate: "2022-01", endDate: "2020-01" });
    const ids = analyzeResume(r).issues.map((i) => i.id);
    expect(ids).toContain("email-invalid");
    expect(ids.some((i) => i.startsWith("range-"))).toBe(true);
    expect(analyzeBullet("Responsible for the team")[0]).toMatch(/action verb/);
    expect(analyzeBullet("Led the migration")).toEqual([]);
  });
  it("finds repeated words, ignoring stop words", () => {
    expect(findRepeatedWords(["design design design design the the the the"], 4)).toEqual([{ word: "design", count: 4 }]);
  });
});

describe("view model", () => {
  it("drops hidden sections and empty entries", () => {
    let r = ops.cloneResumeWithNewIds(SAMPLE_RESUME);
    const lang = r.sections.find((s) => s.type === "languages")!;
    r = ops.toggleSectionVisibility(r, lang.id);
    const exp = r.sections.find((s) => s.type === "experience")!;
    r = ops.addEntry(r, exp.id).doc;
    const visible = visibleSections(r);
    expect(visible.some((s) => s.type === "languages")).toBe(false);
    expect(visible.find((s) => s.type === "experience")!.items).toHaveLength(exp.items.length);
  });
  it("uses page geometry for A4 and Letter", () => {
    const a4 = buildResumeView(SAMPLE_RESUME);
    const letter = buildResumeView({ ...SAMPLE_RESUME, settings: { ...SAMPLE_RESUME.settings, pageSize: "Letter" } });
    expect(a4.page.heightMm).toBe(297);
    expect(letter.page.widthMm).toBeCloseTo(215.9);
    expect(letter.page.contentHeightPx).toBeLessThan(a4.page.contentHeightPx);
  });
});

describe("paginator", () => {
  const b = (key: string, height: number, keepWithNext = false) => ({ key, height, keepWithNext });

  it("keeps everything on one page when it fits", () => {
    expect(paginateBlocks([b("a", 100), b("b", 100)], 500, 500)).toEqual([["a", "b"]]);
  });
  it("moves a heading together with its first entry", () => {
    const pages = paginateBlocks([b("x", 380), b("heading", 40, true), b("entry", 100)], 450, 450);
    expect(pages).toEqual([["x"], ["heading", "entry"]]);
  });
  it("accounts for the header on the first page", () => {
    expect(paginateBlocks([b("a", 300), b("b", 300)], 400, 800)).toEqual([["a"], ["b"]]);
  });
  it("splits units taller than a page instead of losing content", () => {
    const blocks = [b("h", 50, true), b("e1", 300, true), b("e2", 300, true), b("e3", 300)];
    const pages = paginateBlocks(blocks, 500, 500);
    expect(pages.flat()).toEqual(["h", "e1", "e2", "e3"]);
    expect(pages.length).toBeGreaterThan(1);
  });
  it("places a single oversized block on its own page", () => {
    expect(paginateBlocks([b("a", 100), b("huge", 2000), b("c", 10)], 500, 500)).toEqual([["a"], ["huge"], ["c"]]);
  });
  it("paginates columns independently and reports the longest", () => {
    const r = paginateColumns({ main: [b("m1", 400), b("m2", 400), b("m3", 400)], sidebar: [b("s1", 100)] }, 500, 500);
    expect(r.pageCount).toBe(3);
    expect(r.columns.sidebar).toEqual([["s1"]]);
  });
  it("always returns at least one page", () => {
    expect(paginateBlocks([], 500, 500)).toEqual([[]]);
  });
});
