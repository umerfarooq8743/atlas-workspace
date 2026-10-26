import { loadAssetImage } from "../services/assets";
import type { BannerDesign } from "../schemas/banner";
import { loadDesignFonts, renderDesign, type ImageSource } from "./render";

export type BannerExportFormat = "image/png" | "image/jpeg" | "image/webp";

/** Browsers cap canvas area; stay well inside common limits. */
export const MAX_EXPORT_PIXELS = 16_000_000;

export function exportScaleLimit(width: number, height: number): number {
  return Math.max(0.1, Math.sqrt(MAX_EXPORT_PIXELS / (width * height)));
}

export async function loadDesignImages(design: Pick<BannerDesign, "elements">): Promise<Map<string, ImageSource | null>> {
  const ids = [...new Set(design.elements.filter((e) => e.type === "image").map((e) => (e as { assetId: string }).assetId))];
  const entries = await Promise.all(ids.map(async (id) => [id, await loadAssetImage(id)] as const));
  return new Map(entries);
}

/** Renders the design at `scale` into a new canvas (fonts and images loaded first). */
export async function renderDesignToCanvas(design: BannerDesign, scale = 1, matte?: string): Promise<HTMLCanvasElement> {
  const safeScale = Math.min(scale, exportScaleLimit(design.width, design.height));
  await loadDesignFonts(design);
  const images = await loadDesignImages(design);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(design.width * safeScale);
  canvas.height = Math.round(design.height * safeScale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  renderDesign(ctx, design, { scale: safeScale, images, skipHidden: true, matte });
  return canvas;
}

export async function exportDesign(design: BannerDesign, format: BannerExportFormat, scale: number, quality = 0.92): Promise<Blob> {
  const canvas = await renderDesignToCanvas(design, scale, format === "image/jpeg" ? "#ffffff" : undefined);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Your browser could not encode this image format."))), format, format === "image/png" ? undefined : quality),
  );
}

/** Small JPEG preview stored with the design for library cards. */
export async function createThumbnail(design: BannerDesign, maxWidth = 360): Promise<string> {
  const scale = Math.min(1, maxWidth / design.width, 240 / design.height);
  const canvas = await renderDesignToCanvas(design, scale, "#ffffff");
  return canvas.toDataURL("image/jpeg", 0.72);
}
