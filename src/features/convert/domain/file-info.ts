import { decodeText, detectDelimiter } from "@/features/data/domain/parse";
import { describePageSize, loadPdf } from "@/features/tools/transformations/pdf";
import { safeFilename } from "@/lib/export/download";
import { ConversionError, describeError } from "./errors";
import { checkSize, extensionMismatch, extensionOf, FORMAT_LABELS, LIMITS, officeAppProperty, sniff, type DetectedFormat, type InputFile } from "./detect";
import { imageSize } from "./model";
import { inspectZip, readZipEntry } from "./zip";

/*
 * File information and validation: what a file really is (from its bytes),
 * whether its name matches, its size, page or sheet count when available,
 * and any problem found while checking it. Nothing is executed or uploaded.
 */

export interface FileReport {
  name: string;
  size: number;
  format: DetectedFormat;
  formatLabel: string;
  /** MIME type the browser reported (a hint only). */
  browserType: string;
  extension: string;
  extensionMismatch: boolean;
  /** Whether the name contains characters that are unsafe in file names. */
  unsafeName: boolean;
  safeName: string;
  details: Array<{ label: string; value: string }>;
  warnings: string[];
  /** Set when the file is damaged or can't be checked. */
  error?: string;
  /** Which Toolnest converters accept this file. */
  convertWith: string[];
}

const CONVERTERS: Partial<Record<DetectedFormat, string[]>> = {
  pdf: ["pdf-to-docx", "pdf-table-extractor", "pdf-optimize"],
  docx: ["docx-to-pdf", "docx-to-text"],
  xlsx: ["xlsx-to-csv", "spreadsheet-to-pdf"],
  text: ["txt-to-docx", "csv-to-xlsx", "spreadsheet-to-pdf"],
};

export async function inspectFile(file: InputFile & { type?: string }): Promise<FileReport> {
  const format = sniff(file.bytes);
  const ext = extensionOf(file.name);
  const leaf = file.name.split(/[\\/]/).pop() ?? file.name;
  const safe = `${safeFilename(leaf.replace(/\.[^.]*$/, ""), "file")}${ext ? `.${ext.replace(/[^a-z0-9]/g, "")}` : ""}`;
  const report: FileReport = {
    name: file.name,
    size: file.bytes.length,
    format,
    formatLabel: FORMAT_LABELS[format],
    browserType: file.type || "(not reported)",
    extension: ext,
    extensionMismatch: extensionMismatch(format, file.name),
    unsafeName: /[\u0000-\u001f\u007f<>:"/\\|?*]|^\.|\.\.|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(file.name) || /[. ]$/.test(file.name),
    safeName: safe,
    details: [],
    warnings: [],
    convertWith: CONVERTERS[format] ?? [],
  };
  if (report.extensionMismatch) report.warnings.push(`The name ends in “.${ext || "(none)"}”, but the file is actually a ${FORMAT_LABELS[format]}. Rename it before opening it elsewhere.`);
  if (report.unsafeName) report.warnings.push(`The file name contains characters that are unsafe on some systems. Toolnest would save it as “${safe}”.`);
  if (format === "empty") {
    report.error = "The file is empty (0 bytes).";
    return report;
  }
  try {
    checkSize(file, LIMITS.inspect);
    await addDetails(file, format, report);
  } catch (e) {
    report.error = describeError(e);
    report.convertWith = [];
  }
  return report;
}

async function addDetails(file: InputFile, format: DetectedFormat, r: FileReport) {
  const add = (label: string, value: string | number | null | undefined) => {
    if (value !== null && value !== undefined && value !== "") r.details.push({ label, value: String(value) });
  };
  switch (format) {
    case "pdf": {
      const head = new TextDecoder("latin1").decode(file.bytes.subarray(0, 1024));
      add("PDF version", /%PDF-(\d\.\d)/.exec(head)?.[1]);
      try {
        const doc = await loadPdf(file.bytes);
        add("Pages", doc.getPageCount());
        const first = doc.getPage(0).getSize();
        add("First page size", describePageSize(first.width, first.height));
        add("Title", doc.getTitle());
        add("Author", doc.getAuthor());
        add("Created with", doc.getCreator() || doc.getProducer());
      } catch (e) {
        throw new ConversionError(/password/i.test(String(e)) ? "encrypted" : "corrupt", e instanceof Error ? e.message : String(e));
      }
      break;
    }
    case "docx":
    case "xlsx":
    case "pptx": {
      const zip = inspectZip(file.bytes);
      add("Internal parts", zip.entries.length);
      add("Uncompressed size", `${(zip.totalBytes / 1024 / 1024).toFixed(1)} MB`);
      if (zip.hasMacros) r.warnings.push("Contains macros (VBA). Toolnest never runs them; be careful opening this file in Office.");
      if (format === "docx") {
        add("Pages (as last saved by Word)", officeAppProperty(file.bytes, "Pages"));
        add("Words (as last saved by Word)", officeAppProperty(file.bytes, "Words"));
      }
      if (format === "xlsx") {
        const wb = readZipEntry(file.bytes, "xl/workbook.xml");
        const names = wb ? [...new TextDecoder().decode(wb).matchAll(/<(?:\w+:)?sheet\b[^>]*\bname="([^"]*)"/g)].map((m) => decodeXml(m[1]!)) : [];
        add("Sheets", names.length ? `${names.length}: ${names.join(", ")}` : null);
      }
      if (format === "pptx") add("Slides (as last saved)", officeAppProperty(file.bytes, "Slides"));
      break;
    }
    case "png":
    case "jpeg":
    case "gif": {
      const dims = imageSize(file.bytes, `image/${format}` as "image/png");
      add("Dimensions", dims ? `${dims.width} × ${dims.height} px` : "unreadable");
      break;
    }
    case "text": {
      const { text, warning } = decodeText(file.bytes);
      const hasBom = file.bytes[0] === 0xef && file.bytes[1] === 0xbb && file.bytes[2] === 0xbf;
      add("Encoding", warning ? "Not UTF-8 (read as Windows-1252)" : `UTF-8${hasBom ? " with BOM" : ""}`);
      const lines = text.split(/\r\n|\r|\n/);
      add("Lines", (text.endsWith("\n") ? lines.length - 1 : lines.length).toLocaleString());
      add("Characters", [...text].length.toLocaleString());
      add("Line endings", /\r\n/.test(text) ? "Windows (CRLF)" : /\r/.test(text) ? "Classic Mac (CR)" : /\n/.test(text) ? "Unix (LF)" : "—");
      if (["csv", "tsv"].includes(r.extension)) {
        const d = detectDelimiter(text);
        add("Detected delimiter", d === "\t" ? "Tab" : d);
      }
      if (warning) r.warnings.push(warning);
      break;
    }
    case "ole":
      r.warnings.push("This is a legacy Office file (.doc, .xls, .ppt) or a password-protected Office document. Toolnest's converters need .docx or .xlsx without a password.");
      break;
    case "zip":
      inspectZip(file.bytes);
      add("Contents", "ZIP archive (not an Office document)");
      break;
    default:
      break;
  }
}

function decodeXml(s: string) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}
