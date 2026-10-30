import { formatBytes } from "@/lib/utils";
import { safeFilename } from "@/lib/export/download";
import { ConversionError } from "./errors";
import { inspectZip, isZip, officeKind, readZipDirectory, readZipEntry, OFFICE_ZIP_LIMITS, type ZipInspection } from "./zip";

/*
 * File identification and validation shared by every converter. The real
 * format is decided from the file's bytes ("magic numbers"); the extension
 * and the browser's MIME type are only hints, and a mismatch is reported.
 */

export type DetectedFormat = "pdf" | "docx" | "xlsx" | "pptx" | "odf" | "zip" | "ole" | "png" | "jpeg" | "gif" | "webp" | "text" | "binary" | "empty";

export const FORMAT_LABELS: Record<DetectedFormat, string> = {
  pdf: "PDF document",
  docx: "Word document (DOCX)",
  xlsx: "Excel workbook (XLSX)",
  pptx: "PowerPoint presentation (PPTX)",
  odf: "OpenDocument file",
  zip: "ZIP archive",
  ole: "Legacy Office file (DOC/XLS/PPT) or encrypted Office file",
  png: "PNG image",
  jpeg: "JPEG image",
  gif: "GIF image",
  webp: "WebP image",
  text: "Plain text",
  binary: "Unknown binary file",
  empty: "Empty file",
};

/** Extensions that are expected for each detected format. */
const EXPECTED_EXT: Partial<Record<DetectedFormat, string[]>> = {
  pdf: ["pdf"],
  docx: ["docx", "docm", "dotx", "dotm"],
  xlsx: ["xlsx", "xlsm", "xltx", "xltm"],
  pptx: ["pptx", "pptm"],
  odf: ["odt", "ods", "odp"],
  zip: ["zip"],
  ole: ["doc", "xls", "ppt", "msg"],
  png: ["png"],
  jpeg: ["jpg", "jpeg"],
  gif: ["gif"],
  webp: ["webp"],
  text: ["txt", "csv", "tsv", "md", "json", "xml", "html", "htm", "log"],
};

export const LIMITS = {
  pdf: 100 * 1024 * 1024,
  /** PDFs whose text is extracted (heavier than page operations). */
  pdfText: 50 * 1024 * 1024,
  pdfTextPages: 500,
  docx: 25 * 1024 * 1024,
  sheet: 25 * 1024 * 1024,
  text: 10 * 1024 * 1024,
  inspect: 200 * 1024 * 1024,
} as const;

export function extensionOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

/** File name without folders or its last extension. */
export function baseNameOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

/** Safe download name: "../../Report Q1.pdf" + "docx" → "Report_Q1.docx". */
export function outputName(inputName: string, extension: string, suffix = ""): string {
  const base = safeFilename(`${baseNameOf(inputName)}${suffix}`, "converted");
  return `${base}.${extension.replace(/^\./, "")}`;
}

function startsWith(bytes: Uint8Array, sig: number[], offset = 0) {
  return bytes.length >= offset + sig.length && sig.every((b, i) => bytes[offset + i] === b);
}

/** Whether a sample looks like text: no NUL bytes and few control characters. */
export function looksLikeText(bytes: Uint8Array): boolean {
  const probe = bytes.subarray(0, Math.min(bytes.length, 64 * 1024));
  let control = 0;
  for (const b of probe) {
    if (b === 0) return false;
    if (b < 9 || (b > 13 && b < 32)) control++;
  }
  return control <= probe.length * 0.01;
}

/** Identifies a file from its bytes only. */
export function sniff(bytes: Uint8Array): DetectedFormat {
  if (bytes.length === 0) return "empty";
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  if (head.includes("%PDF-")) return "pdf";
  if (isZip(bytes)) {
    try {
      return officeKind(readZipDirectory(bytes));
    } catch {
      return "zip";
    }
  }
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return "ole";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return "gif";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return looksLikeText(bytes) ? "text" : "binary";
}

/** True when the extension contradicts the content (e.g. a PDF renamed to .docx). */
export function extensionMismatch(format: DetectedFormat, name: string): boolean {
  const expected = EXPECTED_EXT[format];
  if (!expected) return false;
  const ext = extensionOf(name);
  return !expected.includes(ext);
}

export interface InputFile {
  name: string;
  bytes: Uint8Array;
}

/** Common checks: not empty, within the size limit. */
export function checkSize(file: InputFile, maxBytes: number): void {
  if (file.bytes.length === 0) throw new ConversionError("empty", `“${file.name}” is empty (0 bytes).`);
  if (file.bytes.length > maxBytes) throw new ConversionError("too-large", `“${file.name}” is ${formatBytes(file.bytes.length)}. The limit for this tool is ${formatBytes(maxBytes)}, so your browser stays responsive.`);
}

function wrongType(file: InputFile, wanted: string, found: DetectedFormat): ConversionError {
  if (found === "ole") {
    return new ConversionError("unsupported", `“${file.name}” is a legacy Office file (.doc/.xls) or a password-protected document. Open it in Word or Excel, remove any password and save it as ${wanted}, then try again.`);
  }
  const ext = extensionOf(file.name);
  const extHint = ext ? ` Its name ends in “.${ext}”, but it actually contains: ${FORMAT_LABELS[found]}.` : ` It actually contains: ${FORMAT_LABELS[found]}.`;
  return new ConversionError("wrong-type", `“${file.name}” is not ${wanted}.${extHint}`);
}

/** Validates a PDF by content. */
export function requirePdf(file: InputFile, maxBytes: number = LIMITS.pdf): void {
  checkSize(file, maxBytes);
  const format = sniff(file.bytes);
  if (format !== "pdf") throw wrongType(file, "a PDF", format);
}

/** Validates a DOCX: real Word archive, within ZIP limits (ZIP-bomb safe). */
export function requireDocx(file: InputFile, maxBytes: number = LIMITS.docx): ZipInspection {
  checkSize(file, maxBytes);
  const format = sniff(file.bytes);
  if (format !== "docx") throw wrongType(file, "a Word document (.docx)", format);
  return inspectZip(file.bytes, OFFICE_ZIP_LIMITS);
}

/** Validates an XLSX: real Excel archive, within ZIP limits (ZIP-bomb safe). */
export function requireXlsx(file: InputFile, maxBytes: number = LIMITS.sheet): ZipInspection {
  checkSize(file, maxBytes);
  const format = sniff(file.bytes);
  if (format !== "xlsx") throw wrongType(file, "an Excel workbook (.xlsx)", format);
  return inspectZip(file.bytes, OFFICE_ZIP_LIMITS);
}

/** Validates a plain-text file (CSV, TXT…). */
export function requireText(file: InputFile, maxBytes: number, wanted = "a plain-text file"): void {
  checkSize(file, maxBytes);
  const format = sniff(file.bytes);
  if (format !== "text") throw wrongType(file, wanted, format);
}

/** Reads a small XML part of an Office file and returns the text of `<tag>`, if any. */
export function officeAppProperty(bytes: Uint8Array, tag: string): string | null {
  const xml = readZipEntry(bytes, "docProps/app.xml");
  if (!xml) return null;
  const text = new TextDecoder().decode(xml);
  const m = new RegExp(`<(?:\\w+:)?${tag}>([^<]*)</(?:\\w+:)?${tag}>`).exec(text);
  return m ? m[1]!.trim() : null;
}
