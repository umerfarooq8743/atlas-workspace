/**
 * Shared browser-download helpers. Everything is generated locally and
 * handed to the browser as an object URL; nothing is uploaded.
 */

const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/**
 * Turns arbitrary text into a filename that works on Windows, macOS and
 * Linux. Keeps Unicode letters (e.g. "Zoë_Łukasiewicz") but strips
 * characters that are illegal in filenames.
 */
export function safeFilename(input: string, fallback = "document", maxLength = 80): string {
  const cleaned = input
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "")
    .replace(/^\.+/, "")
    .replace(/ /g, "_");
  let name = cleaned.slice(0, maxLength).replace(/_+$/g, "");
  if (!name || RESERVED_WINDOWS_NAMES.test(name)) name = fallback;
  return name;
}

export function withExtension(name: string, extension: string): string {
  const ext = extension.replace(/^\./, "");
  return name.toLowerCase().endsWith(`.${ext.toLowerCase()}`) ? name : `${name}.${ext}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke later: some browsers start the download asynchronously.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const MIME = {
  json: "application/json",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  yaml: "application/yaml",
  html: "text/html",
  css: "text/css",
  xml: "application/xml",
  sql: "application/sql",
  js: "text/javascript",
  ts: "text/plain",
  pdf: "application/pdf",
  ico: "image/x-icon",
  zip: "application/zip",
  svg: "image/svg+xml",
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const;

export type ExportFormat = keyof typeof MIME;

export function downloadText(text: string, filename: string, format: ExportFormat = "txt") {
  const blob = new Blob([text], { type: `${MIME[format]};charset=utf-8` });
  downloadBlob(blob, withExtension(filename, format === "jpeg" ? "jpg" : format));
}

export function downloadJson(value: unknown, filename: string) {
  downloadText(JSON.stringify(value, null, 2), filename, "json");
}

/** Reads a user-selected file as text with a size guard. */
export async function readFileAsText(file: File, maxBytes = 25 * 1024 * 1024): Promise<string> {
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" is too large (${Math.round(file.size / 1024 / 1024)} MB). The limit is ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }
  return file.text();
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid data URL");
  const mime = match[1] ?? "application/octet-stream";
  const data = match[3] ?? "";
  if (match[2]) {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(data)], { type: mime });
}

/** Opens a native file picker and resolves with the chosen files. */
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = "none";
    input.addEventListener("change", () => {
      resolve(input.files ? Array.from(input.files) : []);
      input.remove();
    });
    input.addEventListener("cancel", () => {
      resolve([]);
      input.remove();
    });
    document.body.appendChild(input);
    input.click();
  });
}
