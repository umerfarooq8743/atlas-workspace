/* Pure image helpers (geometry and file formats) so they can be unit tested. */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Largest centred rectangle with the given aspect ratio (w/h) inside an image. */
export function centeredCrop(imgW: number, imgH: number, aspect: number | null): Rect {
  if (!aspect || aspect <= 0) return { x: 0, y: 0, width: imgW, height: imgH };
  let width = imgW;
  let height = Math.round(imgW / aspect);
  if (height > imgH) {
    height = imgH;
    width = Math.round(imgH * aspect);
  }
  return { x: Math.round((imgW - width) / 2), y: Math.round((imgH - height) / 2), width, height };
}

/** Clamps a crop rectangle so it stays inside the image and at least 1px. */
export function clampCrop(r: Rect, imgW: number, imgH: number): Rect {
  const width = Math.max(1, Math.min(Math.round(r.width), imgW));
  const height = Math.max(1, Math.min(Math.round(r.height), imgH));
  const x = Math.max(0, Math.min(Math.round(r.x), imgW - width));
  const y = Math.max(0, Math.min(Math.round(r.y), imgH - height));
  return { x, y, width, height };
}

/** Resizes a crop around its centre to a new aspect ratio, keeping it inside the image. */
export function applyAspect(r: Rect, aspect: number | null, imgW: number, imgH: number): Rect {
  if (!aspect) return clampCrop(r, imgW, imgH);
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  let width = r.width;
  let height = width / aspect;
  if (height > imgH) {
    height = imgH;
    width = height * aspect;
  }
  if (width > imgW) {
    width = imgW;
    height = width / aspect;
  }
  return clampCrop({ x: cx - width / 2, y: cy - height / 2, width, height }, imgW, imgH);
}

/** ICO container that embeds PNG images (supported by all modern browsers). */
export function buildIco(images: Array<{ size: number; data: Uint8Array }>): Uint8Array {
  const headerSize = 6 + 16 * images.length;
  const total = headerSize + images.reduce((s, i) => s + i.data.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);
  let offset = headerSize;
  images.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    view.setUint8(e, size >= 256 ? 0 : size);
    view.setUint8(e + 1, size >= 256 ? 0 : size);
    view.setUint8(e + 2, 0);
    view.setUint8(e + 3, 0);
    view.setUint16(e + 4, 1, true);
    view.setUint16(e + 6, 32, true);
    view.setUint32(e + 8, data.length, true);
    view.setUint32(e + 12, offset, true);
    out.set(data, offset);
    offset += data.length;
  });
  return out;
}

/** Reads the image count and sizes back from an ICO header (for verification). */
export function readIcoHeader(bytes: Uint8Array): Array<{ size: number; length: number; offset: number }> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0, true) !== 0 || view.getUint16(2, true) !== 1) throw new Error("Not an ICO file");
  const n = view.getUint16(4, true);
  return Array.from({ length: n }, (_, i) => {
    const e = 6 + i * 16;
    const s = view.getUint8(e);
    return { size: s === 0 ? 256 : s, length: view.getUint32(e + 8, true), offset: view.getUint32(e + 12, true) };
  });
}

export const FAVICON_SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512] as const;

/** HTML snippet that references generated favicons. */
export function faviconHtml(name: string): string {
  return [
    `<link rel="icon" href="/favicon.ico" sizes="any">`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<link rel="manifest" href="/site.webmanifest">`,
    `<!-- site.webmanifest: { "name": "${name.replace(/"/g, '\\"')}", "icons": [{ "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" }, { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }] } -->`,
  ].join("\n");
}

/** Compression summary: positive `savedPercent` means the output is smaller. */
export function compressionSummary(before: number, after: number): { savedBytes: number; savedPercent: number; larger: boolean } {
  const savedBytes = before - after;
  return { savedBytes, savedPercent: before > 0 ? Math.round((savedBytes / before) * 1000) / 10 : 0, larger: after > before };
}

/** Parses width/height from an SVG's attributes or viewBox, with a fallback. */
export function svgIntrinsicSize(svg: string, fallback = 512): { width: number; height: number } {
  const attr = (name: string) => {
    const m = new RegExp(`<svg[^>]*\\s${name}=["']([\\d.]+)(px)?["']`, "i").exec(svg);
    return m ? Number(m[1]) : null;
  };
  const w = attr("width");
  const h = attr("height");
  if (w && h) return { width: w, height: h };
  const vb = /<svg[^>]*\sviewBox=["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(svg);
  if (vb) {
    const vw = Number(vb[1]);
    const vh = Number(vb[2]);
    if (w) return { width: w, height: (w * vh) / vw };
    if (h) return { width: (h * vw) / vh, height: h };
    return { width: vw, height: vh };
  }
  return { width: w ?? fallback, height: h ?? fallback };
}

/** Social image sizes reference (commonly published recommendations; platforms change them). */
export const SOCIAL_SIZES: Array<{ platform: string; items: Array<{ name: string; width: number; height: number; preset?: string; note?: string }> }> = [
  {
    platform: "LinkedIn",
    items: [
      { name: "Profile banner", width: 1584, height: 396, preset: "linkedin-profile", note: "Photo covers the lower left" },
      { name: "Company cover", width: 1128, height: 191, preset: "linkedin-company" },
      { name: "Shared image post", width: 1200, height: 627 },
    ],
  },
  {
    platform: "YouTube",
    items: [
      { name: "Channel banner", width: 2560, height: 1440, preset: "youtube-banner", note: "Safe area 1546 × 423" },
      { name: "Thumbnail", width: 1280, height: 720, preset: "youtube-thumbnail" },
    ],
  },
  {
    platform: "X / Twitter",
    items: [
      { name: "Header", width: 1500, height: 500, preset: "x-header" },
      { name: "In-feed image", width: 1600, height: 900 },
    ],
  },
  {
    platform: "Facebook",
    items: [
      { name: "Page cover", width: 1640, height: 624, preset: "facebook-cover" },
      { name: "Event cover", width: 1920, height: 1005 },
    ],
  },
  {
    platform: "Instagram",
    items: [
      { name: "Square post", width: 1080, height: 1080, preset: "instagram-post" },
      { name: "Portrait post", width: 1080, height: 1350, preset: "instagram-portrait" },
      { name: "Story / Reel", width: 1080, height: 1920, preset: "instagram-story", note: "Keep text out of the top and bottom 250px" },
    ],
  },
  {
    platform: "Web",
    items: [
      { name: "Open Graph link preview", width: 1200, height: 630, preset: "og-image" },
      { name: "Website hero", width: 1920, height: 640, preset: "website-hero" },
      { name: "Favicon (source)", width: 512, height: 512 },
    ],
  },
];

export function aspectLabel(w: number, h: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(w, h);
  const a = w / g;
  const b = h / g;
  return a <= 32 && b <= 32 ? `${a}:${b}` : `${(w / h).toFixed(2)}:1`;
}
