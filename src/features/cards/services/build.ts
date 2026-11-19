import { presetFor } from "@/config/banner-presets";
import { createImage, createText } from "@/features/banners/canvas/elements";
import { fontString, layoutText, loadDesignFonts } from "@/features/banners/canvas/render";
import { bannerRepository, createBanner, type BannerDesign } from "@/features/banners/schemas/banner";
import { saveImageAsset } from "@/features/banners/services/assets";
import { buildVCard, safeMapLink, verifyLink, type CardContent } from "../domain/content";
import { ornamentSvg, type OrnamentSpec } from "../domain/ornaments";
import type { BuildAssets, CardTemplate, Size, TextStyle } from "../templates";

/*
 * Turns a template + quick-fill content into a saved Banner Studio design.
 * Ornaments (SVG) and the QR code are rasterised to PNG once and stored as
 * normal image assets, so the editor, thumbnails, PNG export, backups and
 * the print PDF all treat them like any uploaded image.
 */

const QR_PX = 600;

/** What the QR encodes for this template and content (null = no QR). */
export function qrPayload(template: Pick<CardTemplate, "kind">, content: CardContent): string | null {
  if (!content.qr) return null;
  switch (template.kind) {
    case "business":
      return content.business.name.trim() || content.business.phone.trim() ? buildVCard(content.business) : null;
    case "certificate":
      return verifyLink(content.certificate);
    case "menu":
      return safeMapLink(content.menu.website);
    case "promo":
      return safeMapLink(content.promo.website);
    default:
      return safeMapLink(content.event.mapLink);
  }
}

export function ornamentBox(spec: OrnamentSpec, size: { width: number; height: number }) {
  return { x: Math.round(spec.x * size.width), y: Math.round(spec.y * size.height), width: Math.max(8, Math.round(spec.w * size.width)), height: Math.max(8, Math.round(spec.h * size.height)) };
}

async function svgToPng(svg: string, width: number, height: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't render the ornament."))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function qrPng(payload: string): Promise<Blob> {
  const QR = await import("qrcode");
  const dataUrl = await QR.toDataURL(payload, { margin: 1, width: QR_PX, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } });
  const res = await fetch(dataUrl);
  return res.blob();
}

/** Counts wrapped lines exactly as the renderer will draw them. */
export function canvasLines(): BuildAssets["lines"] {
  if (typeof document === "undefined") return undefined;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return undefined;
  return (text: string, style: TextStyle, width: number) => {
    if (!text.trim()) return 0;
    const el = createText({ width: 100, height: 100 }, { text, width, italic: false, uppercase: false, letterSpacing: 0, ...style });
    ctx.font = fontString(el);
    return layoutText(ctx, el).lines.length;
  };
}

/**
 * Builds a template with exact text measurement: a first pass reveals the
 * fonts the layout uses, they are loaded, then the real build measures
 * wrapping with the renderer itself, so text never overlaps.
 */
export async function buildMeasured(template: CardTemplate, size: Size, content: CardContent, assets: BuildAssets) {
  const draft = template.build(size, content, assets);
  await loadDesignFonts(draft).catch(() => undefined);
  const lines = canvasLines();
  return lines ? template.build(size, content, { ...assets, lines }) : draft;
}

/** In-memory images for live previews (keyed by the same ids `build` will reference). */
export interface PreviewImages {
  images: Map<string, HTMLImageElement>;
  assets: BuildAssets;
  /** Image ids the factories reference (reused by bulk export). */
  ids: { ornaments: Array<string | null>; qr: string | null; photo: string | null };
}

export function assetFactories(template: CardTemplate, size: { width: number; height: number }, ornamentIds: Array<string | null>, qrId: string | null, photoId: string | null = null): BuildAssets {
  return {
    ornamentCount: template.ornaments.length,
    ornament: (i) => {
      const spec = template.ornaments[i];
      const id = ornamentIds[i];
      if (!spec || !id) return null;
      const box = ornamentBox(spec, size);
      return createImage(size, id, { width: box.width, height: box.height }, { ...box, name: spec.name, fit: "fill", opacity: spec.opacity ?? 1, locked: false });
    },
    qr: (x, y, s) => (qrId ? createImage(size, qrId, { width: s, height: s }, { x: Math.round(x), y: Math.round(y), width: Math.round(s), height: Math.round(s), name: "QR code", fit: "contain" }) : null),
    photo: (x, y, w, h, radius, fit = "cover") =>
      photoId ? createImage(size, photoId, { width: w, height: h }, { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h), radius: Math.round(radius), name: template.photoSlot === "logo" ? "Logo" : "Photo", fit }) : null,
  };
}

/** Decodes ornaments + QR into <img> elements for the quick-fill preview (nothing is stored). */
export async function previewImages(template: CardTemplate, size: { width: number; height: number }, content: CardContent, scale: number, photo: Blob | null = null): Promise<PreviewImages> {
  const images = new Map<string, HTMLImageElement>();
  const load = async (id: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      images.set(id, img);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  const ornamentIds = await Promise.all(
    template.ornaments.map(async (spec, i) => {
      const box = ornamentBox(spec, size);
      const id = `preview-ornament-${template.id}-${i}`;
      // Previews render small; rasterise at preview scale for speed.
      await load(id, await svgToPng(ornamentSvg(spec, box.width, box.height), box.width * scale * 2, box.height * scale * 2)).catch(() => undefined);
      return images.has(id) ? id : null;
    }),
  );
  const payload = qrPayload(template, content);
  let qrId: string | null = null;
  if (payload) {
    qrId = "preview-qr";
    await load(qrId, await qrPng(payload)).catch(() => (qrId = null));
  }
  let photoId: string | null = null;
  if (photo && template.photoSlot) {
    photoId = "preview-photo";
    await load(photoId, photo).catch(() => (photoId = null));
  }
  return { images, assets: assetFactories(template, size, ornamentIds, qrId, photoId), ids: { ornaments: ornamentIds, qr: qrId, photo: photoId } };
}

/** Creates and saves the design, returning it (navigate to the editor afterwards). */
export async function createCardDesign(template: CardTemplate, content: CardContent, title: string, photo: Blob | null = null, presetId = template.presetId): Promise<BannerDesign> {
  const preset = presetFor(presetId);
  if (!preset) throw new Error(`Unknown card size "${presetId}".`);
  const size = { width: preset.width, height: preset.height };

  const ornamentIds: Array<string | null> = [];
  for (const spec of template.ornaments) {
    const box = ornamentBox(spec, size);
    try {
      const png = await svgToPng(ornamentSvg(spec, box.width, box.height), box.width, box.height);
      ornamentIds.push((await saveImageAsset(png, `${spec.name}.png`)).id);
    } catch {
      ornamentIds.push(null);
    }
  }
  const payload = qrPayload(template, content);
  const qrId = payload ? (await saveImageAsset(await qrPng(payload), "qr-code.png")).id : null;

  const photoId = photo && template.photoSlot ? (await saveImageAsset(photo, template.photoSlot === "logo" ? "logo" : "photo")).id : null;

  const built = await buildMeasured(template, size, content, assetFactories(template, size, ornamentIds, qrId, photoId));
  const design = createBanner({ ...size, presetId: preset.id, title: title.trim() || template.name, ...built });
  return bannerRepository.create(design);
}
