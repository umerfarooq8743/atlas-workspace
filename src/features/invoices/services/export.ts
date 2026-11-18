import { dataUrlToBlob, downloadJson, safeFilename } from "@/lib/export/download";
import { extractPalette, fitWithin, loadImage, renderToCanvas } from "@/lib/export/image";
import { pickBrandColor } from "../domain/brand";
import { DOC_TYPES, MAX_IMAGE_DATA_URL, type InvoiceDocument } from "../schemas/invoice";

/*
 * PDF export uses the browser's own print engine on the hidden
 * `.invoice-print-root` copy of the sheet (rendered by the editor), the
 * same approach as the resume builder: real selectable text, embedded
 * fonts, exact colours and no screenshots. Nothing leaves the device.
 */

export const PRINT_ROOT_CLASS = "invoice-print-root";

export function invoiceFileName(doc: Pick<InvoiceDocument, "docType" | "number" | "client">): string {
  const parts = [doc.number.trim() || DOC_TYPES[doc.docType].label, doc.client.name.trim()].filter(Boolean);
  return safeFilename(parts.join(" "), DOC_TYPES[doc.docType].label);
}

/** Opens the print dialog for the hidden print copy. Resolves when the dialog closes. */
export function printInvoice(doc: InvoiceDocument): Promise<void> {
  return new Promise((resolve) => {
    const root = document.documentElement;
    const page = document.createElement("style");
    page.textContent = "@page { size: A4; margin: 0; }";
    document.head.appendChild(page);
    const previousTitle = document.title;
    // Chrome and Edge use the document title as the suggested PDF file name.
    document.title = invoiceFileName(doc);
    root.classList.add("invoice-printing");
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      root.classList.remove("invoice-printing");
      page.remove();
      document.title = previousTitle;
      window.removeEventListener("afterprint", cleanup);
      resolve();
    };
    window.addEventListener("afterprint", cleanup);
    // Let the print-only styles apply and images decode before printing.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.print();
        setTimeout(cleanup, 1000);
      }),
    );
  });
}

export function exportInvoiceJson(doc: InvoiceDocument) {
  downloadJson({ format: "toolnest-invoice", app: "Toolnest", exportedAt: new Date().toISOString(), document: doc }, `${invoiceFileName(doc)}.toolnest-invoice`);
}

/**
 * Downscales an uploaded logo so it stays crisp in print but small in
 * storage. Transparency is kept (PNG); very large results fall back to WebP/JPEG.
 */
export async function prepareImage(file: File, maxW = 640, maxH = 260): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml|bmp)$/.test(file.type)) throw new Error("Choose a PNG, JPEG, WebP or SVG image.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That image is larger than 15 MB. Choose a smaller file.");
  const img = await loadImage(file);
  try {
    const { width, height } = fitWithin(img.naturalWidth || maxW, img.naturalHeight || maxH, maxW, maxH);
    const w = Math.min(width, img.naturalWidth || width);
    const h = Math.min(height, img.naturalHeight || height);
    for (const [type, q] of [["image/png", undefined], ["image/webp", 0.9], ["image/jpeg", 0.88]] as const) {
      // JPEG has no alpha channel: paint white first so transparent logos don't turn black.
      const canvas = renderToCanvas(img, w, h, type === "image/jpeg" ? "#ffffff" : undefined);
      const url = canvas.toDataURL(type, q);
      if (url.startsWith(`data:${type}`) && url.length <= MAX_IMAGE_DATA_URL) return url;
    }
    throw new Error("This image is too detailed to store. Try a simpler or smaller logo.");
  } finally {
    URL.revokeObjectURL(img.src);
  }
}

/** Suggests a brand colour from an uploaded logo (null when it has none, e.g. black on white). */
export async function brandColorFromLogo(dataUrl: string): Promise<string | null> {
  const img = await loadImage(await dataUrlToBlob(dataUrl));
  try {
    const { width, height } = fitWithin(img.naturalWidth || 64, img.naturalHeight || 64, 72, 72);
    const ctx = renderToCanvas(img, width, height).getContext("2d");
    if (!ctx) return null;
    return pickBrandColor(extractPalette(ctx.getImageData(0, 0, Math.max(1, width), Math.max(1, height)).data, 6));
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
