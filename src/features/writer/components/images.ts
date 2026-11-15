import { sniff } from "@/features/convert/domain/detect";
import { imageSize } from "@/features/convert/domain/model";
import { CONTENT_LIMITS } from "../domain/content";

/*
 * Validates an image the person inserts or pastes: the type is checked from
 * its bytes (not the name), the size is limited, and its pixel size is read
 * so it is inserted at a sensible width. The result is embedded data, so
 * documents never reference external files.
 */

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp";

export type ImageCheck = { ok: true; src: string; width: number; height: number } | { ok: false; error: string };

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function webpSize(b: Uint8Array): { width: number; height: number } | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const chunk = String.fromCharCode(b[12]!, b[13]!, b[14]!, b[15]!);
  try {
    if (chunk === "VP8 ") return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
    if (chunk === "VP8L") {
      const bits = dv.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8X") return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) };
  } catch {
    return null;
  }
  return null;
}

export function checkImage(name: string, bytes: Uint8Array, maxDisplayWidth = 600): ImageCheck {
  if (!bytes.length) return { ok: false, error: `“${name}” is empty.` };
  if (bytes.length > CONTENT_LIMITS.maxImageBytes) return { ok: false, error: `“${name}” is ${(bytes.length / 1024 / 1024).toFixed(1)} MB. Images can be up to 5 MB; make it smaller first (for example with the Image Compressor tool).` };
  const kind = sniff(bytes);
  if (kind !== "png" && kind !== "jpeg" && kind !== "gif" && kind !== "webp") return { ok: false, error: `“${name}” isn't a PNG, JPEG, GIF or WebP image${kind === "text" ? " (it contains text, so it may be an SVG, which isn't supported for safety)" : ""}.` };
  const mime = kind === "jpeg" ? "image/jpeg" : `image/${kind}`;
  const size = kind === "webp" ? webpSize(bytes) : imageSize(bytes, mime as "image/png");
  if (!size || !size.width || !size.height) return { ok: false, error: `“${name}” looks damaged: its size can't be read.` };
  const scale = Math.min(1, maxDisplayWidth / size.width);
  return { ok: true, src: `data:${mime};base64,${toBase64(bytes)}`, width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
}
