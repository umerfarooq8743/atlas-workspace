import { zipSync, type Zippable } from "fflate";
import { ConversionError } from "@/features/convert/domain/errors";
import { inspectZip, isZip, readZipEntry, type ZipEntry, type ZipLimits } from "@/features/convert/domain/zip";

/*
 * ZIP archives in the browser (fflate). Reading reuses Phase 2's guarded
 * reader: every entry is really inflated under limits before anything is
 * shown (ZIP bombs stop early), sizes in headers are not trusted, and
 * entries with "../" or absolute paths, encryption or ZIP64 are refused.
 * Nothing is written to disk except files the person downloads.
 */

export const ARCHIVE_LIMITS = {
  /** Creating: number of files and their total size. */
  maxFiles: 200,
  maxInputBytes: 25 * 1024 * 1024,
  /** Reading: the archive itself. */
  maxArchiveBytes: 25 * 1024 * 1024,
} as const;

export const READ_LIMITS: ZipLimits = { maxEntries: 1_000, maxTotalBytes: 64 * 1024 * 1024, maxEntryBytes: 25 * 1024 * 1024 };

export interface ArchiveInput {
  /** Path inside the archive; folders separated by "/". */
  name: string;
  bytes: Uint8Array;
  lastModified?: number;
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
// Control characters and characters Windows forbids in file names.
const FORBIDDEN = new RegExp('[\\u0000-\\u001f\\u007f<>:"/\\\\|?*]+', "g");

/** One path part, safe on Windows, macOS and Linux. Spaces and Unicode letters are kept. */
export function cleanPart(part: string, fallback: string): string {
  let out = part.normalize("NFC").replace(FORBIDDEN, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/g, "").slice(0, 150);
  if (!out || /^\.+$/.test(out)) out = fallback;
  if (RESERVED.test(out.split(".")[0]!) || /^(?:__proto__|constructor|prototype|toString)$/i.test(out)) out = `_${out}`;
  return out;
}

/** A safe path inside an archive: folders kept, each part cleaned, no "..", no leading "/". */
export function safeArchivePath(path: string): string {
  const parts = path
    .split(/[\\/]/)
    .filter((p) => p && p !== "." && p !== "..");
  if (!parts.length) return "file";
  const leaf = cleanPart(parts.pop()!, "file");
  return [...parts.map((p) => cleanPart(p, "folder")), leaf].join("/");
}

/** Makes names unique case-insensitively: "a.txt", "a (2).txt", … */
export function uniquePaths(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => {
    let candidate = name;
    const dot = name.lastIndexOf(".");
    const slash = name.lastIndexOf("/");
    const hasExt = dot > slash + 1;
    for (let n = 2; seen.has(candidate.toLowerCase()); n++) candidate = hasExt ? `${name.slice(0, dot)} (${n})${name.slice(dot)}` : `${name} (${n})`;
    seen.add(candidate.toLowerCase());
    return candidate;
  });
}

const DOS_EPOCH = Date.UTC(1980, 0, 1);

export interface CreateResult {
  bytes: Uint8Array;
  names: string[];
  /** How many names had to be cleaned or numbered. */
  renamed: number;
}

/** Builds a ZIP. `level` 0 stores files (fast; best for photos and other compressed files), 6 compresses. */
export function createZip(files: ArchiveInput[], level: 0 | 6 | 9 = 6): CreateResult {
  if (!files.length) throw new ConversionError("empty", "Add at least one file.");
  if (files.length > ARCHIVE_LIMITS.maxFiles) throw new ConversionError("limit", `An archive can hold up to ${ARCHIVE_LIMITS.maxFiles.toLocaleString()} files here.`);
  const total = files.reduce((n, f) => n + f.bytes.length, 0);
  if (total > ARCHIVE_LIMITS.maxInputBytes) throw new ConversionError("too-large", `The files add up to ${(total / 1024 / 1024).toFixed(0)} MB. The limit is ${ARCHIVE_LIMITS.maxInputBytes / 1024 / 1024} MB so your browser stays responsive.`);
  const names = uniquePaths(files.map((f) => safeArchivePath(f.name)));
  const renamed = names.filter((n, i) => n !== files[i]!.name.replace(/\\/g, "/")).length;
  const tree: Zippable = Object.create(null);
  names.forEach((name, i) => {
    const f = files[i]!;
    const mtime = new Date(Math.max(DOS_EPOCH, f.lastModified ?? Date.now()));
    tree[name] = [f.bytes, { level, mtime }];
  });
  return { bytes: zipSync(tree), names, renamed };
}

export interface ArchiveEntry {
  name: string;
  size: number;
  compressedSize: number;
  isFolder: boolean;
}

export interface ArchiveListing {
  entries: ArchiveEntry[];
  files: number;
  folders: number;
  totalBytes: number;
}

function friendly(e: unknown): never {
  if (e instanceof ConversionError) {
    if (e.code === "encrypted") throw new ConversionError("encrypted", "This archive is password-protected (encrypted). Toolnest can't open encrypted ZIP files.");
    if (e.code === "unsupported" && /ZIP64/.test(e.message)) throw new ConversionError("unsupported", "This archive uses the ZIP64 format (needed above 4 GB or 65,535 files), which Toolnest can't open in the browser.");
    if (e.code === "wrong-type") throw new ConversionError("wrong-type", "This file is not a ZIP archive.");
    throw e;
  }
  throw new ConversionError("corrupt", `The archive could not be read. It may be damaged. (${e instanceof Error ? e.message : String(e)})`);
}

/** Lists an archive after verifying every entry under the limits. */
export function listZip(bytes: Uint8Array): ArchiveListing {
  if (!bytes.length) throw new ConversionError("empty", "The file is empty.");
  if (bytes.length > ARCHIVE_LIMITS.maxArchiveBytes) throw new ConversionError("too-large", `The archive is ${(bytes.length / 1024 / 1024).toFixed(0)} MB. The limit is ${ARCHIVE_LIMITS.maxArchiveBytes / 1024 / 1024} MB.`);
  // A valid empty ZIP contains only the end-of-central-directory record.
  if (bytes.length === 22 && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true) === 0x06054b50 && bytes.subarray(4).every((byte) => byte === 0)) return { entries: [], files: 0, folders: 0, totalBytes: 0 };
  if (!isZip(bytes)) throw new ConversionError("wrong-type", "This file is not a ZIP archive. (Other formats such as RAR, 7z or TAR aren't supported.)");
  let raw: ZipEntry[] = [];
  let total = 0;
  try {
    const res = inspectZip(bytes, READ_LIMITS);
    raw = res.entries;
    total = res.totalBytes;
  } catch (e) {
    friendly(e);
  }
  const entries = raw.map((e) => ({ name: e.name, size: e.size, compressedSize: e.compressedSize, isFolder: e.name.endsWith("/") }));
  return { entries, files: entries.filter((e) => !e.isFolder).length, folders: entries.filter((e) => e.isFolder).length, totalBytes: total };
}

/** Reads one file from an archive (already verified by `listZip`). */
export function extractEntry(bytes: Uint8Array, name: string): Uint8Array {
  let data: Uint8Array | null = null;
  try {
    data = readZipEntry(bytes, name, READ_LIMITS);
  } catch (e) {
    friendly(e);
  }
  if (!data) throw new ConversionError("corrupt", `“${name}” is not in the archive.`);
  return data;
}

/** Text preview of an entry when it is UTF-8 text (first 20 KB); null for binary data. */
export function previewText(data: Uint8Array): string | null {
  const head = data.subarray(0, 20_000);
  if (head.includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(head);
  } catch {
    // A multi-byte character may be cut at the 20 KB boundary; retry slightly shorter.
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(head.subarray(0, Math.max(0, head.length - 3)));
    } catch {
      return null;
    }
  }
}
