import { safeFilename } from "@/lib/export/download";
import type { ResumeDocument } from "../schemas/resume";
import { resumeFileBaseName } from "../utils/format";

/*
 * PDF export uses the browser's own print-to-PDF engine on a dedicated
 * print view that renders exactly the paginated pages shown in the editor.
 * This produces real, selectable text, working links, embedded fonts and
 * correct Unicode, unlike screenshot-based approaches.
 */

export const PRINT_READY = "atlas:print-ready";
export const PRINT_DOC = "atlas:print-doc";

export function resumePdfFilename(doc: Pick<ResumeDocument, "profile" | "title">): string {
  return safeFilename(resumeFileBaseName(doc.profile.fullName, doc.title), "Resume");
}

export function printUrl(id: string, autoPrint = true): string {
  return `/print/resume/?id=${encodeURIComponent(id)}${autoPrint ? "&print=1" : ""}`;
}

/**
 * Opens the print view in a new tab and hands it the current document via
 * postMessage, so even unsaved or in-memory documents print correctly.
 * Returns false when the browser blocked the new tab.
 */
export function openResumePrintView(doc: ResumeDocument, autoPrint = true): boolean {
  const win = window.open(printUrl(doc.id, autoPrint), "_blank");
  if (!win) return false;
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.source !== win) return;
    if (event.data?.type === PRINT_READY && event.data.id === doc.id) {
      win.postMessage({ type: PRINT_DOC, doc }, window.location.origin);
      window.removeEventListener("message", onMessage);
    }
  };
  window.addEventListener("message", onMessage);
  setTimeout(() => window.removeEventListener("message", onMessage), 60_000);
  return true;
}
