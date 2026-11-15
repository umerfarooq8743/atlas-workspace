import { Inflate } from "fflate";
import { ConversionError } from "./errors";

/*
 * Minimal, defensive ZIP reader for Office files (DOCX and XLSX are ZIP
 * archives). It is used BEFORE handing a file to a parser, to stop:
 *  - ZIP bombs: every entry is really inflated, in chunks, and the work
 *    stops as soon as a size limit is crossed. Sizes declared in the
 *    headers are not trusted; a mismatch is treated as a damaged file.
 *  - Path traversal: entry names such as "../x" or "C:\x" are rejected.
 *    (Toolnest never writes entries to disk, but such names only appear in
 *    hostile or broken files.)
 *  - Encrypted entries, ZIP64 and unknown compression methods, which no
 *    Office file needs.
 * It also reports macro projects (vbaProject.bin) so the UI can say they
 * were ignored. Nothing in the archive is ever executed.
 */

export interface ZipLimits {
  /** Max entries in the archive. */
  maxEntries: number;
  /** Max total uncompressed size of all entries. */
  maxTotalBytes: number;
  /** Max uncompressed size of a single entry. */
  maxEntryBytes: number;
}

export const OFFICE_ZIP_LIMITS: ZipLimits = {
  maxEntries: 5_000,
  maxTotalBytes: 300 * 1024 * 1024,
  maxEntryBytes: 150 * 1024 * 1024,
};

export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  /** Uncompressed size declared in the central directory. */
  size: number;
  localOffset: number;
  encrypted: boolean;
}

export interface ZipInspection {
  entries: ZipEntry[];
  /** Real total uncompressed size, measured by inflating (when verified). */
  totalBytes: number;
  hasMacros: boolean;
}

const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

export function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

/** True for names that try to escape a folder or use absolute paths. */
export function isUnsafeEntryName(name: string): boolean {
  if (!name || name.includes("\0")) return true;
  if (name.startsWith("/") || name.startsWith("\\")) return true;
  if (/^[a-zA-Z]:/.test(name)) return true;
  return name.split(/[\\/]/).some((part) => part === "..");
}

function view(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Reads the central directory. Throws ConversionError for anything malformed or unsupported. */
export function readZipDirectory(bytes: Uint8Array, limits: ZipLimits = OFFICE_ZIP_LIMITS): ZipEntry[] {
  if (!isZip(bytes)) throw new ConversionError("wrong-type", "This file is not a ZIP-based Office document.");
  const dv = view(bytes);
  const minStart = Math.max(0, bytes.length - 22 - 0xffff);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minStart; i--) {
    if (dv.getUint32(i, true) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ConversionError("corrupt", "The file is damaged: its ZIP directory is missing. It may be incomplete (for example, a download that did not finish).");
  const count = dv.getUint16(eocd + 10, true);
  const cdSize = dv.getUint32(eocd + 12, true);
  const cdOffset = dv.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    throw new ConversionError("unsupported", "This archive uses the ZIP64 format, which Office documents of a size Toolnest can open never need. The file may be damaged or not a real Office document.");
  }
  if (count > limits.maxEntries) throw new ConversionError("limit", `The document contains ${count.toLocaleString()} internal parts. The limit is ${limits.maxEntries.toLocaleString()}, so it was not opened.`);
  if (cdOffset + cdSize > bytes.length) throw new ConversionError("corrupt", "The file is damaged: its ZIP directory points outside the file.");

  const entries: ZipEntry[] = [];
  const decoder = new TextDecoder("utf-8");
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > bytes.length || dv.getUint32(p, true) !== CDH_SIG) throw new ConversionError("corrupt", "The file is damaged: a ZIP directory entry is invalid.");
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const compressedSize = dv.getUint32(p + 20, true);
    const size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const localOffset = dv.getUint32(p + 42, true);
    if (p + 46 + nameLen > bytes.length) throw new ConversionError("corrupt", "The file is damaged: a ZIP entry name is cut off.");
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (isUnsafeEntryName(name)) throw new ConversionError("unsafe", "The document contains an internal file with an unsafe path (such as “../”). It was not opened.");
    entries.push({ name, method, compressedSize, size, localOffset, encrypted: (flags & 1) === 1 });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Inflates one entry, aborting as soon as `budget` bytes are exceeded. Returns the data. */
function inflateEntry(bytes: Uint8Array, entry: ZipEntry, budget: number, keep: boolean): { size: number; data?: Uint8Array } {
  const dv = view(bytes);
  const lh = entry.localOffset;
  if (lh + 30 > bytes.length || dv.getUint32(lh, true) !== LFH_SIG) throw new ConversionError("corrupt", `The file is damaged: the part “${entry.name}” cannot be found.`);
  const start = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true);
  const end = start + entry.compressedSize;
  if (end > bytes.length) throw new ConversionError("corrupt", `The file is damaged: the part “${entry.name}” is cut off.`);
  const src = bytes.subarray(start, end);

  if (entry.method === 0) {
    if (src.length > budget) throw bombError();
    return { size: src.length, data: keep ? src.slice() : undefined };
  }
  if (entry.method !== 8) throw new ConversionError("unsupported", `The part “${entry.name}” uses an unsupported compression method.`);

  let total = 0;
  const chunks: Uint8Array[] = [];
  const inflater = new Inflate((chunk) => {
    total += chunk.length;
    if (total > budget) throw bombError();
    if (keep) chunks.push(chunk);
  });
  const STEP = 64 * 1024;
  try {
    for (let i = 0; i < src.length; i += STEP) inflater.push(src.subarray(i, Math.min(src.length, i + STEP)), i + STEP >= src.length);
    if (src.length === 0) inflater.push(new Uint8Array(0), true);
  } catch (e) {
    if (e instanceof ConversionError) throw e;
    throw new ConversionError("corrupt", `The file is damaged: the part “${entry.name}” could not be decompressed.`);
  }
  if (!keep) return { size: total };
  const data = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    data.set(c, o);
    o += c.length;
  }
  return { size: total, data };
}

function bombError() {
  return new ConversionError("limit", "The document expands to far more data than its file size suggests (a possible “ZIP bomb”), so it was not opened.");
}

/**
 * Checks an Office archive without trusting its headers. With
 * `verify: true` (the default) every entry is inflated under the limits.
 */
export function inspectZip(bytes: Uint8Array, limits: ZipLimits = OFFICE_ZIP_LIMITS, verify = true): ZipInspection {
  const entries = readZipDirectory(bytes, limits);
  if (entries.some((e) => e.encrypted)) throw new ConversionError("encrypted", "This document is encrypted. Remove the password in Word or Excel and try again.");
  let total = 0;
  for (const entry of entries) {
    if (entry.name.endsWith("/")) continue;
    if (verify) {
      const budget = Math.min(limits.maxEntryBytes, limits.maxTotalBytes - total);
      const { size } = inflateEntry(bytes, entry, budget, false);
      if (size !== entry.size) throw new ConversionError("corrupt", `The file is damaged: the part “${entry.name}” has a different size than its header says.`);
      total += size;
    } else {
      total += entry.size;
      if (entry.size > limits.maxEntryBytes || total > limits.maxTotalBytes) throw bombError();
    }
  }
  return { entries, totalBytes: total, hasMacros: entries.some((e) => /(^|\/)vbaProject\.bin$/i.test(e.name)) };
}

/** Reads one entry's bytes (after `inspectZip`), or null when it doesn't exist. */
export function readZipEntry(bytes: Uint8Array, name: string, limits: ZipLimits = OFFICE_ZIP_LIMITS): Uint8Array | null {
  const entry = readZipDirectory(bytes, limits).find((e) => e.name === name);
  if (!entry) return null;
  if (entry.encrypted) throw new ConversionError("encrypted", "This document is encrypted.");
  return inflateEntry(bytes, entry, limits.maxEntryBytes, true).data ?? new Uint8Array(0);
}

/** Which Office format a ZIP holds, judged by its parts (not its file name). */
export function officeKind(entries: ZipEntry[]): "docx" | "xlsx" | "pptx" | "odf" | "zip" {
  const names = new Set(entries.map((e) => e.name));
  if (names.has("word/document.xml")) return "docx";
  if (names.has("xl/workbook.xml")) return "xlsx";
  if (names.has("ppt/presentation.xml")) return "pptx";
  if (names.has("mimetype") && names.has("content.xml")) return "odf";
  return "zip";
}
