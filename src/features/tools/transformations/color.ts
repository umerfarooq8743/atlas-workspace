/* Colour parsing, conversion and WCAG contrast. */

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;

const NAMED: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", cyan: "#00ffff", magenta: "#ff00ff",
  gray: "#808080", grey: "#808080", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", brown: "#a52a2a", navy: "#000080", teal: "#008080",
  olive: "#808000", maroon: "#800000", lime: "#00ff00", aqua: "#00ffff", silver: "#c0c0c0", gold: "#ffd700", indigo: "#4b0082", violet: "#ee82ee",
  coral: "#ff7f50", salmon: "#fa8072", tomato: "#ff6347", crimson: "#dc143c", turquoise: "#40e0d0", tan: "#d2b48c", beige: "#f5f5dc", ivory: "#fffff0",
  lavender: "#e6e6fa", khaki: "#f0e68c", orchid: "#da70d6", plum: "#dda0dd", rebeccapurple: "#663399", slategray: "#708090", transparent: "#00000000",
};

function parseHex(hex: string): RGBA | null {
  let h = hex.replace(/^#/, "");
  if (![3, 4, 6, 8].includes(h.length) || /[^0-9a-f]/i.test(h)) return null;
  if (h.length <= 4) h = h.split("").map((c) => c + c).join("");
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? round(n(6) / 255, 3) : 1 };
}

function parseNumber(token: string, max: number): number {
  return token.endsWith("%") ? (parseFloat(token) / 100) * max : parseFloat(token);
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const sat = s / 100;
  const val = v / 100;
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return val - val * sat * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}

/** Parses hex, rgb(), rgba(), hsl(), hsla(), hsv(), cmyk() and common named colours. */
export function parseColor(input: string): RGBA | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  if (NAMED[s]) return parseHex(NAMED[s]);
  if (s.startsWith("#") || /^[0-9a-f]{3,8}$/.test(s)) return parseHex(s);
  const m = /^(rgba?|hsla?|hsv|hsb|cmyk)\(\s*([^)]*)\)$/.exec(s);
  if (!m) return null;
  const parts = m[2]!.split(/[\s,/]+/).filter(Boolean);
  const fn = m[1]!;
  try {
    if (fn.startsWith("rgb")) {
      if (parts.length < 3) return null;
      const [r, g, b] = parts.slice(0, 3).map((p) => clamp(parseNumber(p, 255), 0, 255)) as [number, number, number];
      const a = parts[3] !== undefined ? clamp(parseNumber(parts[3], 1), 0, 1) : 1;
      return [r, g, b, a].some(Number.isNaN) ? null : { r: round(r), g: round(g), b: round(b), a };
    }
    if (fn.startsWith("hsl")) {
      if (parts.length < 3) return null;
      const h = ((parseFloat(parts[0]!) % 360) + 360) % 360;
      const sat = clamp(parseFloat(parts[1]!), 0, 100);
      const l = clamp(parseFloat(parts[2]!), 0, 100);
      const a = parts[3] !== undefined ? clamp(parseNumber(parts[3], 1), 0, 1) : 1;
      if ([h, sat, l, a].some(Number.isNaN)) return null;
      const [r, g, b] = hslToRgb(h, sat, l);
      return { r: round(r), g: round(g), b: round(b), a };
    }
    if (fn === "hsv" || fn === "hsb") {
      const [h, sv, v] = parts.map((p) => parseFloat(p)) as [number, number, number];
      if ([h, sv, v].some((n) => n === undefined || Number.isNaN(n))) return null;
      const [r, g, b] = hsvToRgb(((h % 360) + 360) % 360, clamp(sv, 0, 100), clamp(v, 0, 100));
      return { r: round(r), g: round(g), b: round(b), a: 1 };
    }
    if (fn === "cmyk") {
      const [c, mm, y, k] = parts.map((p) => clamp(parseFloat(p), 0, 100) / 100) as [number, number, number, number];
      if ([c, mm, y, k].some((n) => n === undefined || Number.isNaN(n))) return null;
      return { r: round(255 * (1 - c) * (1 - k)), g: round(255 * (1 - mm) * (1 - k)), b: round(255 * (1 - y) * (1 - k)), a: 1 };
    }
  } catch {
    return null;
  }
  return null;
}

export function rgbToHex({ r, g, b, a }: RGBA, includeAlpha = a < 1): string {
  const h = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}${includeAlpha ? h(a * 255) : ""}`;
}

export function rgbToHsl({ r, g, b }: RGBA): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: round(h, 1), s: round(s * 100, 1), l: round(l * 100, 1) };
}

export function rgbToHsv({ r, g, b }: RGBA): { h: number; s: number; v: number } {
  const { h } = rgbToHsl({ r, g, b, a: 1 });
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  return { h, s: round(max === 0 ? 0 : ((max - min) / max) * 100, 1), v: round(max * 100, 1) };
}

export function rgbToCmyk({ r, g, b }: RGBA): { c: number; m: number; y: number; k: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  return { c: round(((1 - rn - k) / (1 - k)) * 100, 1), m: round(((1 - gn - k) / (1 - k)) * 100, 1), y: round(((1 - bn - k) / (1 - k)) * 100, 1), k: round(k * 100, 1) };
}

export function formatColor(rgba: RGBA) {
  const hsl = rgbToHsl(rgba);
  const hsv = rgbToHsv(rgba);
  const cmyk = rgbToCmyk(rgba);
  const alpha = rgba.a < 1 ? ` / ${round(rgba.a, 3)}` : "";
  return {
    hex: rgbToHex(rgba),
    rgb: `rgb(${rgba.r} ${rgba.g} ${rgba.b}${alpha})`,
    rgbLegacy: rgba.a < 1 ? `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${round(rgba.a, 3)})` : `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`,
    hsl: `hsl(${hsl.h} ${hsl.s}% ${hsl.l}%${alpha})`,
    hsv: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`,
    cmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
  };
}

export function relativeLuminance({ r, g, b }: RGBA): number {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrastRatio(a: RGBA, b: RGBA): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return round((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05), 2);
}

export function wcagRating(ratio: number) {
  return {
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}

/** Lightness scale (tints and shades) for a colour, useful for design tokens. */
export function colorScale(rgba: RGBA, steps = [95, 85, 72, 60, 50, 40, 30, 20, 12]): string[] {
  const { h, s } = rgbToHsl(rgba);
  return steps.map((l) => {
    const [r, g, b] = hslToRgb(h, s, l);
    return rgbToHex({ r, g, b, a: 1 });
  });
}
