/*
 * HTML/CSS helpers that don't need a full parser. Formatting (beautify)
 * uses Prettier, loaded on demand in `formatters.ts`.
 */

const PRESERVE_TAGS = ["pre", "textarea", "script", "style", "code"];
const BLOCK_TAGS =
  "!doctype|html|head|body|div|p|ul|ol|li|dl|dt|dd|section|article|header|footer|nav|main|aside|table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|h[1-6]|meta|link|title|base|br|hr|form|fieldset|legend|figure|figcaption|blockquote|address|details|summary|dialog|template|noscript|option|optgroup|select";

/**
 * Conservative HTML minifier: removes comments (except conditional
 * comments) and collapses inter-tag whitespace, while leaving the content
 * of <pre>, <textarea>, <script>, <style> and <code> untouched.
 */
export function minifyHtml(html: string, opts: { removeComments: boolean; collapseWhitespace: boolean }): string {
  const preserved: string[] = [];
  const placeholder = (i: number) => `\u0000${i}\u0000`;
  let out = html.replace(new RegExp(`<(${PRESERVE_TAGS.join("|")})(\\s[^>]*)?>[\\s\\S]*?<\\/\\1\\s*>`, "gi"), (m) => {
    preserved.push(m);
    return placeholder(preserved.length - 1);
  });
  if (opts.removeComments) out = out.replace(/<!--(?!\[if|<!|>)[\s\S]*?-->/g, "");
  if (opts.collapseWhitespace) {
    // Collapse runs to a single space (keeps inline spacing like "<b>a</b> <i>b</i>"),
    // then drop whitespace only next to block-level tags and preserved blocks, where it never renders.
    out = out
      .replace(/\s+/g, " ")
      .replace(new RegExp(`\\s*(<\\/?(?:${BLOCK_TAGS})\\b[^>]*>)\\s*`, "gi"), "$1")
      .replace(/\s*(\u0000\d+\u0000)\s*/g, "$1")
      .replace(/\s+>/g, ">")
      .trim();
  }
  return out.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => preserved[Number(i)] ?? "");
}

/**
 * CSS minifier that understands strings, comments and url() so it never
 * corrupts content inside them.
 */
export function minifyCss(css: string, opts: { keepLicense: boolean } = { keepLicense: true }): string {
  let out = "";
  let i = 0;
  const n = css.length;
  while (i < n) {
    const ch = css[i]!;
    // Comments
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      const comment = css.slice(i, end === -1 ? n : end + 2);
      if (opts.keepLicense && comment.startsWith("/*!")) out += comment;
      i = end === -1 ? n : end + 2;
      continue;
    }
    // Strings
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < n && css[j] !== ch) j += css[j] === "\\" ? 2 : 1;
      out += css.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    // url(...) without quotes
    if (/^url\((?!\s*["'])/i.test(css.slice(i, i + 32))) {
      const end = css.indexOf(")", i);
      out += css.slice(i, end === -1 ? n : end + 1).replace(/\s+/g, "");
      i = end === -1 ? n : end + 1;
      continue;
    }
    // Whitespace
    if (/\s/.test(ch)) {
      while (i < n && /\s/.test(css[i]!)) i++;
      const prev = out[out.length - 1];
      const next = css[i];
      // Keep one space only where it's significant (between words/values, before "(" in media queries, around combinators like "a b").
      if (prev && next && !/[{};:,>~+(]/.test(prev) && !/[{};:,>~+)!]/.test(next)) out += " ";
      else if (prev === ")" && next && /[\w#.-]/.test(next)) out += " ";
      continue;
    }
    out += ch;
    i++;
  }
  return out.replace(/;}/g, "}").trim();
}

/* ------------------------------- CSS units ----------------------------------- */

export const CSS_UNITS = ["px", "rem", "em", "pt", "pc", "%", "vw", "vh", "cm", "mm", "in", "Q"] as const;
export type CssUnit = (typeof CSS_UNITS)[number];

export interface UnitContext {
  rootFontSize: number;
  parentFontSize: number;
  viewportWidth: number;
  viewportHeight: number;
  /** Reference size for % (e.g. parent width). */
  percentBase: number;
}

const ABSOLUTE_PX: Partial<Record<CssUnit, number>> = { px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, Q: 96 / 101.6 };

export function toPx(value: number, unit: CssUnit, ctx: UnitContext): number {
  if (unit in ABSOLUTE_PX) return value * (ABSOLUTE_PX[unit] as number);
  switch (unit) {
    case "rem":
      return value * ctx.rootFontSize;
    case "em":
      return value * ctx.parentFontSize;
    case "%":
      return (value / 100) * ctx.percentBase;
    case "vw":
      return (value / 100) * ctx.viewportWidth;
    case "vh":
      return (value / 100) * ctx.viewportHeight;
    default:
      return value;
  }
}

export function fromPx(px: number, unit: CssUnit, ctx: UnitContext): number {
  const one = toPx(1, unit, ctx);
  return one === 0 ? 0 : px / one;
}

export function convertCssUnit(value: number, from: CssUnit, to: CssUnit, ctx: UnitContext): number {
  return fromPx(toPx(value, from, ctx), to, ctx);
}

/* ------------------------------ Gradients/shadows ---------------------------- */

export interface GradientStop {
  id: string;
  color: string;
  position: number;
}

export function gradientCss(kind: "linear" | "radial" | "conic", angle: number, stops: GradientStop[], shape: "circle" | "ellipse" = "circle"): string {
  const list = [...stops].sort((a, b) => a.position - b.position).map((s) => `${s.color} ${Math.round(s.position)}%`).join(", ");
  if (kind === "linear") return `linear-gradient(${Math.round(angle)}deg, ${list})`;
  if (kind === "radial") return `radial-gradient(${shape} at center, ${list})`;
  return `conic-gradient(from ${Math.round(angle)}deg at center, ${list})`;
}

export interface ShadowLayer {
  id: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  opacity: number;
  inset: boolean;
}

export function hexWithOpacity(hex: string, opacity: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgb(${r} ${g} ${b} / ${Math.round(opacity * 100) / 100})`;
}

export function boxShadowCss(layers: ShadowLayer[]): string {
  if (!layers.length) return "none";
  return layers.map((l) => `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${hexWithOpacity(l.color, l.opacity)}`).join(", ");
}
