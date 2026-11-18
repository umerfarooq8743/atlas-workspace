/*
 * Picks a usable brand colour from a logo's palette: the most vivid colour
 * that has real presence in the logo, skipping near-white backgrounds and
 * near-black outlines, and darkening very light picks so text on it stays
 * readable. Pure, so it is unit-tested without a DOM.
 */

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}

/** Returns null when the logo has no usable colour (e.g. pure black on white). */
export function pickBrandColor(palette: Array<{ hex: string; share: number }>): string | null {
  let best: { hex: string; score: number } | null = null;
  for (const c of palette) {
    if (c.share < 0.02) continue;
    const { h, s, l } = hexToHsl(c.hex);
    if (l > 0.93 || l < 0.07 || s < 0.18) continue;
    const score = s * (0.35 + Math.sqrt(c.share)) * (1 - Math.abs(l - 0.45));
    if (!best || score > best.score) best = { hex: l > 0.62 ? hslToHex(h, s, 0.5) : c.hex.toLowerCase(), score };
  }
  return best?.hex ?? null;
}
