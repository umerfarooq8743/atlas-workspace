import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";
import { bannerRepository, createBanner } from "@/features/banners/schemas/banner";
import { getImageAsset, listImageAssets, saveImageAsset } from "@/features/banners/services/assets";
import { createImage } from "@/features/banners/canvas/elements";
import { applyImport, buildBackup, clearAllData, deleteBannerWithAssets, importCounts, parseImport } from "@/features/documents/services/library";
import { createSnippet, snippetRepository } from "@/features/documents/services/snippets";
import { createNote, noteDisplayTitle, noteExcerpt, noteRepository, noteToMarkdown, textStats } from "@/features/notes/schemas/note";
import { createResume, cloneResumeWithNewIds } from "@/features/resume/services/operations";
import { resumeRepository, serializeResume } from "@/features/resume/services/resume-repository";
import { SAMPLE_RESUME } from "@/features/resume/services/sample-data";

// jsdom can't decode images; stub dimension reading via a tiny valid PNG and createImageBitmap.
const PNG_1x1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="), (c) => c.charCodeAt(0));
(globalThis as unknown as { createImageBitmap: unknown }).createImageBitmap = async () => ({ width: 1, height: 1, close() {} });

beforeEach(() => {
  __setStorageForTesting(createMemoryAdapter());
});
afterAll(() => __setStorageForTesting(null));

describe("workspace backup", () => {
  it("round-trips every document type including banner images", async () => {
    const resume = await resumeRepository.create(cloneResumeWithNewIds(SAMPLE_RESUME));
    await noteRepository.create(createNote({ title: "Ideas", content: "# Hello", tags: ["work"] }));
    await snippetRepository.create(createSnippet({ toolSlug: "json-formatter", input: '{"a":1}' }));
    const asset = await saveImageAsset(new File([PNG_1x1], "dot.png", { type: "image/png" }));
    await bannerRepository.create(createBanner({ width: 400, height: 200, elements: [createImage({ width: 400, height: 200 }, asset.id, { width: 1, height: 1 })] }));

    const backup = JSON.parse(JSON.stringify(await buildBackup()));
    expect(backup.format).toBe("atlas-workspace-backup");
    expect(backup.assets).toHaveLength(1);
    expect(backup.assets[0].dataUrl).toMatch(/^data:image\/png;base64,/);

    // Restore into an empty "browser".
    __setStorageForTesting(createMemoryAdapter());
    const parsed = parseImport(JSON.stringify(backup), "backup.json");
    expect(importCounts(parsed)).toMatchObject({ resumes: 1, notes: 1, banners: 1, snippets: 1, total: 4, invalid: 0 });
    await applyImport(parsed, "keep-both");
    expect((await resumeRepository.list())[0]).toMatchObject({ id: resume.id, title: resume.title });
    expect((await noteRepository.list())[0]?.tags).toEqual(["work"]);
    const restored = await getImageAsset(asset.id);
    expect(restored?.blob.size).toBe(PNG_1x1.length);
  });

  it("accepts single exported resumes and Markdown files", () => {
    const resume = createResume({ title: "Solo" });
    expect(parseImport(JSON.stringify(serializeResume(resume)), "solo.atlas-resume.json").resumes).toHaveLength(1);
    const md = parseImport("# Shopping\n- milk", "Shopping list.md");
    expect(md.notes[0]).toMatchObject({ title: "Shopping list", content: "# Shopping\n- milk" });
  });

  it("reports invalid files and documents without importing them", () => {
    expect(parseImport("{not json", "x.json").invalid[0]?.reason).toMatch(/Not valid JSON/);
    expect(parseImport(JSON.stringify({ hello: "world" }), "x.json").invalid[0]?.reason).toMatch(/isn't a Toolnest/);
    expect(parseImport(JSON.stringify({ format: "atlas-workspace-backup", version: 1 }), "x.json").invalid[0]?.reason).toMatch(/damaged/);
    const mixed = parseImport(
      JSON.stringify({ format: "atlas-workspace-backup", version: 1, documents: { resumes: [createResume(), { id: "bad", kind: "resume", schemaVersion: 1 }], notes: [], banners: [], snippets: [] }, assets: [] }),
      "mixed.json",
    );
    expect(importCounts(mixed)).toMatchObject({ resumes: 1, invalid: 1 });
  });

  it("never overwrites existing documents with keep-both", async () => {
    const original = await noteRepository.create(createNote({ title: "Mine", content: "keep" }));
    const parsed = parseImport(JSON.stringify({ format: "atlas-workspace-backup", version: 1, documents: { notes: [{ ...original, content: "imported" }] } }), "b.json");
    const result = await applyImport(parsed, "keep-both");
    expect(result.notes).toMatchObject({ imported: 1, renamed: 1 });
    expect((await noteRepository.get(original.id))?.content).toBe("keep");
    expect(await noteRepository.list()).toHaveLength(2);
  });

  it("deletes banner images only when no other design uses them", async () => {
    const asset = await saveImageAsset(new File([PNG_1x1], "dot.png", { type: "image/png" }));
    const el = createImage({ width: 100, height: 100 }, asset.id, { width: 1, height: 1 });
    const a = await bannerRepository.create(createBanner({ width: 100, height: 100, elements: [el] }));
    const b = await bannerRepository.create(createBanner({ width: 100, height: 100, elements: [el] }));
    await deleteBannerWithAssets(a.id);
    expect(await listImageAssets()).toHaveLength(1);
    await deleteBannerWithAssets(b.id);
    expect(await listImageAssets()).toHaveLength(0);
  });

  it("rejects unsupported or oversized image uploads", async () => {
    await expect(saveImageAsset(new File(["x"], "doc.pdf", { type: "application/pdf" }))).rejects.toMatchObject({ kind: "validation" });
    const big = new File([new Uint8Array(16 * 1024 * 1024)], "big.png", { type: "image/png" });
    await expect(saveImageAsset(big)).rejects.toThrow(/15 MB/);
  });

  it("clears all data", async () => {
    await resumeRepository.create(createResume());
    await noteRepository.create(createNote());
    await clearAllData();
    expect(await resumeRepository.list()).toHaveLength(0);
    expect(await noteRepository.list()).toHaveLength(0);
  });
});

describe("notes helpers", () => {
  it("derives titles, excerpts and stats", () => {
    expect(noteDisplayTitle({ title: "", content: "\n\n## Groceries\nmilk" })).toBe("Groceries");
    expect(noteDisplayTitle({ title: "", content: "" })).toBe("Untitled note");
    expect(noteExcerpt("**Bold** and `code` [link](x)", 100)).toBe("Bold and code link x");
    expect(textStats("one two\nthree")).toMatchObject({ words: 3, lines: 2, characters: 13 });
    expect(noteToMarkdown({ title: "Prep", content: "## Questions" })).toBe("# Prep\n\n## Questions");
    expect(noteToMarkdown({ title: "Prep", content: "# Already titled" })).toBe("# Already titled");
    expect(noteToMarkdown({ title: "", content: "body" })).toBe("body");
  });
});
