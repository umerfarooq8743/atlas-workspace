import { FONTS, resolveFontFamily, type FontId } from "@/config/fonts";
import type { BannerBackground, BannerDesign, BannerElement, ImageElement, TextElement } from "../schemas/banner";

/*
 * Single renderer for the banner studio. The editor canvas, thumbnails and
 * PNG/JPEG/WebP exports all call `renderDesign`, so what you see is exactly
 * what you export.
 */

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ImageSource = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

export interface RenderOptions {
  /** Device pixels per design pixel. */
  scale: number;
  images: Map<string, ImageSource | null>;
  /** Skip hidden elements (always true for export). */
  skipHidden?: boolean;
  /** Fill colour for transparent areas (JPEG export). */
  matte?: string;
  /** Override font family resolution (tests). */
  resolveFont?: (id: FontId) => string;
}

/* ---------------------------------- Text ------------------------------------- */

export interface TextLayout {
  lines: Array<{ text: string; width: number }>;
  lineHeightPx: number;
  height: number;
}

type Measurer = Pick<CanvasRenderingContext2D, "measureText" | "font">;

export function fontString(el: Pick<TextElement, "italic" | "fontWeight" | "fontSize" | "fontId">, resolve: (id: FontId) => string = resolveFontFamily): string {
  return `${el.italic ? "italic " : ""}${el.fontWeight} ${el.fontSize}px ${resolve(el.fontId)}`;
}

function measureWithSpacing(ctx: Measurer, text: string, spacing: number): number {
  const base = ctx.measureText(text).width;
  return spacing ? base + spacing * Math.max(0, Array.from(text).length - 1) : base;
}

/**
 * Word-wraps text to the element width. Explicit newlines are kept, and
 * words longer than a line are broken by character so nothing overflows.
 */
export function layoutText(ctx: Measurer, el: TextElement): TextLayout {
  const text = el.uppercase ? el.text.toUpperCase() : el.text;
  const maxWidth = Math.max(1, el.width);
  const lines: TextLayout["lines"] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/(\s+)/).filter((w) => w.length > 0);
    let line = "";
    const push = (l: string) => lines.push({ text: l, width: measureWithSpacing(ctx, l.trimEnd(), el.letterSpacing) });
    if (words.length === 0) {
      push("");
      continue;
    }
    for (const word of words) {
      const candidate = line + word;
      if (measureWithSpacing(ctx, candidate.trimEnd(), el.letterSpacing) <= maxWidth || !line.trim()) {
        if (!line.trim() && measureWithSpacing(ctx, word, el.letterSpacing) > maxWidth && word.trim()) {
          // Break a single overlong word.
          let chunk = "";
          for (const ch of Array.from(word)) {
            if (chunk && measureWithSpacing(ctx, chunk + ch, el.letterSpacing) > maxWidth) {
              push(chunk);
              chunk = "";
            }
            chunk += ch;
          }
          line = chunk;
        } else {
          line = candidate;
        }
      } else {
        push(line);
        line = /^\s+$/.test(word) ? "" : word;
      }
    }
    push(line);
  }
  const lineHeightPx = el.fontSize * el.lineHeight;
  return { lines, lineHeightPx, height: Math.max(lineHeightPx, lines.length * lineHeightPx) };
}

/** Hebrew, Arabic, Urdu, Persian and related scripts (incl. presentation forms). */
const RTL_CHARS = /[֐-ࣿיִ-﷿ﹰ-﻿]/;

export function isRtlText(text: string): boolean {
  return RTL_CHARS.test(text);
}

function drawSpacedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, mode: "fill" | "stroke") {
  // Older Safari/Firefox lack ctx.letterSpacing; detect at runtime.
  const supportsNative = typeof (ctx as { letterSpacing?: unknown }).letterSpacing === "string";
  // Joined scripts (Arabic, Urdu) must be drawn as whole runs: per-character
  // drawing would break letter shaping, so spacing is skipped there.
  const rtl = isRtlText(text);
  if (!spacing || supportsNative || rtl) {
    if (supportsNative) (ctx as { letterSpacing: string }).letterSpacing = rtl ? "0px" : `${spacing}px`;
    if (mode === "fill") ctx.fillText(text, x, y);
    else ctx.strokeText(text, x, y);
    return;
  }
  // Manual fallback for browsers without ctx.letterSpacing.
  let cx = x;
  const align = ctx.textAlign;
  ctx.textAlign = "left";
  for (const ch of Array.from(text)) {
    if (mode === "fill") ctx.fillText(ch, cx, y);
    else ctx.strokeText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = align;
}

/* ------------------------------- Geometry ------------------------------------ */

/** Visible bounds of an element; text height comes from its layout. */
export function elementBounds(el: BannerElement, layouts: Map<string, TextLayout>): Bounds {
  if (el.type === "text") {
    const layout = layouts.get(el.id);
    return { x: el.x, y: el.y, width: el.width, height: layout ? layout.height : el.height };
  }
  if (el.type === "line") return { x: el.x, y: el.y, width: el.width, height: Math.max(el.height, el.strokeWidth) };
  return { x: el.x, y: el.y, width: el.width, height: el.height };
}

export function hitTest(elements: BannerElement[], layouts: Map<string, TextLayout>, px: number, py: number, tolerance = 0): BannerElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i]!;
    if (el.hidden || el.locked) continue;
    const b = elementBounds(el, layouts);
    if (px >= b.x - tolerance && px <= b.x + b.width + tolerance && py >= b.y - tolerance && py <= b.y + b.height + tolerance) return el;
  }
  return null;
}

/** Computes the source rectangle for an image drawn with fit + zoom + focal offset. */
export function imageSourceRect(imgW: number, imgH: number, el: Pick<ImageElement, "width" | "height" | "fit" | "zoom" | "offsetX" | "offsetY">): { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number } {
  if (el.fit === "fill") return { sx: 0, sy: 0, sw: imgW, sh: imgH, dx: 0, dy: 0, dw: el.width, dh: el.height };
  if (el.fit === "contain") {
    const s = Math.min(el.width / imgW, el.height / imgH) * el.zoom;
    const dw = imgW * s;
    const dh = imgH * s;
    // Offsets slide the image within the free space (-1 = start, 0 = centre, 1 = end).
    return { sx: 0, sy: 0, sw: imgW, sh: imgH, dx: ((el.width - dw) / 2) * (1 + el.offsetX), dy: ((el.height - dh) / 2) * (1 + el.offsetY), dw, dh };
  }
  // cover: crop the source so it fills the box, then apply zoom and focal offset.
  const boxRatio = el.width / el.height;
  let sw = imgW;
  let sh = imgW / boxRatio;
  if (sh > imgH) {
    sh = imgH;
    sw = imgH * boxRatio;
  }
  sw /= el.zoom;
  sh /= el.zoom;
  const maxX = imgW - sw;
  const maxY = imgH - sh;
  const sx = (maxX / 2) * (1 + el.offsetX);
  const sy = (maxY / 2) * (1 + el.offsetY);
  return { sx, sy, sw, sh, dx: 0, dy: 0, dw: el.width, dh: el.height };
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, radius);
  else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

/* -------------------------------- Background --------------------------------- */

export function backgroundFill(ctx: CanvasRenderingContext2D, bg: BannerBackground, w: number, h: number): string | CanvasGradient {
  if (bg.type === "solid") return bg.color;
  if (bg.type === "radial") {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
    g.addColorStop(0, bg.from);
    g.addColorStop(1, bg.to);
    return g;
  }
  // CSS-style angle: 0deg points up, 90deg points right.
  const rad = ((bg.angle - 90) * Math.PI) / 180;
  const len = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad));
  const cx = w / 2;
  const cy = h / 2;
  const dx = (Math.cos(rad) * len) / 2;
  const dy = (Math.sin(rad) * len) / 2;
  const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  g.addColorStop(0, bg.from);
  g.addColorStop(1, bg.to);
  return g;
}

/* ---------------------------------- Render ----------------------------------- */

function applyShadow(ctx: CanvasRenderingContext2D, el: BannerElement) {
  if (!el.shadow) return;
  ctx.shadowColor = el.shadow.color;
  ctx.shadowBlur = el.shadow.blur;
  ctx.shadowOffsetX = el.shadow.offsetX;
  ctx.shadowOffsetY = el.shadow.offsetY;
}

function clearShadow(ctx: CanvasRenderingContext2D) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/**
 * Draws the design. The context must be sized to (width × scale, height × scale).
 * Returns text layouts so callers can hit-test and draw selection boxes.
 */
export function renderDesign(ctx: CanvasRenderingContext2D, design: Pick<BannerDesign, "width" | "height" | "background" | "elements">, opts: RenderOptions): Map<string, TextLayout> {
  const layouts = new Map<string, TextLayout>();
  const resolve = opts.resolveFont ?? resolveFontFamily;
  ctx.save();
  ctx.setTransform(opts.scale, 0, 0, opts.scale, 0, 0);
  ctx.clearRect(0, 0, design.width, design.height);
  if (opts.matte) {
    ctx.fillStyle = opts.matte;
    ctx.fillRect(0, 0, design.width, design.height);
  }
  ctx.fillStyle = backgroundFill(ctx, design.background, design.width, design.height);
  ctx.fillRect(0, 0, design.width, design.height);

  for (const el of design.elements) {
    if (el.type === "text") {
      ctx.font = fontString(el, resolve);
      layouts.set(el.id, layoutText(ctx, el));
    }
    if (el.hidden && opts.skipHidden !== false) continue;
    ctx.save();
    ctx.globalAlpha = el.opacity;
    switch (el.type) {
      case "rect": {
        applyShadow(ctx, el);
        roundedRectPath(ctx, el.x, el.y, el.width, el.height, el.radius);
        ctx.fillStyle = el.fill;
        ctx.fill();
        clearShadow(ctx);
        if (el.border && el.border.width > 0) {
          ctx.lineWidth = el.border.width;
          ctx.strokeStyle = el.border.color;
          ctx.stroke();
        }
        break;
      }
      case "ellipse": {
        applyShadow(ctx, el);
        ctx.beginPath();
        ctx.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = el.fill;
        ctx.fill();
        clearShadow(ctx);
        if (el.border && el.border.width > 0) {
          ctx.lineWidth = el.border.width;
          ctx.strokeStyle = el.border.color;
          ctx.stroke();
        }
        break;
      }
      case "line": {
        applyShadow(ctx, el);
        ctx.beginPath();
        const y = el.y + Math.max(el.height, el.strokeWidth) / 2;
        ctx.moveTo(el.x, y);
        ctx.lineTo(el.x + el.width, y);
        ctx.lineWidth = el.strokeWidth;
        ctx.strokeStyle = el.stroke;
        ctx.lineCap = "round";
        ctx.stroke();
        break;
      }
      case "image": {
        const img = opts.images.get(el.assetId);
        applyShadow(ctx, el);
        roundedRectPath(ctx, el.x, el.y, el.width, el.height, el.radius);
        if (el.shadow) {
          // Draw a shape for the shadow, then clip the image on top.
          ctx.fillStyle = "#000";
          ctx.fill();
          clearShadow(ctx);
        }
        ctx.save();
        ctx.clip();
        if (img) {
          const w = "naturalWidth" in img ? img.naturalWidth : img.width;
          const h = "naturalHeight" in img ? img.naturalHeight : img.height;
          const r = imageSourceRect(w, h, el);
          if (el.fit === "contain") ctx.clearRect(el.x, el.y, el.width, el.height);
          ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, el.x + r.dx, el.y + r.dy, r.dw, r.dh);
        } else {
          ctx.fillStyle = "#e5e7eb";
          ctx.fillRect(el.x, el.y, el.width, el.height);
          ctx.fillStyle = "#9ca3af";
          ctx.font = `500 ${Math.max(12, Math.min(el.width, el.height) / 10)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("Image unavailable", el.x + el.width / 2, el.y + el.height / 2);
        }
        ctx.restore();
        if (el.border && el.border.width > 0) {
          roundedRectPath(ctx, el.x, el.y, el.width, el.height, el.radius);
          ctx.lineWidth = el.border.width;
          ctx.strokeStyle = el.border.color;
          ctx.stroke();
        }
        break;
      }
      case "text": {
        const layout = layouts.get(el.id)!;
        ctx.font = fontString(el, resolve);
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = el.align;
        const ax = el.align === "center" ? el.x + el.width / 2 : el.align === "right" ? el.x + el.width : el.x;
        // Baseline sits at ~80% of the em box within each line.
        const baselineOffset = (layout.lineHeightPx - el.fontSize) / 2 + el.fontSize * 0.8;
        applyShadow(ctx, el);
        layout.lines.forEach((line, i) => {
          const y = el.y + i * layout.lineHeightPx + baselineOffset;
          // Bidi ordering for Arabic/Urdu lines; alignment stays absolute (left/center/right).
          ctx.direction = isRtlText(line.text) ? "rtl" : "ltr";
          if (el.border && el.border.width > 0) {
            ctx.lineWidth = el.border.width * 2;
            ctx.lineJoin = "round";
            ctx.strokeStyle = el.border.color;
            drawSpacedText(ctx, line.text, ax, y, el.letterSpacing, "stroke");
          }
          ctx.fillStyle = el.color;
          drawSpacedText(ctx, line.text, ax, y, el.letterSpacing, "fill");
        });
        break;
      }
    }
    ctx.restore();
  }
  ctx.restore();
  return layouts;
}

/** Ensures every font used by the design is loaded before drawing. */
export async function loadDesignFonts(design: Pick<BannerDesign, "elements">): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const loads = design.elements
    .filter((e): e is TextElement => e.type === "text")
    .map((e) => document.fonts.load(fontString(e), e.text.slice(0, 50) || "A").catch(() => []));
  await Promise.all(loads);
}

export function fontLabel(id: FontId): string {
  return FONTS[id].label;
}
