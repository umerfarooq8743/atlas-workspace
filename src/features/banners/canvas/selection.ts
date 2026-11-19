import type { BannerElement } from "../schemas/banner";
import type { Bounds } from "./render";

/*
 * Multi-selection maths for the design editor (Banner, Card and Certificate
 * Studio share it). Pure functions over element bounds, so the editor and
 * the canvas stage stay thin and everything here is unit-tested.
 */

export type AlignTarget = "left" | "center" | "right" | "top" | "middle" | "bottom";
export type ElementPatch = { id: string; patch: Partial<BannerElement> };

/** Click behaviour: plain click selects one; Shift/Ctrl/Cmd toggles membership. */
export function toggleSelection(current: string[], id: string, additive: boolean): string[] {
  if (!additive) return [id];
  return current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
}

export function unionBounds(list: Bounds[]): Bounds | null {
  if (!list.length) return null;
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  const right = Math.max(...list.map((b) => b.x + b.width));
  const bottom = Math.max(...list.map((b) => b.y + b.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** Normalises a drag rectangle (any direction) to positive width/height. */
export function rectFromPoints(a: { x: number; y: number }, b: { x: number; y: number }): Bounds {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function intersects(a: Bounds, b: Bounds): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Visible, unlocked elements touched by a marquee, in layer order. */
export function marqueeSelect(elements: BannerElement[], boundsOf: (el: BannerElement) => Bounds, rect: Bounds): string[] {
  if (rect.width < 2 && rect.height < 2) return [];
  return elements.filter((el) => !el.hidden && !el.locked && intersects(boundsOf(el), rect)).map((el) => el.id);
}

/** Moves every unlocked element by (dx, dy) from its starting bounds. */
export function moveBy(origins: Map<string, Bounds>, locked: Set<string>, dx: number, dy: number): ElementPatch[] {
  const out: ElementPatch[] = [];
  for (const [id, b] of origins) if (!locked.has(id)) out.push({ id, patch: { x: Math.round(b.x + dx), y: Math.round(b.y + dy) } });
  return out;
}

/** Aligns each item to the selection's union (not the canvas). */
export function alignTo(items: Array<{ id: string; bounds: Bounds }>, target: AlignTarget): ElementPatch[] {
  const box = unionBounds(items.map((i) => i.bounds));
  if (!box || items.length < 2) return [];
  return items.map(({ id, bounds: b }) => {
    switch (target) {
      case "left":
        return { id, patch: { x: Math.round(box.x) } };
      case "center":
        return { id, patch: { x: Math.round(box.x + (box.width - b.width) / 2) } };
      case "right":
        return { id, patch: { x: Math.round(box.x + box.width - b.width) } };
      case "top":
        return { id, patch: { y: Math.round(box.y) } };
      case "middle":
        return { id, patch: { y: Math.round(box.y + (box.height - b.height) / 2) } };
      case "bottom":
        return { id, patch: { y: Math.round(box.y + box.height - b.height) } };
    }
  });
}

/**
 * Spaces items evenly along an axis: the first and last stay put and the
 * gaps between neighbours become equal. Needs three or more items.
 */
export function distribute(items: Array<{ id: string; bounds: Bounds }>, axis: "horizontal" | "vertical"): ElementPatch[] {
  if (items.length < 3) return [];
  const pos = (b: Bounds) => (axis === "horizontal" ? b.x : b.y);
  const size = (b: Bounds) => (axis === "horizontal" ? b.width : b.height);
  const sorted = [...items].sort((a, b) => pos(a.bounds) - pos(b.bounds));
  const first = sorted[0]!.bounds;
  const last = sorted[sorted.length - 1]!.bounds;
  const span = pos(last) + size(last) - pos(first);
  const used = sorted.reduce((s, i) => s + size(i.bounds), 0);
  const gap = (span - used) / (sorted.length - 1);
  let cursor = pos(first);
  return sorted.map(({ id, bounds }) => {
    const at = Math.round(cursor);
    cursor += size(bounds) + gap;
    return { id, patch: axis === "horizontal" ? { x: at } : { y: at } };
  });
}

/** Makes every item as wide / tall as the first-selected one. */
export function matchSize(items: Array<{ id: string; bounds: Bounds }>, dimension: "width" | "height"): ElementPatch[] {
  const ref = items[0];
  if (!ref || items.length < 2) return [];
  return items.slice(1).map(({ id }) => ({ id, patch: { [dimension]: Math.max(1, Math.round(ref.bounds[dimension])) } }));
}

export const MIXED = Symbol("mixed");

/** The shared value of a property across elements, or MIXED when they differ. */
export function commonValue<K extends string>(elements: Array<Record<K, unknown>>, key: K): unknown {
  if (!elements.length) return undefined;
  const first = elements[0]![key];
  return elements.every((e) => e[key] === first) ? first : MIXED;
}

/** Applies a list of patches to elements in one pass (unknown ids are ignored). */
export function applyPatches(elements: BannerElement[], patches: ElementPatch[]): BannerElement[] {
  if (!patches.length) return elements;
  const byId = new Map<string, Partial<BannerElement>>();
  for (const p of patches) byId.set(p.id, { ...(byId.get(p.id) ?? {}), ...p.patch });
  return elements.map((e) => {
    const patch = byId.get(e.id);
    return patch ? ({ ...e, ...patch } as BannerElement) : e;
  });
}

/** Reorders a set of layers together, keeping their relative order. */
export function moveLayers(elements: BannerElement[], ids: string[], to: "front" | "back"): BannerElement[] {
  const set = new Set(ids);
  const moving = elements.filter((e) => set.has(e.id));
  const rest = elements.filter((e) => !set.has(e.id));
  return to === "front" ? [...rest, ...moving] : [...moving, ...rest];
}
