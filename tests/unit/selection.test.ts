import { describe, expect, it } from "vitest";
import { createRect, createText } from "@/features/banners/canvas/elements";
import { alignTo, applyPatches, commonValue, distribute, intersects, marqueeSelect, matchSize, MIXED, moveBy, moveLayers, rectFromPoints, toggleSelection, unionBounds } from "@/features/banners/canvas/selection";
import type { Bounds } from "@/features/banners/canvas/render";
import type { BannerElement } from "@/features/banners/schemas/banner";

const S = { width: 1000, height: 1000 };
const box = (x: number, y: number, width: number, height: number): Bounds => ({ x, y, width, height });

describe("multi-selection", () => {
  it("click selects one; Shift/Ctrl-click toggles membership", () => {
    expect(toggleSelection(["a", "b"], "c", false)).toEqual(["c"]);
    expect(toggleSelection(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleSelection(["a", "b"], "a", true)).toEqual(["b"]);
  });

  it("computes the union of several boxes", () => {
    expect(unionBounds([])).toBeNull();
    expect(unionBounds([box(10, 20, 30, 40), box(100, 5, 10, 10)])).toEqual(box(10, 5, 100, 55));
  });

  it("normalises drag rectangles in any direction", () => {
    expect(rectFromPoints({ x: 50, y: 60 }, { x: 10, y: 20 })).toEqual(box(10, 20, 40, 40));
  });

  it("detects overlap, excluding boxes that only touch", () => {
    expect(intersects(box(0, 0, 10, 10), box(5, 5, 10, 10))).toBe(true);
    expect(intersects(box(0, 0, 10, 10), box(10, 0, 10, 10))).toBe(false);
    expect(intersects(box(0, 0, 10, 10), box(0, 10, 10, 10))).toBe(false);
  });

  it("box-selects visible, unlocked layers in layer order and ignores tiny drags", () => {
    const a = createRect(S, { x: 0, y: 0, width: 100, height: 100 });
    const b = createRect(S, { x: 200, y: 0, width: 100, height: 100 });
    const hidden = createRect(S, { x: 50, y: 0, width: 50, height: 50, hidden: true });
    const locked = createRect(S, { x: 60, y: 0, width: 50, height: 50, locked: true });
    const far = createRect(S, { x: 800, y: 800, width: 50, height: 50 });
    const els: BannerElement[] = [a, hidden, locked, b, far];
    const bounds = (el: BannerElement) => ({ x: el.x, y: el.y, width: el.width, height: el.height });
    expect(marqueeSelect(els, bounds, box(50, 50, 200, 10))).toEqual([a.id, b.id]);
    expect(marqueeSelect(els, bounds, box(50, 50, 1, 1))).toEqual([]);
  });

  it("moves everything except locked layers", () => {
    const origins = new Map([
      ["a", box(10, 10, 5, 5)],
      ["b", box(20, 30, 5, 5)],
      ["c", box(0, 0, 5, 5)],
    ]);
    expect(moveBy(origins, new Set(["c"]), 4.6, -2.2)).toEqual([
      { id: "a", patch: { x: 15, y: 8 } },
      { id: "b", patch: { x: 25, y: 28 } },
    ]);
  });

  it("aligns to the selection, not the canvas", () => {
    const items = [
      { id: "a", bounds: box(10, 10, 20, 20) },
      { id: "b", bounds: box(100, 50, 40, 10) },
    ];
    expect(alignTo(items, "left")).toEqual([
      { id: "a", patch: { x: 10 } },
      { id: "b", patch: { x: 10 } },
    ]);
    expect(alignTo(items, "right")).toEqual([
      { id: "a", patch: { x: 120 } },
      { id: "b", patch: { x: 100 } },
    ]);
    expect(alignTo(items, "center")).toEqual([
      { id: "a", patch: { x: 65 } },
      { id: "b", patch: { x: 55 } },
    ]);
    expect(alignTo(items, "top")).toEqual([
      { id: "a", patch: { y: 10 } },
      { id: "b", patch: { y: 10 } },
    ]);
    expect(alignTo(items, "middle")).toEqual([
      { id: "a", patch: { y: 25 } },
      { id: "b", patch: { y: 30 } },
    ]);
    expect(alignTo(items, "bottom")).toEqual([
      { id: "a", patch: { y: 40 } },
      { id: "b", patch: { y: 50 } },
    ]);
    expect(alignTo(items.slice(0, 1), "left")).toEqual([]);
  });

  it("distributes with equal gaps, keeping the outer items in place", () => {
    const items = [
      { id: "c", bounds: box(200, 0, 20, 10) },
      { id: "a", bounds: box(0, 0, 20, 10) },
      { id: "b", bounds: box(30, 0, 40, 10) },
    ];
    // Span 0..220, sizes 80, two gaps of 70.
    expect(distribute(items, "horizontal")).toEqual([
      { id: "a", patch: { x: 0 } },
      { id: "b", patch: { x: 90 } },
      { id: "c", patch: { x: 200 } },
    ]);
    const v = [
      { id: "a", bounds: box(0, 0, 10, 10) },
      { id: "b", bounds: box(0, 15, 10, 30) },
      { id: "c", bounds: box(0, 100, 10, 10) },
    ];
    expect(distribute(v, "vertical")).toEqual([
      { id: "a", patch: { y: 0 } },
      { id: "b", patch: { y: 40 } },
      { id: "c", patch: { y: 100 } },
    ]);
    expect(distribute(v.slice(0, 2), "vertical")).toEqual([]);
  });

  it("matches width or height to the first-selected layer", () => {
    const items = [
      { id: "a", bounds: box(0, 0, 120, 40) },
      { id: "b", bounds: box(0, 0, 10, 10) },
      { id: "c", bounds: box(0, 0, 50, 70) },
    ];
    expect(matchSize(items, "width")).toEqual([
      { id: "b", patch: { width: 120 } },
      { id: "c", patch: { width: 120 } },
    ]);
    expect(matchSize(items, "height")).toEqual([
      { id: "b", patch: { height: 40 } },
      { id: "c", patch: { height: 40 } },
    ]);
    expect(matchSize(items.slice(0, 1), "width")).toEqual([]);
  });

  it("reports shared values or MIXED for bulk editing", () => {
    expect(commonValue([], "x")).toBeUndefined();
    expect(commonValue([{ c: "#fff" }, { c: "#fff" }], "c")).toBe("#fff");
    expect(commonValue([{ c: "#fff" }, { c: "#000" }], "c")).toBe(MIXED);
  });

  it("applies many patches at once and merges patches for the same layer", () => {
    const t = createText(S, { text: "A" });
    const r = createRect(S);
    const out = applyPatches(
      [t, r],
      [
        { id: t.id, patch: { x: 5 } },
        { id: t.id, patch: { y: 6 } },
        { id: "missing", patch: { x: 1 } },
      ],
    );
    expect(out[0]).toMatchObject({ x: 5, y: 6, text: "A" });
    expect(out[1]).toBe(r);
    const same = [t, r];
    expect(applyPatches(same, [])).toBe(same);
  });

  it("reorders a group of layers together, keeping their relative order", () => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => ({ ...createRect(S), id }));
    expect(moveLayers([a!, b!, c!, d!], ["c", "a"], "front").map((e) => e.id)).toEqual(["b", "d", "a", "c"]);
    expect(moveLayers([a!, b!, c!, d!], ["d", "b"], "back").map((e) => e.id)).toEqual(["b", "d", "a", "c"]);
  });
});

describe("text factory limits", () => {
  it("clamps template font sizes to what the schema accepts (regression: 18 × 24 poster)", async () => {
    const { bannerSchema, FONT_SIZE_LIMITS } = await import("@/features/banners/schemas/banner");
    expect(createText({ width: 2700, height: 3600 }, { fontSize: 1460 }).fontSize).toBe(FONT_SIZE_LIMITS.max);
    expect(createText(S, { fontSize: 1 }).fontSize).toBe(FONT_SIZE_LIMITS.min);
    expect(createText(S, { fontSize: 72 }).fontSize).toBe(72);
    // Default size on a huge canvas is clamped too, and the result validates.
    const huge = createText({ width: 9000, height: 9000 });
    expect(huge.fontSize).toBe(FONT_SIZE_LIMITS.max);
    expect(bannerSchema.shape.elements.safeParse([huge]).success).toBe(true);
  });
});
