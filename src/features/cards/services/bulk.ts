import { presetFor } from "@/config/banner-presets";
import { renderDesign } from "@/features/banners/canvas/render";
import { sequenceIds, type CardContent } from "../domain/content";
import { MM_TO_PT } from "../domain/imposition";
import type { CardTemplate } from "../templates";
import { assetFactories, buildMeasured, previewImages, qrPayload, qrPng } from "./build";

/*
 * Bulk certificates: one template, many recipients → one multi-page PDF.
 * Ornaments and the logo are rasterised once and reused; each page gets
 * its own recipient name, sequential certificate ID and verification QR.
 * Pages are JPEG (high quality) to keep a 100-page file a sensible size.
 * Runs entirely in the browser; supports progress and cancellation.
 */

export const MAX_BULK = 300;

export interface BulkOptions {
  presetId?: string;
  photo?: Blob | null;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

/** Per-recipient content: the name, a sequential ID and the matching verification link. */
export function contentFor(base: CardContent, names: string[]): CardContent[] {
  const ids = sequenceIds(base.certificate.certificateId, names.length);
  return names.map((recipient, i) => ({ ...base, certificate: { ...base.certificate, recipient, certificateId: ids[i]! } }));
}

async function decode(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function bulkCertificatesPdf(template: CardTemplate, base: CardContent, names: string[], options: BulkOptions = {}): Promise<Uint8Array> {
  if (!names.length) throw new Error("Add at least one name.");
  if (names.length > MAX_BULK) throw new Error(`Up to ${MAX_BULK} certificates at a time.`);
  const preset = presetFor(options.presetId ?? template.presetId);
  if (!preset) throw new Error("Unknown certificate size.");
  const size = { width: preset.width, height: preset.height };
  const pageW = (preset.print?.widthMm ?? (preset.width / 300) * 25.4) * MM_TO_PT;
  const pageH = (preset.print?.heightMm ?? (preset.height / 300) * 25.4) * MM_TO_PT;

  // Shared layers once (no QR here; it differs per page).
  const shared = await previewImages(template, size, { ...base, qr: false }, 0.5, options.photo ?? null);
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${base.certificate.title} ${base.certificate.subtitle}`.trim());
  pdf.setCreator("Toolnest Certificate Studio");

  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");

  const pages = contentFor(base, names);
  for (const [i, content] of pages.entries()) {
    if (options.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const images = new Map(shared.images);
    let qrId: string | null = null;
    const payload = qrPayload(template, content);
    if (payload) {
      qrId = "bulk-qr";
      images.set(qrId, await decode(await qrPng(payload)));
    }
    const assets = assetFactories(template, size, shared.ids.ornaments, qrId, shared.ids.photo);
    const design = { ...size, ...(await buildMeasured(template, size, content, assets)) };
    renderDesign(ctx, design, { scale: 1, images, matte: "#ffffff" });
    const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't render a page."))), "image/jpeg", 0.92));
    const img = await pdf.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));
    pdf.addPage([pageW, pageH]).drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
    options.onProgress?.(i + 1, pages.length);
    // Yield so the progress bar paints and the tab stays responsive.
    await new Promise((r) => setTimeout(r, 0));
  }
  return pdf.save();
}
