import { renderDesignToCanvas } from "@/features/banners/canvas/export";
import type { BannerDesign } from "@/features/banners/schemas/banner";
import { layoutSheet, MM_TO_PT, type SheetId } from "../domain/imposition";

/*
 * Print-ready PDF for card designs. The artwork is rendered at its 300 DPI
 * preset size (the same renderer as the editor) and placed at exact
 * physical size: either one card per page, or tiled on an A4 / Letter
 * sheet with crop marks so it can be printed at home or a print shop and
 * cut straight.
 */

export type PrintMode = "single" | "sheet";

export async function buildPrintPdf(design: BannerDesign, physical: { widthMm: number; heightMm: number }, mode: PrintMode, sheet: SheetId = "a4"): Promise<Uint8Array> {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const canvas = await renderDesignToCanvas(design, 1, "#ffffff");
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't render the card."))), "image/png"));
  const pdf = await PDFDocument.create();
  pdf.setTitle(design.title);
  pdf.setCreator("Toolnest Card Studio");
  const image = await pdf.embedPng(new Uint8Array(await png.arrayBuffer()));

  const w = physical.widthMm * MM_TO_PT;
  const h = physical.heightMm * MM_TO_PT;
  if (mode === "single") {
    const page = pdf.addPage([w, h]);
    page.drawImage(image, { x: 0, y: 0, width: w, height: h });
    return pdf.save();
  }

  const layout = layoutSheet(physical.widthMm, physical.heightMm, sheet);
  if (!layout.placements.length) throw new Error("This card is larger than the sheet. Choose single-card PDF instead.");
  const pageH = layout.pageHeight * MM_TO_PT;
  const page = pdf.addPage([layout.pageWidth * MM_TO_PT, pageH]);
  // PDF origin is bottom-left; layout is top-left.
  for (const p of layout.placements) {
    page.drawImage(image, { x: p.x * MM_TO_PT, y: pageH - (p.y + p.height) * MM_TO_PT, width: w, height: h });
  }
  for (const [x1, y1, x2, y2] of layout.marks) {
    page.drawLine({ start: { x: x1 * MM_TO_PT, y: pageH - y1 * MM_TO_PT }, end: { x: x2 * MM_TO_PT, y: pageH - y2 * MM_TO_PT }, thickness: 0.4, color: rgb(0, 0, 0) });
  }
  return pdf.save();
}
