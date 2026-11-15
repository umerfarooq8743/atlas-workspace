"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ResumeDocument } from "../schemas/resume";
import { resumePdfFilename } from "../services/pdf-export";

export function ExportPdfDialog({
  open,
  onOpenChange,
  doc,
  pageCount,
  onExport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: ResumeDocument;
  pageCount?: number;
  onExport: () => void;
}) {
  const filename = `${resumePdfFilename(doc)}.pdf`;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Download as PDF</DialogTitle>
          <DialogDescription>
            Toolnest opens a print-ready view and uses your browser&apos;s built-in PDF engine. Text stays selectable, links stay clickable and nothing is uploaded.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 rounded-lg border border-border bg-surface-sunken/60 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">File name</dt>
            <dd className="truncate font-medium">{filename}</dd>
            <dt className="text-muted-foreground">Page size</dt>
            <dd className="font-medium">{doc.settings.pageSize}</dd>
            {pageCount ? (
              <>
                <dt className="text-muted-foreground">Pages</dt>
                <dd className="font-medium">{pageCount}</dd>
              </>
            ) : null}
          </dl>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-foreground">
            <li>
              In the print dialog, set <span className="font-medium text-foreground">Destination</span> to <span className="font-medium text-foreground">Save as PDF</span>.
            </li>
            <li>
              Keep <span className="font-medium text-foreground">Margins: Default</span> and <span className="font-medium text-foreground">Scale: 100%</span>. Toolnest already sets the page size and margins.
            </li>
            <li>
              If you see a date or web address on the page, turn off <span className="font-medium text-foreground">Headers and footers</span>.
            </li>
          </ol>
          <Callout tone="info" title="Best results">
            Chrome, Edge and Safari produce the most accurate PDFs. Firefox also works, but check the page count matches before saving.
          </Callout>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onExport();
              onOpenChange(false);
            }}
          >
            <FileDown /> Open print view
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

