import { describe, expect, it } from "vitest";
import { BANNER_PRESETS, scaleZones } from "@/config/banner-presets";
import { alignToCanvas, createRect, createText, duplicateElement, moveLayer, resizeBounds, snapBox } from "@/features/banners/canvas/elements";
import { elementBounds, hitTest, imageSourceRect, layoutText, type TextLayout } from "@/features/banners/canvas/render";
import { bannerRepository, createBanner, referencedAssetIds } from "@/features/banners/schemas/banner";
import { bannerContentFromResume } from "@/features/banners/services/resume-content";
import { BANNER_TEMPLATES } from "@/features/banners/templates";
import { SAMPLE_DEVELOPER_RESUME } from "@/features/resume/services/sample-data";

/** Deterministic text measurer: every character is 10px wide. */
const measurer = { font: "", measureText: (t: string) => ({ width: Array.from(t).length * 10 }) as TextMetrics };

describe("banner presets", () => {
  it("have unique ids and sane dimensions", () => {
    expect(new Set(BANNER_PRESETS.map((p) => p.id)).size).toBe(BANNER_PRESETS.length);
    for (const p of BANNER_PRESETS) {
      expect(p.width).toBeGreaterThan(100);
      expect(p.height).toBeGreaterThan(100);
      for (const z of p.zones) {
        expect(z.x + z.width).toBeLessThanOrEqual(p.width);
        expect(z.y + z.height).toBeLessThanOrEqual(p.height);
      }
    }
  });
  it("include the common platform sizes", () => {
    const sizes = Object.fromEntries(BANNER_PRESETS.map((p) => [p.id, `${p.width}x${p.height}`]));
    expect(sizes).toMatchObject({ "linkedin-profile": "1584x396", "youtube-banner": "2560x1440", "youtube-thumbnail": "1280x720", "instagram-post": "1080x1080", "instagram-story": "1080x1920", "x-header": "1500x500" });
  });
  it("scale safe zones to a resized canvas", () => {
    expect(scaleZones([{ kind: "safe", label: "", x: 100, y: 50, width: 200, height: 100 }], 1000, 500, 500, 250)[0]).toMatchObject({ x: 50, y: 25, width: 100, height: 50 });
  });
});

describe("text layout", () => {
  const base = createText({ width: 1000, height: 500 }, { fontSize: 20, lineHeight: 1.5, letterSpacing: 0 });

  it("wraps words to the box width", () => {
    const layout = layoutText(measurer, { ...base, text: "one two three four", width: 90 });
    expect(layout.lines.map((l) => l.text.trim())).toEqual(["one two", "three", "four"]);
    expect(layout.height).toBe(3 * 30);
  });
  it("keeps explicit newlines and empty lines", () => {
    expect(layoutText(measurer, { ...base, text: "a\n\nb", width: 500 }).lines.map((l) => l.text)).toEqual(["a", "", "b"]);
  });
  it("breaks overlong words so nothing overflows", () => {
    const layout = layoutText(measurer, { ...base, text: "abcdefghij", width: 40 });
    expect(layout.lines.map((l) => l.text)).toEqual(["abcd", "efgh", "ij"]);
    expect(layout.lines.every((l) => l.width <= 40)).toBe(true);
  });
  it("accounts for letter spacing and uppercase", () => {
    const layout = layoutText(measurer, { ...base, text: "abc", width: 500, letterSpacing: 5, uppercase: true });
    expect(layout.lines[0]).toEqual({ text: "ABC", width: 40 });
  });
});

describe("geometry", () => {
  const canvas = { width: 1000, height: 500 };

  it("hit-tests the topmost visible, unlocked element", () => {
    const bottom = createRect(canvas, { x: 0, y: 0, width: 500, height: 500 });
    const top = createRect(canvas, { x: 100, y: 100, width: 100, height: 100 });
    const hidden = createRect(canvas, { x: 100, y: 100, width: 100, height: 100, hidden: true });
    const layouts = new Map<string, TextLayout>();
    expect(hitTest([bottom, top, hidden], layouts, 150, 150)?.id).toBe(top.id);
    expect(hitTest([bottom, top], layouts, 50, 50)?.id).toBe(bottom.id);
    expect(hitTest([bottom], layouts, 900, 50)).toBeNull();
  });
  it("uses text layout height for bounds", () => {
    const t = createText(canvas, { height: 10 });
    expect(elementBounds(t, new Map([[t.id, { lines: [], lineHeightPx: 30, height: 90 }]])).height).toBe(90);
  });
  it("snaps to canvas centre and other edges within the threshold", () => {
    const r = snapBox({ x: 447, y: 10, width: 100, height: 50 }, [{ x: 0, y: 203, width: 10, height: 10 }], canvas, 6);
    expect(r.x).toBe(450);
    expect(r.guides).toContainEqual({ orientation: "vertical", position: 500 });
    expect(snapBox({ x: 300, y: 300, width: 10, height: 10 }, [], canvas, 6).guides).toEqual([]);
  });
  it("resizes from any handle, keeps ratio and enforces a minimum", () => {
    const start = { x: 100, y: 100, width: 200, height: 100 };
    expect(resizeBounds(start, "se", 50, 20, false)).toEqual({ x: 100, y: 100, width: 250, height: 120 });
    expect(resizeBounds(start, "nw", 20, 10, false)).toEqual({ x: 120, y: 110, width: 180, height: 90 });
    expect(resizeBounds(start, "se", 100, 0, true)).toEqual({ x: 100, y: 100, width: 300, height: 150 });
    expect(resizeBounds(start, "e", -500, 0, false, 8).width).toBe(8);
  });
  it("aligns to the canvas", () => {
    const b = { x: 10, y: 20, width: 100, height: 50 };
    expect(alignToCanvas(b, "center", canvas)).toEqual({ x: 450, y: 20 });
    expect(alignToCanvas(b, "bottom", canvas)).toEqual({ x: 10, y: 450 });
    expect(alignToCanvas(b, "right", canvas)).toEqual({ x: 900, y: 20 });
  });
  it("reorders layers", () => {
    const [a, b, c] = [createRect(canvas), createRect(canvas), createRect(canvas)];
    expect(moveLayer([a!, b!, c!], a!.id, "top").map((e) => e.id)).toEqual([b!.id, c!.id, a!.id]);
    expect(moveLayer([a!, b!, c!], c!.id, "down").map((e) => e.id)).toEqual([a!.id, c!.id, b!.id]);
  });
  it("duplicates with an offset and new id", () => {
    const r = createRect(canvas, { x: 10, y: 10, locked: true });
    const d = duplicateElement(r);
    expect(d).toMatchObject({ x: 34, y: 34, locked: false });
    expect(d.id).not.toBe(r.id);
  });
});

describe("image cropping", () => {
  it("cover crops the centre of a wide image to a square box", () => {
    const r = imageSourceRect(2000, 1000, { width: 100, height: 100, fit: "cover", zoom: 1, offsetX: 0, offsetY: 0 });
    expect(r).toMatchObject({ sx: 500, sy: 0, sw: 1000, sh: 1000, dw: 100, dh: 100 });
  });
  it("zoom and offset move the crop window", () => {
    const r = imageSourceRect(1000, 1000, { width: 100, height: 100, fit: "cover", zoom: 2, offsetX: 1, offsetY: -1 });
    expect(r).toMatchObject({ sw: 500, sh: 500, sx: 500, sy: 0 });
  });
  it("contain letterboxes the image", () => {
    const r = imageSourceRect(200, 100, { width: 100, height: 100, fit: "contain", zoom: 1, offsetX: 0, offsetY: 0 });
    expect(r).toMatchObject({ dw: 100, dh: 50, dx: 0, dy: 25 });
  });
});

describe("templates", () => {
  it("produce valid designs for every preset", () => {
    for (const preset of BANNER_PRESETS) {
      for (const t of BANNER_TEMPLATES) {
        const built = t.build(preset, { name: "Ana López", title: "Engineer", skills: ["Go", "SQL"], url: "ana.dev", contacts: [] }, preset);
        const design = createBanner({ width: preset.width, height: preset.height, presetId: preset.id, ...built });
        const outcome = bannerRepository.validate(design);
        expect(outcome.ok, `${t.id} on ${preset.id}: ${outcome.reason}`).toBe(true);
        expect(built.elements.length).toBeGreaterThan(0);
      }
    }
  });
  it("keep LinkedIn text clear of the profile photo area", () => {
    const preset = BANNER_PRESETS.find((p) => p.id === "linkedin-profile")!;
    const avoid = preset.zones[0]!;
    const built = BANNER_TEMPLATES[0]!.build(preset, { name: "Ana", title: "Engineer", skills: [], url: "", contacts: [] }, preset);
    for (const el of built.elements.filter((e) => e.type === "text")) expect(el.x).toBeGreaterThanOrEqual(avoid.x + avoid.width);
  });
});

describe("resume to banner", () => {
  it("reads selected fields without modifying the resume", () => {
    const before = JSON.stringify(SAMPLE_DEVELOPER_RESUME);
    const content = bannerContentFromResume(SAMPLE_DEVELOPER_RESUME, { name: true, title: true, skills: true, url: true, contacts: false });
    expect(content).toMatchObject({ name: "Kenji Takahashi", title: "Staff Software Engineer · Distributed Systems", url: "kenji.dev", contacts: [] });
    expect(content.skills).toEqual(["Go", "Rust", "TypeScript", "SQL"]);
    expect(JSON.stringify(SAMPLE_DEVELOPER_RESUME)).toBe(before);
    expect(bannerContentFromResume(SAMPLE_DEVELOPER_RESUME, { name: false, title: false, skills: false, url: false, contacts: false })).toEqual({ name: "", title: "", skills: [], url: "", contacts: [] });
  });
  it("lists asset references", () => {
    const d = createBanner({ width: 100, height: 100, elements: [{ ...createRect({ width: 100, height: 100 }), type: "image", assetId: "a1", fit: "cover", zoom: 1, offsetX: 0, offsetY: 0, radius: 0 } as never] });
    expect(referencedAssetIds(d)).toEqual(["a1"]);
  });
});
