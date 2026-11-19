import { createId } from "@/lib/id";
import { FONT_SIZE_LIMITS, type BannerElement, type EllipseElement, type ImageElement, type LineElement, type RectElement, type TextElement } from "../schemas/banner";
import type { Bounds } from "./render";

const common = { opacity: 1, hidden: false, locked: false, shadow: null, border: null } as const;

export function createText(design: { width: number; height: number }, partial: Partial<TextElement> = {}): TextElement {
  // Templates scale type with the canvas; very large canvases (e.g. 18 × 24 in posters)
  // must still produce sizes the schema accepts.
  const fontSize = Math.min(FONT_SIZE_LIMITS.max, Math.max(FONT_SIZE_LIMITS.min, partial.fontSize ?? Math.round(Math.min(design.width, design.height) * 0.12)));
  return {
    ...common,
    id: createId("el"),
    type: "text",
    name: "Text",
    x: Math.round(design.width * 0.1),
    y: Math.round(design.height * 0.35),
    width: Math.round(design.width * 0.6),
    height: Math.round(fontSize * 1.2),
    text: "Your headline",
    fontId: "inter",
    fontWeight: 700,
    italic: false,
    uppercase: false,
    align: "left",
    color: "#111827",
    lineHeight: 1.15,
    letterSpacing: 0,
    ...partial,
    fontSize,
  };
}

export function createRect(design: { width: number; height: number }, partial: Partial<RectElement> = {}): RectElement {
  const size = Math.round(Math.min(design.width, design.height) * 0.3);
  return { ...common, id: createId("el"), type: "rect", name: "Rectangle", x: Math.round(design.width / 2 - size / 2), y: Math.round(design.height / 2 - size / 2), width: size, height: size, fill: "#0f6e78", radius: 0, ...partial };
}

export function createEllipse(design: { width: number; height: number }, partial: Partial<EllipseElement> = {}): EllipseElement {
  const size = Math.round(Math.min(design.width, design.height) * 0.3);
  return { ...common, id: createId("el"), type: "ellipse", name: "Circle", x: Math.round(design.width / 2 - size / 2), y: Math.round(design.height / 2 - size / 2), width: size, height: size, fill: "#f59e0b", ...partial };
}

export function createLine(design: { width: number; height: number }, partial: Partial<LineElement> = {}): LineElement {
  const strokeWidth = Math.max(2, Math.round(Math.min(design.width, design.height) * 0.01));
  return { ...common, id: createId("el"), type: "line", name: "Line", x: Math.round(design.width * 0.25), y: Math.round(design.height / 2), width: Math.round(design.width * 0.5), height: strokeWidth, stroke: "#111827", strokeWidth, ...partial };
}

export function createImage(design: { width: number; height: number }, assetId: string, natural: { width: number; height: number }, partial: Partial<ImageElement> = {}): ImageElement {
  const maxW = design.width * 0.5;
  const maxH = design.height * 0.7;
  const s = Math.min(maxW / natural.width, maxH / natural.height, 1);
  const width = Math.max(16, Math.round(natural.width * s));
  const height = Math.max(16, Math.round(natural.height * s));
  return { ...common, id: createId("el"), type: "image", name: "Image", assetId, x: Math.round((design.width - width) / 2), y: Math.round((design.height - height) / 2), width, height, fit: "cover", zoom: 1, offsetX: 0, offsetY: 0, radius: 0, ...partial };
}

export function duplicateElement<T extends BannerElement>(el: T, offset = 24): T {
  return { ...el, id: createId("el"), name: `${el.name || el.type} copy`, x: el.x + offset, y: el.y + offset, locked: false };
}

/* --------------------------------- Layering ---------------------------------- */

export function moveLayer(elements: BannerElement[], id: string, to: "up" | "down" | "top" | "bottom"): BannerElement[] {
  const i = elements.findIndex((e) => e.id === id);
  if (i < 0) return elements;
  const next = [...elements];
  const [el] = next.splice(i, 1);
  const target = to === "top" ? next.length : to === "bottom" ? 0 : to === "up" ? Math.min(next.length, i + 1) : Math.max(0, i - 1);
  next.splice(target, 0, el!);
  return next;
}

/* --------------------------------- Alignment --------------------------------- */

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

/** Position that aligns an element's bounds to the canvas. */
export function alignToCanvas(b: Bounds, mode: AlignMode, canvas: { width: number; height: number }): { x: number; y: number } {
  switch (mode) {
    case "left":
      return { x: 0, y: b.y };
    case "center":
      return { x: Math.round((canvas.width - b.width) / 2), y: b.y };
    case "right":
      return { x: canvas.width - b.width, y: b.y };
    case "top":
      return { x: b.x, y: 0 };
    case "middle":
      return { x: b.x, y: Math.round((canvas.height - b.height) / 2) };
    case "bottom":
      return { x: b.x, y: canvas.height - b.height };
  }
}

/* ---------------------------------- Snapping --------------------------------- */

export interface Guide {
  orientation: "vertical" | "horizontal";
  position: number;
}

/**
 * Snaps a moving box to the canvas edges/centre and to other elements'
 * edges/centres when within `threshold` design pixels.
 */
export function snapBox(moving: Bounds, others: Bounds[], canvas: { width: number; height: number }, threshold: number): { x: number; y: number; guides: Guide[] } {
  const xTargets = [0, canvas.width / 2, canvas.width, ...others.flatMap((o) => [o.x, o.x + o.width / 2, o.x + o.width])];
  const yTargets = [0, canvas.height / 2, canvas.height, ...others.flatMap((o) => [o.y, o.y + o.height / 2, o.y + o.height])];
  const xPoints = [0, moving.width / 2, moving.width];
  const yPoints = [0, moving.height / 2, moving.height];

  const best = (pos: number, points: number[], targets: number[]) => {
    let result: { delta: number; target: number } | null = null;
    for (const p of points) {
      for (const t of targets) {
        const d = t - (pos + p);
        if (Math.abs(d) <= threshold && (!result || Math.abs(d) < Math.abs(result.delta))) result = { delta: d, target: t };
      }
    }
    return result;
  };

  const bx = best(moving.x, xPoints, xTargets);
  const by = best(moving.y, yPoints, yTargets);
  const guides: Guide[] = [];
  if (bx) guides.push({ orientation: "vertical", position: bx.target });
  if (by) guides.push({ orientation: "horizontal", position: by.target });
  return { x: moving.x + (bx?.delta ?? 0), y: moving.y + (by?.delta ?? 0), guides };
}

/* ---------------------------------- Resizing --------------------------------- */

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** New bounds after dragging a resize handle by (dx, dy). */
export function resizeBounds(start: Bounds, handle: Handle, dx: number, dy: number, keepRatio: boolean, min = 8): Bounds {
  let { x, y, width, height } = start;
  if (handle.includes("e")) width = start.width + dx;
  if (handle.includes("w")) {
    width = start.width - dx;
    x = start.x + dx;
  }
  if (handle.includes("s")) height = start.height + dy;
  if (handle.includes("n")) {
    height = start.height - dy;
    y = start.y + dy;
  }
  if (keepRatio && handle.length === 2) {
    const ratio = start.width / start.height;
    if (Math.abs(width / start.width) > Math.abs(height / start.height)) height = width / ratio;
    else width = height * ratio;
    if (handle.includes("w")) x = start.x + start.width - width;
    if (handle.includes("n")) y = start.y + start.height - height;
  }
  if (width < min) {
    if (handle.includes("w")) x -= min - width;
    width = min;
  }
  if (height < min) {
    if (handle.includes("n")) y -= min - height;
    height = min;
  }
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}
