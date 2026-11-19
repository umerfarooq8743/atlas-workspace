/*
 * Ornaments for certificates, menus, posters and social posts: guilloché
 * security borders, a gold seal, laurel wreaths, ribbons, a tech badge,
 * corporate bands, circuit traces, halftone dots, an offer burst, organic
 * blobs, stripes, a chalkboard texture and geometric corners. Original,
 * procedural SVG (deterministic, seeded), rasterised into editable layers.
 */

const n = (v: number) => Math.round(v * 100) / 100;

function svg(w: number, h: number, body: string, defs = ""): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}"><defs>${defs}</defs>${body}</svg>`;
}

function rng(seed: number) {
  let s = Math.abs(Math.round(seed)) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* -------------------------------- Certificates ------------------------------- */

/** Interlaced sine waves running round a frame, like banknote and diploma borders. */
export function guillocheSvg(w: number, h: number, color: string, color2 = color): string {
  const s = Math.min(w, h);
  const band = s * 0.055;
  const inset = s * 0.03;
  const mid = inset + band / 2;
  const amp = band * 0.38;
  const period = band * 0.9;
  const step = period / 10;
  const waves: string[] = [];
  // Perimeter walk along the band's centreline: top → right → bottom → left.
  const sides: Array<[number, number, number, number]> = [
    [mid, mid, w - mid, mid],
    [w - mid, mid, w - mid, h - mid],
    [w - mid, h - mid, mid, h - mid],
    [mid, h - mid, mid, mid],
  ];
  for (let k = 0; k < 6; k++) {
    const phase = (k / 6) * Math.PI * 2;
    const pts: string[] = [];
    let travelled = 0;
    for (const [x0, y0, x1, y1] of sides) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const ux = (x1 - x0) / len;
      const uy = (y1 - y0) / len;
      // Normal points into the frame band.
      const nx = -uy;
      const ny = ux;
      for (let d = 0; d <= len; d += step) {
        const off = amp * Math.sin(((travelled + d) / period) * Math.PI * 2 + phase);
        pts.push(`${n(x0 + ux * d + nx * off)},${n(y0 + uy * d + ny * off)}`);
      }
      travelled += len;
    }
    waves.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${k % 2 ? color2 : color}" stroke-width="${n(s * 0.0016)}" stroke-opacity="0.85"/>`);
  }
  const t = Math.max(1.5, s * 0.0025);
  const frames = `<g fill="none" stroke="${color}"><rect x="${n(inset)}" y="${n(inset)}" width="${n(w - inset * 2)}" height="${n(h - inset * 2)}" stroke-width="${n(t * 1.6)}"/><rect x="${n(inset + band)}" y="${n(inset + band)}" width="${n(w - (inset + band) * 2)}" height="${n(h - (inset + band) * 2)}" stroke-width="${n(t)}"/><rect x="${n(inset + band + s * 0.01)}" y="${n(inset + band + s * 0.01)}" width="${n(w - (inset + band + s * 0.01) * 2)}" height="${n(h - (inset + band + s * 0.01) * 2)}" stroke-width="${n(t * 0.5)}"/></g>`;
  const rosette = (cx: number, cy: number) =>
    `<g fill="none" stroke="${color}" stroke-width="${n(s * 0.0014)}">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(band * 0.62)}" ry="${n(band * 0.22)}" transform="rotate(${i * 15} ${n(cx)} ${n(cy)})"/>`).join("")}</g><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(band * 0.12)}" fill="${color}"/>`;
  return svg(w, h, `${frames}${waves.join("")}${rosette(mid, mid)}${rosette(w - mid, mid)}${rosette(mid, h - mid)}${rosette(w - mid, h - mid)}`);
}

/** Gold starburst seal with two ribbon tails. */
export function sealSvg(w: number, h: number, color: string, ribbon = "#9f1239"): string {
  const size = Math.min(w, h * 0.78);
  const cx = w / 2;
  const cy = size / 2 + h * 0.02;
  const R = size * 0.46;
  const points = Array.from({ length: 64 }, (_, i) => {
    const r = i % 2 ? R * 0.9 : R;
    const a = (Math.PI * 2 * i) / 64;
    return `${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}`;
  }).join(" ");
  const defs = `<radialGradient id="gold" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff4cc"/><stop offset="0.45" stop-color="${color}"/><stop offset="1" stop-color="#7a5a22"/></radialGradient><linearGradient id="rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ribbon}"/><stop offset="0.5" stop-color="${ribbon}" stop-opacity="0.8"/><stop offset="1" stop-color="${ribbon}"/></linearGradient>`;
  const tail = (dir: number) => {
    const x = cx + dir * R * 0.35;
    return `<path d="M${n(x - R * 0.22)} ${n(cy + R * 0.5)} L${n(x + R * 0.22)} ${n(cy + R * 0.5)} L${n(x + R * 0.26 + dir * R * 0.2)} ${n(h * 0.98)} L${n(x + dir * R * 0.1)} ${n(h * 0.9)} L${n(x - R * 0.18 + dir * R * 0.2)} ${n(h * 0.98)} Z" fill="url(#rib)"/>`;
  };
  const dots = Array.from({ length: 40 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 40;
    return `<circle cx="${n(cx + Math.cos(a) * R * 0.74)}" cy="${n(cy + Math.sin(a) * R * 0.74)}" r="${n(R * 0.022)}" fill="#7a5a22" opacity="0.6"/>`;
  }).join("");
  const star = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? R * 0.14 : R * 0.32;
    const a = -Math.PI / 2 + (Math.PI * i) / 5;
    return `${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}`;
  }).join(" ");
  return svg(w, h, `${tail(-1)}${tail(1)}<polygon points="${points}" fill="url(#gold)"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.82)}" fill="none" stroke="#7a5a22" stroke-opacity="0.5" stroke-width="${n(R * 0.02)}"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.64)}" fill="url(#gold)" stroke="#fff4cc" stroke-opacity="0.6" stroke-width="${n(R * 0.03)}"/>${dots}<polygon points="${star}" fill="#fff4cc" opacity="0.85"/>`, defs);
}

/** Two laurel branches meeting at the bottom, curving up both sides of a circle. */
export function laurelSvg(w: number, h: number, color: string): string {
  const R = Math.min(w / 2, h / 2) * 0.92;
  const cx = w / 2;
  const bottom = h * 0.97;
  const cy = bottom - R;
  const thetaMax = Math.PI * 0.82;
  const parts: string[] = [];
  for (const side of [-1, 1]) {
    // Stem: arc from the bottom point up the side.
    const ex = cx + side * R * Math.sin(thetaMax);
    const ey = cy + R * Math.cos(thetaMax);
    parts.push(`<path d="M${n(cx)} ${n(bottom)} A${n(R)} ${n(R)} 0 0 ${side > 0 ? 0 : 1} ${n(ex)} ${n(ey)}" fill="none" stroke="${color}" stroke-width="${n(R * 0.022)}"/>`);
    for (let i = 0; i < 13; i++) {
      const t = 0.1 + (i / 12) * 0.9;
      const th = t * thetaMax;
      const x = cx + side * R * Math.sin(th);
      const y = cy + R * Math.cos(th);
      // Tangent direction of travel along the stem.
      const deg = (Math.atan2(-Math.sin(th), side * Math.cos(th)) * 180) / Math.PI;
      const size = R * 0.12 * (1 - t * 0.4);
      for (const d of [-1, 1]) parts.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(size)}" ry="${n(size * 0.38)}" transform="rotate(${n(deg + d * 38)} ${n(x)} ${n(y)}) translate(${n(size * 0.75)} 0)" fill="${color}"/>`);
    }
  }
  return svg(w, h, parts.join(""));
}

/** A folded ribbon banner (text sits on it as its own layer). */
export function ribbonSvg(w: number, h: number, color: string, shade = "#000000"): string {
  const tail = w * 0.08;
  const fold = h * 0.25;
  const body = `<path d="M${n(tail)} 0 H${n(w - tail)} V${n(h - fold)} H${n(tail)} Z" fill="${color}"/>`;
  const ends = `<path d="M0 ${n(fold)} H${n(tail * 1.6)} V${n(h)} H0 L${n(tail * 0.6)} ${n((fold + h) / 2)} Z" fill="${color}"/><path d="M${n(w)} ${n(fold)} H${n(w - tail * 1.6)} V${n(h)} H${n(w)} L${n(w - tail * 0.6)} ${n((fold + h) / 2)} Z" fill="${color}"/>`;
  const folds = `<path d="M${n(tail)} ${n(h - fold)} L${n(tail * 1.6)} ${n(h)} V${n(h - fold)} Z" fill="${shade}" opacity="0.35"/><path d="M${n(w - tail)} ${n(h - fold)} L${n(w - tail * 1.6)} ${n(h)} V${n(h - fold)} Z" fill="${shade}" opacity="0.35"/>`;
  return svg(w, h, ends + folds + body);
}

/** Hexagonal tech-certification badge with a check mark and stars. */
export function badgeSvg(w: number, h: number, color: string, color2 = "#ffffff"): string {
  const s = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  const hex = (r: number) => Array.from({ length: 6 }, (_, i) => `${n(cx + Math.cos(-Math.PI / 2 + (i * Math.PI) / 3) * r)},${n(cy + Math.sin(-Math.PI / 2 + (i * Math.PI) / 3) * r)}`).join(" ");
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0.75"/></linearGradient>`;
  const check = `<path d="M${n(cx - s * 0.14)} ${n(cy)} L${n(cx - s * 0.03)} ${n(cy + s * 0.11)} L${n(cx + s * 0.16)} ${n(cy - s * 0.1)}" fill="none" stroke="${color2}" stroke-width="${n(s * 0.06)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const stars = [-1, 0, 1]
    .map((i) => {
      const x = cx + i * s * 0.09;
      const y = cy + s * 0.27;
      const r = s * 0.03;
      return `<polygon points="${Array.from({ length: 10 }, (_, k) => `${n(x + Math.cos(-Math.PI / 2 + (k * Math.PI) / 5) * (k % 2 ? r * 0.45 : r))},${n(y + Math.sin(-Math.PI / 2 + (k * Math.PI) / 5) * (k % 2 ? r * 0.45 : r))}`).join(" ")}" fill="${color2}"/>`;
    })
    .join("");
  return svg(w, h, `<polygon points="${hex(s * 0.48)}" fill="url(#bg)"/><polygon points="${hex(s * 0.41)}" fill="none" stroke="${color2}" stroke-opacity="0.7" stroke-width="${n(s * 0.012)}"/>${check}${stars}`, defs);
}

/** Angled colour bands down the left edge, for modern corporate certificates. */
export function techBandsSvg(w: number, h: number, color: string, color2 = color): string {
  const a = w * 0.16;
  return svg(w, h, `<path d="M0 0 H${n(a)} L${n(a * 0.55)} ${n(h)} H0 Z" fill="${color}"/><path d="M${n(a * 1.05)} 0 H${n(a * 1.22)} L${n(a * 0.77)} ${n(h)} H${n(a * 0.6)} Z" fill="${color2}"/><path d="M${n(a * 1.3)} 0 H${n(a * 1.36)} L${n(a * 0.91)} ${n(h)} H${n(a * 0.85)} Z" fill="${color}" opacity="0.5"/>`);
}

/** Circuit-board traces with nodes, fading out towards the centre. */
export function circuitSvg(w: number, h: number, color: string, seed = 7): string {
  const r = rng(seed);
  const s = Math.min(w, h);
  const paths: string[] = [];
  for (let i = 0; i < 18; i++) {
    let x = w - r() * w * 0.32;
    let y = r() * h;
    let d = `M${n(x)} ${n(y)}`;
    for (let k = 0; k < 4; k++) {
      if (k % 2) x -= s * (0.03 + r() * 0.08);
      else y += (r() - 0.5) * s * 0.16;
      d += ` L${n(x)} ${n(y)}`;
    }
    paths.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(s * 0.003)}" opacity="${n(0.25 + r() * 0.5)}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(s * 0.007)}" fill="${color}" opacity="0.8"/>`);
  }
  return svg(w, h, paths.join(""));
}

/** Triangles in opposite corners. */
export function cornerGeoSvg(w: number, h: number, color: string, color2 = color): string {
  const a = Math.min(w, h) * 0.32;
  return svg(w, h, `<path d="M0 0 H${n(a)} L0 ${n(a)} Z" fill="${color}"/><path d="M0 0 H${n(a * 0.62)} L0 ${n(a * 0.62)} Z" fill="${color2}"/><path d="M${n(w)} ${n(h)} H${n(w - a)} L${n(w)} ${n(h - a)} Z" fill="${color}"/><path d="M${n(w)} ${n(h)} H${n(w - a * 0.62)} L${n(w)} ${n(h - a * 0.62)} Z" fill="${color2}"/>`);
}

/* ----------------------------- Posters and posts ----------------------------- */

/** Halftone dots that shrink along the diagonal (pop-art corner). */
export function halftoneSvg(w: number, h: number, color: string): string {
  const s = Math.min(w, h);
  const step = s * 0.035;
  const dots: string[] = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const t = 1 - (x / w + y / h) / 1.2;
      if (t <= 0.05) continue;
      dots.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(step * 0.45 * t)}"/>`);
    }
  }
  return svg(w, h, `<g fill="${color}">${dots.join("")}</g>`);
}

/** Jagged starburst sticker for prices and offers. */
export function burstSvg(w: number, h: number, color: string, color2 = "#ffffff"): string {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.48;
  const pts = Array.from({ length: 40 }, (_, i) => {
    const r = i % 2 ? R * 0.86 : R;
    const a = (Math.PI * 2 * i) / 40;
    return `${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}`;
  }).join(" ");
  return svg(w, h, `<polygon points="${pts}" fill="${color}"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.74)}" fill="none" stroke="${color2}" stroke-width="${n(R * 0.025)}" stroke-dasharray="${n(R * 0.06)} ${n(R * 0.04)}"/>`);
}

/** Soft organic blobs (two or three overlapping). */
export function blobsSvg(w: number, h: number, palette: string[] = ["#f472b6", "#818cf8", "#fbbf24"], seed = 3): string {
  const r = rng(seed);
  const blob = (cx: number, cy: number, rad: number, fill: string) => {
    const k = 8;
    const pts = Array.from({ length: k }, (_, i) => {
      const a = (Math.PI * 2 * i) / k;
      const rr = rad * (0.78 + r() * 0.4);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as const;
    });
    let d = "";
    for (let i = 0; i < k; i++) {
      const p0 = pts[i]!;
      const p1 = pts[(i + 1) % k]!;
      const mx = (p0[0] + p1[0]) / 2;
      const my = (p0[1] + p1[1]) / 2;
      d += i === 0 ? `M${n(mx)} ${n(my)}` : "";
      const next = pts[(i + 1) % k]!;
      const after = pts[(i + 2) % k]!;
      d += ` Q${n(next[0])} ${n(next[1])} ${n((next[0] + after[0]) / 2)} ${n((next[1] + after[1]) / 2)}`;
    }
    return `<path d="${d} Z" fill="${fill}"/>`;
  };
  const s = Math.min(w, h);
  return svg(w, h, `${blob(w * 0.88, h * 0.1, s * 0.34, palette[0]!)}${blob(w * 0.08, h * 0.92, s * 0.3, palette[1] ?? palette[0]!)}${blob(w * 0.95, h * 0.78, s * 0.14, palette[2] ?? palette[0]!)}`);
}

/** Diagonal stripes across a band. */
export function stripesSvg(w: number, h: number, color: string): string {
  const step = Math.min(w, h) * 0.05;
  const lines: string[] = [];
  for (let x = -h; x < w; x += step * 2) lines.push(`<path d="M${n(x)} ${n(h)} L${n(x + h)} 0 L${n(x + h + step)} 0 L${n(x + step)} ${n(h)} Z"/>`);
  return svg(w, h, `<g fill="${color}">${lines.join("")}</g>`);
}

/** Chalk dust and smudges over a dark board (the board colour is the card background). */
export function chalkSvg(w: number, h: number, seed = 2): string {
  const defs = `<filter id="chalk" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.09 0"/></filter><filter id="smudge"><feGaussianBlur stdDeviation="${n(Math.min(w, h) * 0.04)}"/></filter>`;
  return svg(w, h, `<rect width="100%" height="100%" filter="url(#chalk)"/><ellipse cx="${n(w * 0.3)}" cy="${n(h * 0.25)}" rx="${n(w * 0.25)}" ry="${n(h * 0.08)}" fill="#ffffff" opacity="0.05" filter="url(#smudge)"/><ellipse cx="${n(w * 0.7)}" cy="${n(h * 0.7)}" rx="${n(w * 0.3)}" ry="${n(h * 0.1)}" fill="#ffffff" opacity="0.04" filter="url(#smudge)"/>`, defs);
}

/** Even dot grid texture. */
export function dotGridSvg(w: number, h: number, color: string): string {
  const step = Math.min(w, h) * 0.04;
  const defs = `<pattern id="dg" width="${n(step)}" height="${n(step)}" patternUnits="userSpaceOnUse"><circle cx="${n(step / 2)}" cy="${n(step / 2)}" r="${n(step * 0.09)}" fill="${color}"/></pattern>`;
  return svg(w, h, `<rect width="100%" height="100%" fill="url(#dg)"/>`, defs);
}
