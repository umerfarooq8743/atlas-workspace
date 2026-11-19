/*
 * Procedural, original vector ornaments for cards: a pointed mihrab arch,
 * an eight-point Islamic star lattice, floral corners, a mandala, Eid
 * crescent and lanterns, a royal border and party confetti.
 *
 * Each generator returns a self-contained SVG string sized in pixels. Card
 * Studio rasterises it once into an image layer, so in the editor it is a
 * normal layer people can move, resize, fade or delete. Pure string
 * building: no DOM, deterministic (seeded), unit-tested.
 */

import { coupleSvg, type CouplePose } from "./couple";
import { badgeSvg, blobsSvg, burstSvg, chalkSvg, circuitSvg, cornerGeoSvg, dotGridSvg, guillocheSvg, halftoneSvg, laurelSvg, ribbonSvg, sealSvg, stripesSvg, techBandsSvg } from "./ornaments-design";
import { archBandSvg, balloonsSvg, bokehSvg, buntingSvg, chandelierSvg, cornerBloomsSvg, floorCandlesSvg, floralBorderSvg, sideLanternsSvg, drapesSvg, floralArchSvg, garlandSvg, leavesSvg, ornateFrameSvg, rosesSvg, skylineSvg, sparklesSvg, washSvg } from "./ornaments-premium";

export type OrnamentKind =
  | "arch"
  | "stars"
  | "florals"
  | "mandala"
  | "confetti"
  | "crescent"
  | "lanterns"
  | "frame"
  | "divider"
  | "roses"
  | "garland"
  | "floralArch"
  | "drapes"
  | "chandelier"
  | "skyline"
  | "wash"
  | "bokeh"
  | "sparkles"
  | "balloons"
  | "bunting"
  | "ornate"
  | "leaves"
  | "cornerBlooms"
  | "sideLanterns"
  | "couple"
  | "floralBorder"
  | "archBand"
  | "floorCandles"
  | "guilloche"
  | "seal"
  | "laurel"
  | "ribbon"
  | "badge"
  | "techBands"
  | "circuit"
  | "cornerGeo"
  | "halftone"
  | "burst"
  | "blobs"
  | "stripes"
  | "chalk"
  | "dotGrid";

export interface OrnamentSpec {
  kind: OrnamentKind;
  color: string;
  /** Secondary colour (flowers, confetti, lantern glass). */
  color2?: string;
  /** Extra palette for confetti. */
  palette?: string[];
  /** Placement as fractions of the card. */
  x: number;
  y: number;
  w: number;
  h: number;
  opacity?: number;
  name: string;
  /** Variation seed for organic ornaments (flowers, bokeh, confetti). */
  seed?: number;
  /** Pose for the couple illustration. */
  pose?: CouplePose;
  /** Which corners get flowers (corner blooms). */
  corners?: "all" | "bottom";
  /** Floral border starts this far down the card (0 = full height). */
  from?: number;
}

/** Layer name of the illustrated couple; templates hide it when the user adds their own photo. */
export const COUPLE_LAYER = "Couple illustration";

const n = (v: number) => Math.round(v * 100) / 100;

function svg(w: number, h: number, body: string, defs = ""): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
}

/** Deterministic PRNG so the same card always gets the same confetti. */
export function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Pointed (two-centred) arch outline, inset by `inset` px. */
function archPath(w: number, h: number, inset: number): string {
  const l = inset;
  const r = w - inset;
  const b = h - inset;
  const top = inset;
  const springY = top + (r - l) * 0.62;
  const mid = w / 2;
  const k = (r - l) * 0.5;
  return `M${n(l)} ${n(b)} L${n(l)} ${n(springY)} C${n(l)} ${n(springY - k * 0.62)} ${n(mid - k * 0.42)} ${n(top + k * 0.22)} ${n(mid)} ${n(top)} C${n(mid + k * 0.42)} ${n(top + k * 0.22)} ${n(r)} ${n(springY - k * 0.62)} ${n(r)} ${n(springY)} L${n(r)} ${n(b)} Z`;
}

export function archSvg(w: number, h: number, color: string): string {
  const s = Math.min(w, h);
  const t = Math.max(2, s * 0.006);
  const g = s * 0.028;
  const apex = `<g transform="translate(${n(w / 2)} ${n(g * 0.2)})" fill="${color}"><path d="M0 ${n(-g * 0.1)} L${n(g * 0.55)} ${n(g * 0.75)} L0 ${n(g * 1.6)} L${n(-g * 0.55)} ${n(g * 0.75)} Z"/></g>`;
  const base = [0.02, 0.98].map((fx) => `<circle cx="${n(w * fx + (fx < 0.5 ? g : -g))}" cy="${n(h - g)}" r="${n(g * 0.35)}" fill="${color}"/>`).join("");
  return svg(w, h, `<g fill="none" stroke="${color}"><path d="${archPath(w, h, g)}" stroke-width="${n(t * 1.6)}"/><path d="${archPath(w, h, g * 1.9)}" stroke-width="${n(t * 0.7)}"/></g>${apex}${base}`);
}

/** Eight-point star (two squares) lattice, used as a subtle background texture. */
export function starsSvg(w: number, h: number, color: string): string {
  const cell = Math.max(48, Math.round(Math.min(w, h) / 9));
  const c = cell / 2;
  const a = cell * 0.3;
  const sq = (rot: number) => `<rect x="${n(c - a)}" y="${n(c - a)}" width="${n(a * 2)}" height="${n(a * 2)}" transform="rotate(${rot} ${n(c)} ${n(c)})"/>`;
  const defs = `<pattern id="p" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse"><g fill="none" stroke="${color}" stroke-width="${n(cell * 0.02)}">${sq(0)}${sq(45)}<circle cx="${n(c)}" cy="${n(c)}" r="${n(a * 0.42)}"/><path d="M0 0 L${n(c - a * 1.15)} ${n(c - a * 1.15)} M${cell} 0 L${n(c + a * 1.15)} ${n(c - a * 1.15)} M0 ${cell} L${n(c - a * 1.15)} ${n(c + a * 1.15)} M${cell} ${cell} L${n(c + a * 1.15)} ${n(c + a * 1.15)}"/></g></pattern>`;
  return svg(w, h, `<rect width="100%" height="100%" fill="url(#p)"/>`, defs);
}

function flower(cx: number, cy: number, r: number, petal: string, centre: string, petals = 5): string {
  const ps = Array.from({ length: petals }, (_, i) => `<ellipse cx="${n(cx)}" cy="${n(cy - r * 0.55)}" rx="${n(r * 0.36)}" ry="${n(r * 0.6)}" transform="rotate(${n((360 / petals) * i)} ${n(cx)} ${n(cy)})"/>`).join("");
  return `<g fill="${petal}">${ps}</g><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.26)}" fill="${centre}"/>`;
}

function leaf(x: number, y: number, len: number, angle: number, color: string): string {
  return `<path d="M0 0 C${n(len * 0.3)} ${n(-len * 0.28)} ${n(len * 0.75)} ${n(-len * 0.22)} ${n(len)} 0 C${n(len * 0.75)} ${n(len * 0.22)} ${n(len * 0.3)} ${n(len * 0.28)} 0 0 Z" fill="${color}" transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})"/>`;
}

/** Vine corners with leaves and blossoms in all four corners. */
export function floralsSvg(w: number, h: number, color: string, flowerColor = color): string {
  const s = Math.min(w, h) * 0.42;
  const vine = `M0 ${n(s)} C${n(s * 0.05)} ${n(s * 0.45)} ${n(s * 0.45)} ${n(s * 0.05)} ${n(s)} 0`;
  const leaves = [0.18, 0.34, 0.5, 0.66, 0.82]
    .map((t, i) => {
      const x = s * t;
      const y = s * (1 - t) - s * 0.12 * Math.sin(Math.PI * t);
      return leaf(x, y, s * 0.13, i % 2 ? -70 + t * 40 : 110 + t * 40, color);
    })
    .join("");
  const corner = `<g><path d="${vine}" fill="none" stroke="${color}" stroke-width="${n(s * 0.012)}" stroke-linecap="round"/>${leaves}${flower(s * 0.2, s * 0.2, s * 0.11, flowerColor, color)}${flower(s * 0.46, s * 0.1, s * 0.06, flowerColor, color)}${flower(s * 0.1, s * 0.46, s * 0.06, flowerColor, color)}</g>`;
  const at = (tx: number, ty: number, sx: number, sy: number) => `<g transform="translate(${n(tx)} ${n(ty)}) scale(${sx} ${sy})">${corner}</g>`;
  return svg(w, h, at(0, 0, 1, 1) + at(w, 0, -1, 1) + at(0, h, 1, -1) + at(w, h, -1, -1));
}

export function mandalaSvg(size: number, color: string, color2 = color): string {
  const c = size / 2;
  const rings = [
    { r: 0.46, petals: 24, rx: 0.035, ry: 0.07, fill: color },
    { r: 0.36, petals: 16, rx: 0.05, ry: 0.09, fill: color2 },
    { r: 0.24, petals: 12, rx: 0.045, ry: 0.08, fill: color },
    { r: 0.13, petals: 8, rx: 0.035, ry: 0.06, fill: color2 },
  ];
  const body = rings
    .map(({ r, petals, rx, ry, fill }) =>
      Array.from({ length: petals }, (_, i) => `<ellipse cx="${n(c)}" cy="${n(c - size * r)}" rx="${n(size * rx)}" ry="${n(size * ry)}" transform="rotate(${n((360 / petals) * i)} ${n(c)} ${n(c)})" fill="${fill}"/>`).join(""),
    )
    .join("");
  const circles = [0.495, 0.41, 0.3, 0.185]
    .map((r) => `<circle cx="${n(c)}" cy="${n(c)}" r="${n(size * r)}" fill="none" stroke="${color}" stroke-width="${n(size * 0.004)}"/>`)
    .join("");
  const dots = Array.from({ length: 36 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 36;
    return `<circle cx="${n(c + Math.cos(a) * size * 0.475)}" cy="${n(c + Math.sin(a) * size * 0.475)}" r="${n(size * 0.006)}" fill="${color}"/>`;
  }).join("");
  return svg(size, size, `${circles}<g opacity="0.92">${body}</g>${dots}<circle cx="${n(c)}" cy="${n(c)}" r="${n(size * 0.05)}" fill="${color}"/>`);
}

export function confettiSvg(w: number, h: number, palette: string[], seed = 7): string {
  const rand = seeded(seed);
  const count = Math.round((w * h) / 9000);
  const pieces: string[] = [];
  for (let i = 0; i < count; i++) {
    // Denser near the top and edges, leaving the centre readable.
    const x = rand() * w;
    const edge = Math.min(x, w - x) / (w / 2);
    const y = rand() ** (1.6 + edge) * h;
    const color = palette[Math.floor(rand() * palette.length)] ?? "#f59e0b";
    const size = Math.min(w, h) * (0.006 + rand() * 0.012);
    const kind = rand();
    if (kind < 0.45) pieces.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(size)}" fill="${color}"/>`);
    else if (kind < 0.8) pieces.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(size * 2.6)}" height="${n(size * 0.9)}" rx="${n(size * 0.3)}" fill="${color}" transform="rotate(${n(rand() * 180)} ${n(x)} ${n(y)})"/>`);
    else pieces.push(`<path d="M${n(x)} ${n(y)} q${n(size * 1.5)} ${n(-size * 2)} ${n(size * 3)} 0 t${n(size * 3)} 0" fill="none" stroke="${color}" stroke-width="${n(size * 0.6)}" stroke-linecap="round"/>`);
  }
  return svg(w, h, pieces.join(""));
}

function starPolygon(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  const pts = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (Math.PI * i) / points;
    return `${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}`;
  });
  return pts.join(" ");
}

/** Crescent moon (mask, so any background shows through) with a star. */
export function crescentSvg(size: number, color: string): string {
  const c = size / 2;
  const r = size * 0.42;
  const defs = `<mask id="m"><rect width="100%" height="100%" fill="white"/><circle cx="${n(c + r * 0.42)}" cy="${n(c - r * 0.18)}" r="${n(r * 0.86)}" fill="black"/></mask>`;
  return svg(size, size, `<circle cx="${n(c)}" cy="${n(c)}" r="${n(r)}" fill="${color}" mask="url(#m)"/><polygon points="${starPolygon(c + r * 0.55, c - r * 0.05, r * 0.24, r * 0.1)}" fill="${color}"/>`, defs);
}

/** A row of hanging lanterns (fanoos) on strings of different lengths. */
export function lanternsSvg(w: number, h: number, color: string, glass = "#fde68a"): string {
  const count = 3;
  const lw = Math.min(w / (count * 1.8), h * 0.32);
  const drops = [0.42, 0.62, 0.34];
  const body = Array.from({ length: count }, (_, i) => {
    const cx = (w / (count + 1)) * (i + 1);
    const top = h * (drops[i] ?? 0.4);
    const bodyH = lw * 1.5;
    return `<line x1="${n(cx)}" y1="0" x2="${n(cx)}" y2="${n(top)}" stroke="${color}" stroke-width="${n(lw * 0.03)}"/>
<path d="M${n(cx - lw * 0.18)} ${n(top)} h${n(lw * 0.36)} l${n(lw * 0.12)} ${n(lw * 0.16)} h${n(-lw * 0.6)} Z" fill="${color}"/>
<path d="M${n(cx - lw * 0.32)} ${n(top + lw * 0.16)} L${n(cx + lw * 0.32)} ${n(top + lw * 0.16)} L${n(cx + lw * 0.42)} ${n(top + lw * 0.16 + bodyH * 0.6)} L${n(cx)} ${n(top + lw * 0.16 + bodyH)} L${n(cx - lw * 0.42)} ${n(top + lw * 0.16 + bodyH * 0.6)} Z" fill="${glass}" stroke="${color}" stroke-width="${n(lw * 0.05)}"/>
<path d="M${n(cx)} ${n(top + lw * 0.16)} V${n(top + lw * 0.16 + bodyH)} M${n(cx - lw * 0.37)} ${n(top + lw * 0.16 + bodyH * 0.6)} H${n(cx + lw * 0.37)}" stroke="${color}" stroke-width="${n(lw * 0.03)}"/>
<circle cx="${n(cx)}" cy="${n(top + lw * 0.16 + bodyH + lw * 0.1)}" r="${n(lw * 0.06)}" fill="${color}"/>`;
  }).join("");
  return svg(w, h, body);
}

/** Double-ruled border with diamond corners (royal / formal cards). */
export function frameSvg(w: number, h: number, color: string): string {
  const s = Math.min(w, h);
  const a = s * 0.035;
  const b = s * 0.055;
  const t = Math.max(1.5, s * 0.004);
  const diamond = (x: number, y: number) => `<path d="M${n(x)} ${n(y - b * 0.55)} L${n(x + b * 0.55)} ${n(y)} L${n(x)} ${n(y + b * 0.55)} L${n(x - b * 0.55)} ${n(y)} Z" fill="${color}"/>`;
  return svg(
    w,
    h,
    `<g fill="none" stroke="${color}"><rect x="${n(a)}" y="${n(a)}" width="${n(w - a * 2)}" height="${n(h - a * 2)}" stroke-width="${n(t * 2)}"/><rect x="${n(b)}" y="${n(b)}" width="${n(w - b * 2)}" height="${n(h - b * 2)}" stroke-width="${n(t)}"/></g>${diamond(a, a)}${diamond(w - a, a)}${diamond(a, h - a)}${diamond(w - a, h - a)}`,
  );
}

/** Centre ornament line: ——— ◆ ——— with small dots. */
export function dividerSvg(w: number, h: number, color: string): string {
  const cy = h / 2;
  const d = h * 0.4;
  return svg(
    w,
    h,
    `<g stroke="${color}" stroke-width="${n(Math.max(1.5, h * 0.06))}" stroke-linecap="round"><line x1="0" y1="${n(cy)}" x2="${n(w / 2 - d * 1.8)}" y2="${n(cy)}"/><line x1="${n(w / 2 + d * 1.8)}" y1="${n(cy)}" x2="${n(w)}" y2="${n(cy)}"/></g><path d="M${n(w / 2)} ${n(cy - d)} L${n(w / 2 + d)} ${n(cy)} L${n(w / 2)} ${n(cy + d)} L${n(w / 2 - d)} ${n(cy)} Z" fill="${color}"/><circle cx="${n(w / 2 - d * 1.35)}" cy="${n(cy)}" r="${n(d * 0.22)}" fill="${color}"/><circle cx="${n(w / 2 + d * 1.35)}" cy="${n(cy)}" r="${n(d * 0.22)}" fill="${color}"/>`,
  );
}

/** Renders an ornament spec at a pixel size. */
export function ornamentSvg(spec: OrnamentSpec, width: number, height: number): string {
  switch (spec.kind) {
    case "arch":
      return archSvg(width, height, spec.color);
    case "stars":
      return starsSvg(width, height, spec.color);
    case "florals":
      return floralsSvg(width, height, spec.color, spec.color2);
    case "mandala":
      return mandalaSvg(Math.min(width, height), spec.color, spec.color2);
    case "confetti":
      return confettiSvg(width, height, spec.palette ?? [spec.color, spec.color2 ?? spec.color]);
    case "crescent":
      return crescentSvg(Math.min(width, height), spec.color);
    case "lanterns":
      return lanternsSvg(width, height, spec.color, spec.color2);
    case "frame":
      return frameSvg(width, height, spec.color);
    case "divider":
      return dividerSvg(width, height, spec.color);
    case "roses":
      return rosesSvg(width, height, spec.palette, spec.seed);
    case "garland":
      return garlandSvg(width, height, spec.palette, spec.seed);
    case "floralArch":
      return floralArchSvg(width, height, spec.color, spec.palette, spec.seed);
    case "drapes":
      return drapesSvg(width, height, spec.color, spec.color2);
    case "chandelier":
      return chandelierSvg(width, height, spec.color, spec.color2);
    case "skyline":
      return skylineSvg(width, height, spec.color);
    case "wash":
      return washSvg(width, height, spec.palette, spec.seed);
    case "bokeh":
      return bokehSvg(width, height, spec.palette, spec.seed);
    case "sparkles":
      return sparklesSvg(width, height, spec.color, spec.seed);
    case "balloons":
      return balloonsSvg(width, height, spec.palette, spec.seed);
    case "bunting":
      return buntingSvg(width, height, spec.palette);
    case "ornate":
      return ornateFrameSvg(width, height, spec.color);
    case "leaves":
      return leavesSvg(width, height, spec.palette);
    case "cornerBlooms":
      return cornerBloomsSvg(width, height, spec.palette, spec.seed, spec.corners);
    case "sideLanterns":
      return sideLanternsSvg(width, height, spec.color, spec.color2);
    case "floralBorder":
      return floralBorderSvg(width, height, spec.palette, spec.seed, spec.from);
    case "archBand":
      return archBandSvg(width, height, spec.color, spec.palette, spec.seed);
    case "floorCandles":
      return floorCandlesSvg(width, height, spec.color, spec.color2);
    case "guilloche":
      return guillocheSvg(width, height, spec.color, spec.color2);
    case "seal":
      return sealSvg(width, height, spec.color, spec.color2);
    case "laurel":
      return laurelSvg(width, height, spec.color);
    case "ribbon":
      return ribbonSvg(width, height, spec.color, spec.color2);
    case "badge":
      return badgeSvg(width, height, spec.color, spec.color2);
    case "techBands":
      return techBandsSvg(width, height, spec.color, spec.color2);
    case "circuit":
      return circuitSvg(width, height, spec.color, spec.seed);
    case "cornerGeo":
      return cornerGeoSvg(width, height, spec.color, spec.color2);
    case "halftone":
      return halftoneSvg(width, height, spec.color);
    case "burst":
      return burstSvg(width, height, spec.color, spec.color2);
    case "blobs":
      return blobsSvg(width, height, spec.palette, spec.seed);
    case "stripes":
      return stripesSvg(width, height, spec.color);
    case "chalk":
      return chalkSvg(width, height, spec.seed);
    case "dotGrid":
      return dotGridSvg(width, height, spec.color);
    case "couple":
      return coupleSvg(width, height, spec.pose ?? "front", { gold: spec.color, sherwani: spec.color2, brideLight: spec.palette?.[0], brideDeep: spec.palette?.[1], stole: spec.palette?.[1] }, spec.seed);
  }
}
