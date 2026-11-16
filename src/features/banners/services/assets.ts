import { createId } from "@/lib/id";
import type { StorageAdapter } from "@/lib/storage/adapter";
import { getStorage } from "@/lib/storage/database";
import { StorageError } from "@/lib/storage/errors";
import { emitStorageChange } from "@/lib/storage/events";

/**
 * Binary image assets for banner designs, stored as Blobs in IndexedDB
 * (never in localStorage). Designs reference them by id.
 */
export interface ImageAsset {
  id: string;
  name: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  blob: Blob;
  createdAt: number;
}

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml", "image/avif"];

let getAdapter: () => Promise<StorageAdapter> = getStorage;
export function __setAssetAdapterForTesting(fn: () => Promise<StorageAdapter>) {
  getAdapter = fn;
}

export function validateImageFile(file: { name: string; type: string; size: number }): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return `“${file.name}” is not a supported image (PNG, JPEG, WebP, GIF, SVG or AVIF).`;
  if (file.size > MAX_IMAGE_BYTES) return `“${file.name}” is larger than 15 MB. Resize it first, e.g. with the Image Resizer tool.`;
  return null;
}

export async function readImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === "function" && blob.type !== "image/svg+xml") {
    try {
      const bitmap = await createImageBitmap(blob);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return size;
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth || 512, height: img.naturalHeight || 512 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function saveImageAsset(file: File | Blob, name = "image"): Promise<ImageAsset> {
  const fileName = file instanceof File ? file.name : name;
  const problem = validateImageFile({ name: fileName, type: file.type, size: file.size });
  if (problem) throw new StorageError("validation", problem);
  const { width, height } = await readImageDimensions(file);
  const asset: ImageAsset = {
    id: createId("asset"),
    name: fileName,
    mime: file.type,
    size: file.size,
    width,
    height,
    blob: file,
    createdAt: Date.now(),
  };
  const adapter = await getAdapter();
  await adapter.put("assets", asset as unknown as { id: string });
  emitStorageChange({ store: "assets", type: "put", id: asset.id });
  return asset;
}

export async function putImageAsset(asset: ImageAsset): Promise<void> {
  const adapter = await getAdapter();
  await adapter.put("assets", asset as unknown as { id: string });
}

export async function getImageAsset(id: string): Promise<ImageAsset | undefined> {
  const adapter = await getAdapter();
  const raw = (await adapter.get("assets", id)) as ImageAsset | undefined;
  if (!raw || !(raw.blob instanceof Blob)) return undefined;
  return raw;
}

export async function listImageAssets(): Promise<ImageAsset[]> {
  const adapter = await getAdapter();
  return ((await adapter.getAll("assets")) as ImageAsset[]).filter((a) => a && a.blob instanceof Blob);
}

export async function deleteImageAssets(ids: string[]): Promise<void> {
  const adapter = await getAdapter();
  for (const id of ids) await adapter.delete("assets", id);
  if (ids.length) emitStorageChange({ store: "assets", type: "bulk" });
}

/* ------------------------------- Bitmap cache -------------------------------- */

const bitmapCache = new Map<string, Promise<HTMLImageElement | ImageBitmap | null>>();

/** Decoded image for canvas drawing, cached per asset id. */
export function loadAssetImage(id: string): Promise<HTMLImageElement | ImageBitmap | null> {
  const cached = bitmapCache.get(id);
  if (cached) return cached;
  const promise = (async () => {
    const asset = await getImageAsset(id);
    if (!asset) return null;
    if (typeof createImageBitmap === "function" && asset.mime !== "image/svg+xml") {
      try {
        return await createImageBitmap(asset.blob);
      } catch {
        /* fall back */
      }
    }
    const url = URL.createObjectURL(asset.blob);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      return img;
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  })();
  bitmapCache.set(id, promise);
  return promise;
}

export function forgetAssetImage(id: string) {
  bitmapCache.delete(id);
}
