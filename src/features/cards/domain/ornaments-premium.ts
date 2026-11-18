/*
 * Premium procedural ornaments: layered watercolour roses, garlands, a
 * floral arch, tied-back drapes, a chandelier, a mosque skyline, wash
 * backgrounds, bokeh, sparkles, balloons, bunting, an ornate gold frame
 * and eucalyptus sprigs. All original vector art, deterministic (seeded),
 * returned as SVG strings and rasterised once into editable image layers.
 *
 * Colours: `color` is the metal/line colour (gold, silver, ink);
 * `palette` = [petal light, petal deep, leaf, accent] for florals.
 */

const n = (v: number) => Math.round(v * 100) / 100;
let gid = 0;

export function seededRandom(seed: number) {
  let s = Math.abs(Math.round(seed)) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function svg(w: number, h: number, body: string, defs = ""): string {
  gid = 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}"><defs>${defs}</defs>${body}</svg>`;
}

/** Soft organic edges, like paint on cotton paper. */
const WATERCOLOR = (id: string, scale: number) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="${n(scale)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;

export interface FloralPalette {
  light: string;
  deep: string;
  leaf: string;
  filler: string;
}

export function floralPalette(palette: string[] | undefined): FloralPalette {
  return { light: palette?.[0] ?? "#f6c8cf", deep: palette?.[1] ?? "#b4495f", leaf: palette?.[2] ?? "#7c9a7e", filler: palette?.[3] ?? "#ffffff" };
}

/* ---------------------------------- Botanicals ------------------------------- */

/** Unique gradient ids within one SVG document (reset per document, so output is deterministic). */
function uid(prefix: string) {
  gid = (gid + 1) % 1_000_000;
  return `${prefix}${gid}`;
}

function rose(cx: number, cy: number, r: number, p: FloralPalette, rot: number, defs: string[]): string {
  const g = uid("rg");
  defs.push(`<radialGradient id="${g}" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="${p.deep}"/><stop offset="0.55" stop-color="${p.light}"/><stop offset="1" stop-color="${p.light}" stop-opacity="0.92"/></radialGradient>`);
  const petal = (dist: number, size: number, angle: number) => {
    const rad = (angle * Math.PI) / 180;
    const px = cx + Math.cos(rad) * dist;
    const py = cy + Math.sin(rad) * dist;
    return `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(size)}" ry="${n(size * 0.82)}" transform="rotate(${n(angle + 90)} ${n(px)} ${n(py)})" fill="url(#${g})" stroke="${p.deep}" stroke-opacity="0.35" stroke-width="${n(r * 0.025)}"/>`;
  };
  const outer = Array.from({ length: 6 }, (_, i) => petal(r * 0.48, r * 0.52, rot + i * 60)).join("");
  const mid = Array.from({ length: 5 }, (_, i) => petal(r * 0.26, r * 0.38, rot + 30 + i * 72)).join("");
  const s = r * 0.2;
  const spiral = `<path d="M${n(cx - s)} ${n(cy)} a${n(s)} ${n(s * 0.8)} 0 1 1 ${n(s * 1.6)} ${n(s * 0.3)} a${n(s * 0.6)} ${n(s * 0.5)} 0 1 1 ${n(-s)} ${n(-s * 0.4)}" fill="none" stroke="${p.deep}" stroke-width="${n(r * 0.05)}" stroke-linecap="round"/>`;
  return `<g>${outer}${mid}<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.24)}" fill="${p.deep}" opacity="0.85"/>${spiral}</g>`;
}

function leaf(x: number, y: number, len: number, angle: number, p: FloralPalette, defs: string[]): string {
  const g = uid("lg");
  defs.push(`<linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.leaf}"/><stop offset="1" stop-color="${p.leaf}" stop-opacity="0.65"/></linearGradient>`);
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})"><path d="M0 0 C${n(len * 0.25)} ${n(-len * 0.32)} ${n(len * 0.72)} ${n(-len * 0.26)} ${n(len)} 0 C${n(len * 0.72)} ${n(len * 0.26)} ${n(len * 0.25)} ${n(len * 0.32)} 0 0 Z" fill="url(#${g})"/><path d="M${n(len * 0.05)} 0 L${n(len * 0.9)} 0" stroke="${p.leaf}" stroke-opacity="0.9" stroke-width="${n(len * 0.025)}"/></g>`;
}

function bud(x: number, y: number, r: number, p: FloralPalette): string {
  return `<g><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 0.6)}" ry="${n(r)}" fill="${p.light}" stroke="${p.deep}" stroke-opacity="0.4" stroke-width="${n(r * 0.08)}"/><path d="M${n(x - r * 0.6)} ${n(y + r * 0.3)} Q${n(x)} ${n(y + r * 1.4)} ${n(x + r * 0.6)} ${n(y + r * 0.3)}" fill="${p.leaf}"/></g>`;
}

/** A lush cluster: one hero rose, companions, buds, leaves and baby's breath. */
export function floralCluster(cx: number, cy: number, size: number, p: FloralPalette, seed: number, defs: string[]): string {
  const rand = seededRandom(seed);
  const parts: string[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (360 / 9) * i + rand() * 25;
    parts.push(leaf(cx, cy, size * (0.55 + rand() * 0.35), a, p, defs));
  }
  const roses: Array<[number, number, number]> = [
    [0, 0, 0.36],
    [-0.36, 0.14, 0.26],
    [0.34, -0.12, 0.24],
    [0.12, 0.34, 0.2],
    [-0.16, -0.32, 0.18],
  ];
  for (const [dx, dy, r] of roses) parts.push(rose(cx + dx * size, cy + dy * size, r * size, p, rand() * 60, defs));
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    parts.push(bud(cx + Math.cos(a) * size * 0.62, cy + Math.sin(a) * size * 0.62, size * 0.07, p));
  }
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const d = size * (0.45 + rand() * 0.45);
    parts.push(`<circle cx="${n(cx + Math.cos(a) * d)}" cy="${n(cy + Math.sin(a) * d)}" r="${n(size * (0.012 + rand() * 0.014))}" fill="${p.filler}" opacity="0.9"/>`);
  }
  return parts.join("");
}

/** Rose clusters in opposite corners (top-left + bottom-right), bleeding off the edge. */
export function rosesSvg(w: number, h: number, palette?: string[], seed = 11): string {
  const p = floralPalette(palette);
  const defs: string[] = [WATERCOLOR("wc", Math.min(w, h) * 0.008)];
  const s = Math.min(w, h) * 0.3;
  const body = floralCluster(s * 0.45, s * 0.4, s, p, seed, defs) + floralCluster(w - s * 0.45, h - s * 0.4, s, p, seed + 7, defs);
  return svg(w, h, `<g filter="url(#wc)">${body}</g>`, defs.join(""));
}

/** A swag of flowers across the top edge with trailing blossoms. */
export function garlandSvg(w: number, h: number, palette?: string[], seed = 21): string {
  const p = floralPalette(palette);
  const defs: string[] = [WATERCOLOR("wc", Math.min(w, h) * 0.01)];
  const rand = seededRandom(seed);
  const parts: string[] = [];
  const count = 5;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = w * (0.02 + t * 0.96);
    const y = h * (0.28 + Math.sin(Math.PI * t) * 0.32);
    const size = h * (i === 0 || i === count - 1 ? 0.52 : 0.4);
    parts.push(floralCluster(x, y, size, p, seed + i * 13, defs));
    if (i > 0 && i < count - 1) {
      const len = h * (0.25 + rand() * 0.25);
      parts.push(`<path d="M${n(x)} ${n(y)} q${n(w * 0.01)} ${n(len / 2)} 0 ${n(len)}" stroke="${p.leaf}" stroke-width="${n(h * 0.012)}" fill="none"/>`);
      parts.push(bud(x, y + len, h * 0.04, p));
    }
  }
  return svg(w, h, `<g filter="url(#wc)">${parts.join("")}</g>`, defs.join(""));
}

/** Eucalyptus sprigs up both sides. */
export function leavesSvg(w: number, h: number, palette?: string[]): string {
  const p = floralPalette(palette);
  const defs: string[] = [];
  const parts: string[] = [];
  for (const side of [0, 1]) {
    const x0 = side ? w * 0.96 : w * 0.04;
    parts.push(`<path d="M${n(x0)} ${n(h)} C${n(x0 + (side ? -1 : 1) * w * 0.08)} ${n(h * 0.65)} ${n(x0 - (side ? -1 : 1) * w * 0.03)} ${n(h * 0.35)} ${n(x0 + (side ? -1 : 1) * w * 0.05)} ${n(h * 0.05)}" stroke="${p.leaf}" stroke-width="${n(w * 0.006)}" fill="none"/>`);
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const y = h * (0.95 - t * 0.88);
      const x = x0 + (side ? -1 : 1) * w * 0.04 * Math.sin(t * Math.PI);
      const r = w * 0.035 * (1 - t * 0.4);
      const dir = i % 2 ? 1 : -1;
      parts.push(`<ellipse cx="${n(x + dir * r)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r * 0.8)}" fill="${p.leaf}" opacity="${n(0.55 + (i % 3) * 0.12)}"/>`);
    }
  }
  return svg(w, h, parts.join(""), defs.join(""));
}

/* --------------------------------- Architecture ------------------------------ */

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

/** Gold arch with roses climbing from the base and crowning the apex. */
export function floralArchSvg(w: number, h: number, color: string, palette?: string[], seed = 31): string {
  const p = floralPalette(palette);
  const defs: string[] = [WATERCOLOR("wc", Math.min(w, h) * 0.008)];
  const s = Math.min(w, h);
  const t = Math.max(2, s * 0.006);
  const g = s * 0.03;
  const arch = `<g fill="none" stroke="${color}"><path d="${archPath(w, h, g)}" stroke-width="${n(t * 1.8)}"/><path d="${archPath(w, h, g * 2)}" stroke-width="${n(t * 0.7)}"/></g>`;
  const size = s * 0.26;
  const flowers = floralCluster(g * 1.5, h - size * 0.35, size, p, seed, defs) + floralCluster(w - g * 1.5, h - size * 0.35, size, p, seed + 3, defs) + floralCluster(w / 2, g * 2.4, size * 0.62, p, seed + 9, defs) + floralCluster(g * 2.2, h * 0.36, size * 0.5, p, seed + 5, defs) + floralCluster(w - g * 2.2, h * 0.36, size * 0.5, p, seed + 6, defs);
  return svg(w, h, `${arch}<g filter="url(#wc)">${flowers}</g>`, defs.join(""));
}

/** Tied-back theatre drapes with a scalloped valance. */
export function drapesSvg(w: number, h: number, color: string, fabric = "#f5ede3"): string {
  const defs = [`<linearGradient id="fold" x1="0" y1="0" x2="1" y2="0">${Array.from({ length: 9 }, (_, i) => `<stop offset="${n(i / 8)}" stop-color="${fabric}" stop-opacity="${i % 2 ? 0.72 : 1}"/>`).join("")}</linearGradient><linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>`];
  const side = (mirror: boolean) => {
    const cw = w * 0.24;
    const tieY = h * 0.56;
    const path = `M0 0 L${n(cw)} 0 C${n(cw * 0.9)} ${n(h * 0.25)} ${n(cw * 0.4)} ${n(tieY * 0.9)} ${n(cw * 0.36)} ${n(tieY)} C${n(cw * 0.5)} ${n(h * 0.72)} ${n(cw * 0.95)} ${n(h * 0.9)} ${n(cw * 0.8)} ${n(h)} L0 ${n(h)} Z`;
    const tie = `<ellipse cx="${n(cw * 0.36)}" cy="${n(tieY)}" rx="${n(cw * 0.22)}" ry="${n(h * 0.012)}" fill="${color}"/><circle cx="${n(cw * 0.36)}" cy="${n(tieY)}" r="${n(h * 0.014)}" fill="${color}"/>`;
    return `<g ${mirror ? `transform="translate(${n(w)} 0) scale(-1 1)"` : ""}><path d="${path}" fill="url(#fold)"/><path d="${path}" fill="url(#shade)"/>${tie}</g>`;
  };
  const scallops = Array.from({ length: 12 }, (_, i) => {
    const sw = w / 12;
    return `<path d="M${n(i * sw)} 0 Q${n(i * sw + sw / 2)} ${n(h * 0.07)} ${n((i + 1) * sw)} 0 Z" fill="${fabric}"/><circle cx="${n(i * sw + sw / 2)}" cy="${n(h * 0.045)}" r="${n(h * 0.006)}" fill="${color}"/>`;
  }).join("");
  return svg(w, h, `${side(false)}${side(true)}<rect width="${n(w)}" height="${n(h * 0.012)}" fill="${color}"/>${scallops}`, defs.join(""));
}

export function chandelierSvg(w: number, h: number, color: string, glow = "#fff7d6"): string {
  const cx = w / 2;
  const body = h * 0.42;
  const arm = w * 0.4;
  const parts: string[] = [`<line x1="${n(cx)}" y1="0" x2="${n(cx)}" y2="${n(body)}" stroke="${color}" stroke-width="${n(w * 0.008)}"/>`];
  for (const tier of [0, 1]) {
    const y = body + tier * h * 0.18;
    const a = arm * (1 - tier * 0.35);
    parts.push(`<path d="M${n(cx - a)} ${n(y)} Q${n(cx)} ${n(y + h * 0.16)} ${n(cx + a)} ${n(y)}" fill="none" stroke="${color}" stroke-width="${n(w * 0.012)}"/>`);
    const candles = tier ? 3 : 5;
    for (let i = 0; i < candles; i++) {
      const t = i / (candles - 1);
      const x = cx - a + t * a * 2;
      const yy = y + Math.sin(Math.PI * t) * h * 0.08 - h * 0.08;
      parts.push(`<rect x="${n(x - w * 0.01)}" y="${n(yy)}" width="${n(w * 0.02)}" height="${n(h * 0.07)}" fill="${glow}" stroke="${color}" stroke-width="${n(w * 0.003)}"/><path d="M${n(x)} ${n(yy - h * 0.045)} q${n(w * 0.014)} ${n(h * 0.03)} 0 ${n(h * 0.04)} q${n(-w * 0.014)} ${n(-h * 0.01)} 0 ${n(-h * 0.04)}Z" fill="#fbbf24"/><circle cx="${n(x)}" cy="${n(yy - h * 0.02)}" r="${n(w * 0.03)}" fill="${glow}" opacity="0.35"/>`);
      for (let d = 0; d < 3; d++) parts.push(`<path d="M${n(x)} ${n(yy + h * 0.07 + d * h * 0.035)} l${n(w * 0.008)} ${n(h * 0.014)} l${n(-w * 0.008)} ${n(h * 0.014)} l${n(-w * 0.008)} ${n(-h * 0.014)}Z" fill="${glow}" stroke="${color}" stroke-width="${n(w * 0.002)}"/>`);
    }
  }
  parts.push(`<circle cx="${n(cx)}" cy="${n(body + h * 0.4)}" r="${n(w * 0.025)}" fill="${color}"/>`);
  return svg(w, h, parts.join(""));
}

/** Domes, minarets and crescent finials along the bottom edge. */
export function skylineSvg(w: number, h: number, color: string): string {
  const base = h;
  const parts: string[] = [];
  const dome = (cx: number, r: number, y: number) =>
    `<path d="M${n(cx - r)} ${n(y)} C${n(cx - r)} ${n(y - r * 1.25)} ${n(cx - r * 0.2)} ${n(y - r * 1.35)} ${n(cx)} ${n(y - r * 1.75)} C${n(cx + r * 0.2)} ${n(y - r * 1.35)} ${n(cx + r)} ${n(y - r * 1.25)} ${n(cx + r)} ${n(y)} Z"/><rect x="${n(cx - r * 1.1)}" y="${n(y)}" width="${n(r * 2.2)}" height="${n(base - y)}"/><line x1="${n(cx)}" y1="${n(y - r * 1.75)}" x2="${n(cx)}" y2="${n(y - r * 2.1)}" stroke="${color}" stroke-width="${n(r * 0.06)}"/><circle cx="${n(cx)}" cy="${n(y - r * 2.2)}" r="${n(r * 0.09)}"/>`;
  const minaret = (cx: number, width: number, top: number) =>
    `<rect x="${n(cx - width / 2)}" y="${n(top)}" width="${n(width)}" height="${n(base - top)}"/><rect x="${n(cx - width * 0.8)}" y="${n(top + (base - top) * 0.25)}" width="${n(width * 1.6)}" height="${n(width * 0.35)}"/><rect x="${n(cx - width * 0.7)}" y="${n(top + (base - top) * 0.55)}" width="${n(width * 1.4)}" height="${n(width * 0.3)}"/><path d="M${n(cx - width * 0.6)} ${n(top)} L${n(cx)} ${n(top - width * 2.2)} L${n(cx + width * 0.6)} ${n(top)} Z"/><circle cx="${n(cx)}" cy="${n(top - width * 2.5)}" r="${n(width * 0.2)}"/>`;
  parts.push(dome(w * 0.5, w * 0.13, h * 0.62));
  parts.push(dome(w * 0.3, w * 0.07, h * 0.74));
  parts.push(dome(w * 0.7, w * 0.07, h * 0.74));
  parts.push(minaret(w * 0.14, w * 0.035, h * 0.28));
  parts.push(minaret(w * 0.86, w * 0.035, h * 0.28));
  parts.push(`<rect x="0" y="${n(h * 0.88)}" width="${n(w)}" height="${n(h * 0.12)}"/>`);
  return svg(w, h, `<g fill="${color}">${parts.join("")}</g>`);
}

/* ------------------------------ Atmosphere & party --------------------------- */

/** Watercolour wash: large soft blooms of colour behind everything. */
export function washSvg(w: number, h: number, palette: string[] = ["#f6c8cf", "#c7d2fe", "#fde68a"], seed = 5): string {
  const rand = seededRandom(seed);
  const defs = `<filter id="bloom" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${n(Math.min(w, h) * 0.08)}"/><feGaussianBlur stdDeviation="${n(Math.min(w, h) * 0.03)}"/></filter>`;
  const blobs = Array.from({ length: 6 }, (_, i) => {
    const corner = i % 4;
    const cx = (corner % 2 ? 0.85 : 0.15) * w + (rand() - 0.5) * w * 0.25;
    const cy = (corner < 2 ? 0.15 : 0.85) * h + (rand() - 0.5) * h * 0.2;
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(w * (0.25 + rand() * 0.2))}" ry="${n(h * (0.15 + rand() * 0.12))}" fill="${palette[i % palette.length]}" opacity="${n(0.35 + rand() * 0.25)}"/>`;
  }).join("");
  return svg(w, h, `<g filter="url(#bloom)">${blobs}</g>`, defs);
}

export function bokehSvg(w: number, h: number, palette: string[] = ["#fde68a", "#ffffff"], seed = 9): string {
  const rand = seededRandom(seed);
  const defs = palette.map((c, i) => `<radialGradient id="b${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.9"/><stop offset="0.6" stop-color="${c}" stop-opacity="0.35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("");
  const dots = Array.from({ length: 34 }, () => {
    const r = Math.min(w, h) * (0.012 + rand() ** 2 * 0.06);
    return `<circle cx="${n(rand() * w)}" cy="${n(rand() ** 1.4 * h)}" r="${n(r)}" fill="url(#b${Math.floor(rand() * palette.length)})"/>`;
  }).join("");
  return svg(w, h, dots, defs);
}

export function sparklesSvg(w: number, h: number, color: string, seed = 13): string {
  const rand = seededRandom(seed);
  const stars = Array.from({ length: 22 }, () => {
    const x = rand() * w;
    const y = rand() * h;
    const r = Math.min(w, h) * (0.01 + rand() * 0.025);
    return `<path d="M${n(x)} ${n(y - r)} Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)} Q${n(x)} ${n(y)} ${n(x)} ${n(y + r)} Q${n(x)} ${n(y)} ${n(x - r)} ${n(y)} Q${n(x)} ${n(y)} ${n(x)} ${n(y - r)}Z" fill="${color}" opacity="${n(0.55 + rand() * 0.45)}"/>`;
  }).join("");
  return svg(w, h, stars);
}

export function balloonsSvg(w: number, h: number, palette: string[] = ["#ec4899", "#f59e0b", "#6366f1", "#10b981", "#06b6d4"], seed = 17): string {
  const rand = seededRandom(seed);
  const defs = palette.map((c, i) => `<radialGradient id="bl${i}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="0.25" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0.95"/></radialGradient>`).join("");
  const anchor = { x: w * 0.5, y: h * 0.98 };
  const balloons = Array.from({ length: 7 }, (_, i) => {
    const rx = w * (0.13 + rand() * 0.04);
    const ry = rx * 1.2;
    const cx = w * (0.15 + (i % 4) * 0.23 + (rand() - 0.5) * 0.06);
    const cy = h * (0.18 + Math.floor(i / 4) * 0.22 + rand() * 0.06);
    const ci = i % palette.length;
    return `<path d="M${n(cx)} ${n(cy + ry)} C${n(cx + rx * 0.4)} ${n(cy + ry * 1.6)} ${n(anchor.x - rx * 0.3)} ${n(anchor.y - h * 0.2)} ${n(anchor.x)} ${n(anchor.y)}" stroke="#94a3b8" stroke-width="${n(w * 0.003)}" fill="none"/><ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#bl${ci})"/><path d="M${n(cx - rx * 0.12)} ${n(cy + ry * 1.08)} L${n(cx + rx * 0.12)} ${n(cy + ry * 1.08)} L${n(cx)} ${n(cy + ry * 0.96)}Z" fill="${palette[ci]}"/>`;
  }).join("");
  return svg(w, h, balloons, defs);
}

export function buntingSvg(w: number, h: number, palette: string[] = ["#ec4899", "#f59e0b", "#6366f1", "#10b981"]): string {
  const flags = 13;
  const sag = h * 0.35;
  const parts: string[] = [`<path d="M0 ${n(h * 0.1)} Q${n(w / 2)} ${n(h * 0.1 + sag * 2)} ${n(w)} ${n(h * 0.1)}" stroke="#64748b" stroke-width="${n(h * 0.02)}" fill="none"/>`];
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags;
    const x = t * w;
    const y = h * 0.1 + sag * 2 * (2 * t * (1 - t));
    const fw = (w / flags) * 0.8;
    parts.push(`<path d="M${n(x - fw / 2)} ${n(y)} L${n(x + fw / 2)} ${n(y)} L${n(x)} ${n(y + fw * 1.15)}Z" fill="${palette[i % palette.length]}"/>`);
  }
  return svg(w, h, parts.join(""));
}

/** Double frame with scrollwork flourishes in each corner. */
export function ornateFrameSvg(w: number, h: number, color: string): string {
  const s = Math.min(w, h);
  const a = s * 0.04;
  const b = s * 0.06;
  const t = Math.max(1.5, s * 0.004);
  const scroll = `<g fill="none" stroke="${color}" stroke-width="${n(t * 1.4)}" stroke-linecap="round"><path d="M${n(b)} ${n(b + s * 0.14)} C${n(b)} ${n(b + s * 0.04)} ${n(b + s * 0.02)} ${n(b)} ${n(b + s * 0.14)} ${n(b)}"/><path d="M${n(b + s * 0.03)} ${n(b + s * 0.09)} c${n(s * 0.03)} ${n(-s * 0.05)} ${n(s * 0.07)} ${n(-s * 0.02)} ${n(s * 0.05)} ${n(s * 0.01)} c${n(-s * 0.015)} ${n(s * 0.02)} ${n(-s * 0.035)} ${n(0)} ${n(-s * 0.025)} ${n(-s * 0.015)}"/><circle cx="${n(b + s * 0.025)}" cy="${n(b + s * 0.025)}" r="${n(s * 0.008)}" fill="${color}"/></g>`;
  const at = (tx: number, ty: number, sx: number, sy: number) => `<g transform="translate(${n(tx)} ${n(ty)}) scale(${sx} ${sy})">${scroll}</g>`;
  return svg(
    w,
    h,
    `<g fill="none" stroke="${color}"><rect x="${n(a)}" y="${n(a)}" width="${n(w - a * 2)}" height="${n(h - a * 2)}" stroke-width="${n(t * 2.2)}"/><rect x="${n(b)}" y="${n(b)}" width="${n(w - b * 2)}" height="${n(h - b * 2)}" stroke-width="${n(t)}"/></g>${at(0, 0, 1, 1)}${at(w, 0, -1, 1)}${at(0, h, 1, -1)}${at(w, h, -1, -1)}`,
  );
}

/** Rose clusters in both bottom corners and small sprays in both top corners. */
export function cornerBloomsSvg(w: number, h: number, palette?: string[], seed = 41, corners: "all" | "bottom" = "all"): string {
  const p = floralPalette(palette);
  const defs: string[] = [WATERCOLOR("wc", Math.min(w, h) * 0.008)];
  const s = Math.min(w, h) * 0.26;
  const body = [
    floralCluster(s * 0.35, h - s * 0.35, s, p, seed, defs),
    floralCluster(w - s * 0.35, h - s * 0.35, s, p, seed + 5, defs),
    ...(corners === "all" ? [floralCluster(s * 0.3, s * 0.3, s * 0.85, p, seed + 9, defs), floralCluster(w - s * 0.3, s * 0.3, s * 0.85, p, seed + 13, defs)] : []),
  ].join("");
  return svg(w, h, `<g filter="url(#wc)">${body}</g>`, defs.join(""));
}

/** One ornate lantern hanging near each side edge, at different heights. */
export function sideLanternsSvg(w: number, h: number, color: string, glass = "#fde68a"): string {
  const lw = Math.min(w * 0.07, h * 0.06);
  const lantern = (cx: number, drop: number) => {
    const top = drop;
    const bodyH = lw * 1.6;
    return `<line x1="${n(cx)}" y1="0" x2="${n(cx)}" y2="${n(top)}" stroke="${color}" stroke-width="${n(lw * 0.04)}"/>
<path d="M${n(cx - lw * 0.22)} ${n(top)} h${n(lw * 0.44)} l${n(lw * 0.14)} ${n(lw * 0.18)} h${n(-lw * 0.72)}Z" fill="${color}"/>
<path d="M${n(cx - lw * 0.36)} ${n(top + lw * 0.18)} h${n(lw * 0.72)} l${n(lw * 0.1)} ${n(bodyH * 0.62)} l${n(-lw * 0.46)} ${n(bodyH * 0.38)} l${n(-lw * 0.46)} ${n(-bodyH * 0.38)}Z" fill="${glass}" fill-opacity="0.85" stroke="${color}" stroke-width="${n(lw * 0.06)}"/>
<circle cx="${n(cx)}" cy="${n(top + lw * 0.18 + bodyH * 0.45)}" r="${n(lw * 0.5)}" fill="${glass}" opacity="0.35"/>
<path d="M${n(cx)} ${n(top + lw * 0.18)} V${n(top + lw * 0.18 + bodyH)}" stroke="${color}" stroke-width="${n(lw * 0.035)}"/>
<circle cx="${n(cx)}" cy="${n(top + lw * 0.18 + bodyH + lw * 0.12)}" r="${n(lw * 0.08)}" fill="${color}"/>`;
  };
  return svg(w, h, lantern(w * 0.06, h * 0.13) + lantern(w * 0.94, h * 0.17));
}

/* ------------------------------ Border florals -------------------------------- */

/**
 * Lush rose borders running the full height of both side edges, with
 * trailing vines and extra blooms in the top corners. The centre column
 * stays clear for text.
 */
export function floralBorderSvg(w: number, h: number, palette?: string[], seed = 51, from = 0): string {
  const p = floralPalette(palette);
  const defs: string[] = [WATERCOLOR("wc", Math.min(w, h) * 0.006)];
  const rand = seededRandom(seed);
  const s = w * 0.17;
  const parts: string[] = [];
  for (const side of [0, 1]) {
    const dir = side ? -1 : 1;
    const edge = side ? w - s * 0.2 : s * 0.2;
    const y0 = h * from;
    parts.push(`<path d="M${n(edge)} ${n(y0)} C${n(edge + dir * s * 0.6)} ${n(y0 + (h - y0) * 0.3)} ${n(edge - dir * s * 0.3)} ${n(y0 + (h - y0) * 0.65)} ${n(edge)} ${n(h)}" fill="none" stroke="${p.leaf}" stroke-width="${n(w * 0.005)}"/>`);
    // Clusters only from `from` down (e.g. 0.45 = floral pillars in the lower half).
    const stops = [0.03, 0.17, 0.32, 0.47, 0.62, 0.77, 0.92].filter((t) => t >= from);
    stops.forEach((t, i) => {
      const size = s * (0.72 + rand() * 0.42) * (i === 0 || i === stops.length - 1 ? 1.2 : 1);
      const jitter = (rand() - 0.5) * s * 0.3;
      parts.push(floralCluster(edge + dir * jitter * 0.4, h * t + jitter, size, p, seed + side * 100 + i * 7, defs));
    });
  }
  if (from === 0) {
    parts.push(floralCluster(w * 0.26, s * 0.18, s * 0.8, p, seed + 300, defs));
    parts.push(floralCluster(w * 0.74, s * 0.18, s * 0.8, p, seed + 301, defs));
  }
  return svg(w, h, `<g filter="url(#wc)">${parts.join("")}</g>`, defs.join(""));
}

function rosette(x: number, y: number, r: number, p: FloralPalette): string {
  const petals = Array.from({ length: 5 }, (_, i) => `<ellipse cx="${n(x)}" cy="${n(y - r * 0.55)}" rx="${n(r * 0.42)}" ry="${n(r * 0.6)}" transform="rotate(${i * 72} ${n(x)} ${n(y)})"/>`).join("");
  return `<g fill="${p.light}" stroke="${p.deep}" stroke-opacity="0.35" stroke-width="${n(r * 0.06)}">${petals}</g><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.28)}" fill="${p.deep}"/>`;
}

/** Point on a cubic Bézier. */
function cubic(t: number, a: number, b: number, c: number, d: number) {
  const m = 1 - t;
  return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
}

/** Samples the pointed-arch centreline as evenly spaced points (bottom-left, over the apex, to bottom-right). */
export function archPoints(w: number, h: number, inset: number, spacing: number): Array<[number, number]> {
  const l = inset;
  const r = w - inset;
  const b = h - inset;
  const top = inset;
  const springY = top + (r - l) * 0.62;
  const mid = w / 2;
  const k = (r - l) * 0.5;
  const dense: Array<[number, number]> = [];
  for (let y = b; y > springY; y -= 2) dense.push([l, y]);
  const curves = [
    [l, springY, l, springY - k * 0.62, mid - k * 0.42, top + k * 0.22, mid, top],
    [mid, top, mid + k * 0.42, top + k * 0.22, r, springY - k * 0.62, r, springY],
  ];
  for (const c of curves) for (let t = 0; t <= 1; t += 0.005) dense.push([cubic(t, c[0]!, c[2]!, c[4]!, c[6]!), cubic(t, c[1]!, c[3]!, c[5]!, c[7]!)]);
  for (let y = springY; y <= b; y += 2) dense.push([r, y]);
  const out: Array<[number, number]> = [];
  let acc = spacing;
  for (let i = 1; i < dense.length; i++) {
    const [x0, y0] = dense[i - 1]!;
    const [x1, y1] = dense[i]!;
    acc += Math.hypot(x1 - x0, y1 - y0);
    if (acc >= spacing) {
      out.push([x1, y1]);
      acc = 0;
    }
  }
  return out;
}

/** A broad arch band strewn with small rosettes and leaves, like a carved, flowered mihrab. */
export function archBandSvg(w: number, h: number, color: string, palette?: string[], seed = 61): string {
  const p = floralPalette(palette);
  const rand = seededRandom(seed);
  const s = Math.min(w, h);
  const outer = s * 0.02;
  const band = s * 0.07;
  const outerPath = archPath(w, h, outer);
  const innerPath = archPath(w, h, outer + band);
  const bandShape = `<path d="${outerPath} ${innerPath}" fill="${p.light}" fill-opacity="0.35" fill-rule="evenodd"/>`;
  const rims = `<g fill="none" stroke="${color}"><path d="${outerPath}" stroke-width="${n(s * 0.006)}"/><path d="${innerPath}" stroke-width="${n(s * 0.004)}"/></g>`;
  const flowers = archPoints(w, h, outer + band / 2, band * 0.62)
    .map(([x, y], i) => {
      const r = band * (0.24 + rand() * 0.1);
      return i % 2
        ? rosette(x, y, r, p)
        : `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(band * 0.16)}" ry="${n(band * 0.08)}" fill="${p.leaf}" transform="rotate(${n(rand() * 180)} ${n(x)} ${n(y)})"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(band * 0.06)}" fill="${color}"/>`;
    })
    .join("");
  return svg(w, h, `${bandShape}${rims}${flowers}`);
}

/** Pillar candles and a glowing floor lantern in both bottom corners. */
export function floorCandlesSvg(w: number, h: number, color: string, glow = "#fde68a"): string {
  const u = Math.min(w, h) / 100;
  const defs = `<radialGradient id="glow"><stop offset="0" stop-color="${glow}" stop-opacity="0.85"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`;
  const candle = (x: number, height: number) => {
    const cw = 4.2 * u;
    const top = h - height;
    return `<circle cx="${n(x)}" cy="${n(top - 1.8 * u)}" r="${n(6 * u)}" fill="url(#glow)"/><rect x="${n(x - cw / 2)}" y="${n(top)}" width="${n(cw)}" height="${n(height)}" rx="${n(cw * 0.25)}" fill="#fbf3e4" stroke="${color}" stroke-opacity="0.4" stroke-width="${n(0.25 * u)}"/><rect x="${n(x - cw / 2)}" y="${n(h - 1.2 * u)}" width="${n(cw)}" height="${n(1.2 * u)}" fill="${color}"/><path d="M${n(x)} ${n(top - 3.2 * u)} q${n(1.1 * u)} ${n(1.8 * u)} 0 ${n(2.8 * u)} q${n(-1.1 * u)} -1 0 ${n(-2.8 * u)}Z" fill="#f59e0b"/>`;
  };
  const lantern = (x: number) => {
    const lw = 9 * u;
    const lh = 14 * u;
    const top = h - lh;
    return `<circle cx="${n(x)}" cy="${n(top + lh * 0.55)}" r="${n(lw * 0.9)}" fill="url(#glow)"/><path d="M${n(x - lw / 2)} ${n(h)} V${n(top + lw * 0.45)} Q${n(x)} ${n(top - lw * 0.2)} ${n(x + lw / 2)} ${n(top + lw * 0.45)} V${n(h)} Z" fill="${glow}" fill-opacity="0.55" stroke="${color}" stroke-width="${n(0.5 * u)}"/><path d="M${n(x)} ${n(top - lw * 0.02)} V${n(h)} M${n(x - lw / 2)} ${n(top + lh * 0.55)} H${n(x + lw / 2)}" stroke="${color}" stroke-width="${n(0.3 * u)}"/><circle cx="${n(x)}" cy="${n(top - lw * 0.12)}" r="${n(0.9 * u)}" fill="${color}"/><path d="M${n(x)} ${n(top + lh * 0.62)} q${n(0.9 * u)} ${n(1.4 * u)} 0 ${n(2.2 * u)} q${n(-0.9 * u)} -0.8 0 ${n(-2.2 * u)}Z" fill="#f59e0b"/>`;
  };
  const group = (x0: number, dir: number) => lantern(x0 + dir * 7 * u) + candle(x0 + dir * 16 * u, 13 * u) + candle(x0 + dir * 21.5 * u, 9 * u) + candle(x0 + dir * 26.5 * u, 6.5 * u);
  return svg(w, h, group(0, 1) + group(w, -1), defs);
}
