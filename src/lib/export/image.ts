/* Client-side image helpers built on canvas. No uploads. */

export type RasterFormat = "image/png" | "image/jpeg" | "image/webp";

export const RASTER_FORMATS: Array<{ value: RasterFormat; label: string; ext: string; lossy: boolean }> = [
  { value: "image/png", label: "PNG", ext: "png", lossy: false },
  { value: "image/jpeg", label: "JPEG", ext: "jpg", lossy: true },
  { value: "image/webp", label: "WebP", ext: "webp", lossy: true },
];

export async function loadImage(source: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(source);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
    return img;
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("This file couldn't be decoded as an image. It may be corrupt or in an unsupported format (e.g. HEIC).");
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: RasterFormat, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The browser could not encode this image."))), type, quality);
  });
}

let webpSupport: boolean | null = null;
export function supportsWebpEncoding(): boolean {
  if (webpSupport !== null) return webpSupport;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    webpSupport = c.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    webpSupport = false;
  }
  return webpSupport;
}

/** Draws an image into a new canvas at the given size with high-quality smoothing. */
export function renderToCanvas(img: CanvasImageSource, width: number, height: number, background?: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Fits (w, h) inside (maxW, maxH) keeping the aspect ratio.
 * Used by the resizer and the banner studio.
 */
export function fitWithin(w: number, h: number, maxW: number, maxH: number): { width: number; height: number } {
  if (w <= 0 || h <= 0) return { width: 0, height: 0 };
  const scale = Math.min(maxW / w, maxH / h);
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

export function replaceExtension(name: string, ext: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "image";
  return `${base}.${ext}`;
}

/** Simple k-means colour quantisation over a downsampled image. */
export function extractPalette(data: Uint8ClampedArray, count: number, seed = 1): Array<{ hex: string; share: number }> {
  const pixels: Array<[number, number, number]> = [];
  for (let i = 0; i < data.length; i += 4) {
    if ((data[i + 3] ?? 0) < 128) continue;
    pixels.push([data[i]!, data[i + 1]!, data[i + 2]!]);
  }
  if (!pixels.length) return [];
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  let centroids = Array.from({ length: Math.min(count, pixels.length) }, () => [...pixels[Math.floor(rand() * pixels.length)]!] as [number, number, number]);
  const assign = new Array<number>(pixels.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    pixels.forEach((p, i) => {
      let best = 0;
      let bestD = Infinity;
      centroids.forEach((c, ci) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = ci;
        }
      });
      assign[i] = best;
    });
    const sums = centroids.map(() => [0, 0, 0, 0]);
    pixels.forEach((p, i) => {
      const acc = sums[assign[i]!]!;
      acc[0]! += p[0];
      acc[1]! += p[1];
      acc[2]! += p[2];
      acc[3]! += 1;
    });
    centroids = centroids.map((c, ci) => {
      const acc = sums[ci]!;
      return acc[3] ? [acc[0]! / acc[3]!, acc[1]! / acc[3]!, acc[2]! / acc[3]!] : c;
    });
  }
  const counts = centroids.map((_, ci) => assign.filter((a) => a === ci).length);
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return centroids
    .map((c, ci) => ({ hex: `#${hex(c[0])}${hex(c[1])}${hex(c[2])}`, share: counts[ci]! / pixels.length }))
    .filter((c) => c.share > 0)
    .sort((a, b) => b.share - a.share);
}
