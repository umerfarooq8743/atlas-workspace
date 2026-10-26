"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeStorageError } from "@/lib/storage/errors";
import type { ResumeDocument } from "../schemas/resume";
import { PRINT_DOC, PRINT_READY, resumePdfFilename } from "../services/pdf-export";
import { resumeRepository } from "../services/resume-repository";
import { ResumePages, type PaginationInfo } from "../templates/resume-document";

/**
 * Print-only rendering of a resume. The opener tab sends the live document
 * over postMessage; when opened directly, the document is read from
 * IndexedDB. Once fonts are loaded and pages are laid out, `data-print-ready`
 * is set (used by tests) and the print dialog opens if requested.
 */
export function ResumePrintView({ id, autoPrint }: { id: string; autoPrint: boolean }) {
  const [doc, setDoc] = useState<ResumeDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const printed = useRef(false);
  const router = useRouter();

  useEffect(() => {
    let settled = false;
    const fromStorage = () => {
      if (settled) return;
      settled = true;
      resumeRepository
        .get(id)
        .then((d) => (d ? setDoc(d) : setError("This resume isn't saved in this browser.")))
        .catch((e) => setError(describeStorageError(e)));
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === PRINT_DOC && event.data.doc?.id === id) {
        const outcome = resumeRepository.validate(event.data.doc);
        if (outcome.ok && outcome.value) {
          settled = true;
          setDoc(outcome.value);
        } else fromStorage();
      }
    };
    window.addEventListener("message", onMessage);
    if (window.opener && window.opener !== window) {
      try {
        window.opener.postMessage({ type: PRINT_READY, id }, window.location.origin);
      } catch {
        /* opener unavailable */
      }
      setTimeout(fromStorage, 1500);
    } else fromStorage();
    return () => window.removeEventListener("message", onMessage);
  }, [id]);

  useEffect(() => {
    if (!doc) return;
    document.title = resumePdfFilename(doc);
    let cancelled = false;
    void document.fonts.ready.then(() => !cancelled && setFontsReady(true));
    return () => {
      cancelled = true;
    };
  }, [doc]);

  const ready = Boolean(doc && pagination?.ready && fontsReady);

  // Browsers use the document title as the default PDF filename. Next.js may
  // restore the site title after hydration, so set it at print time too.
  const printNow = useCallback(() => {
    if (doc) document.title = resumePdfFilename(doc);
    window.print();
  }, [doc]);
  useEffect(() => {
    if (!doc) return;
    const onBeforePrint = () => (document.title = resumePdfFilename(doc));
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, [doc]);

  useEffect(() => {
    if (!ready || !autoPrint || printed.current) return;
    printed.current = true;
    const t = setTimeout(printNow, 350);
    return () => clearTimeout(t);
  }, [ready, autoPrint, printNow]);

  if (error) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-lg font-semibold">Can&apos;t open print view</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        <Button asChild variant="primary" className="mt-6">
          <Link href="/resume/">Go to resumes</Link>
        </Button>
      </div>
    );
  }

  const pageSize = doc?.settings.pageSize === "Letter" ? "letter" : "A4";

  return (
    <div className="print-root min-h-dvh bg-surface-sunken print:min-h-0" data-print-ready={ready ? "true" : "false"}>
      <style>{`@page { size: ${pageSize}; margin: 0; } @media print { html, body { background: #fff !important; } .print-toolbar { display: none !important; } .print-pages { padding: 0 !important; gap: 0 !important; } .print-root { background: #fff !important; } }`}</style>
      <div className="print-toolbar sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
        <Button variant="ghost" size="sm" onClick={() => (window.opener ? window.close() : router.push(`/resume/edit/?id=${encodeURIComponent(id)}`))}>
          <ArrowLeft /> Back to editor
        </Button>
        <p className="flex-1 text-sm text-muted-foreground">
          {ready ? (
            <>
              {pagination?.pageCount} page{pagination?.pageCount === 1 ? "" : "s"} · choose <span className="font-medium text-foreground">Save as PDF</span> in the print dialog. Turn off headers and footers if shown.
            </>
          ) : (
            "Preparing pages…"
          )}
        </p>
        <Button variant="primary" size="sm" disabled={!ready} onClick={printNow}>
          <Printer /> Print / Save as PDF
        </Button>
      </div>
      {doc && (
        <div className="print-pages flex flex-col items-center gap-6 px-4 py-8">
          <ResumePages doc={doc} onPagination={setPagination} className="flex flex-col items-center gap-6" pageClassName="shadow-paper" />
        </div>
      )}
    </div>
  );
}
