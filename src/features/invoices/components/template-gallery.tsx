"use client";

import { useMemo, useState } from "react";
import { Check, LayoutTemplate } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { INVOICE_TEMPLATES, TEMPLATE_CATEGORIES, templateSpec, type InvoiceTemplateSpec } from "../domain/templates";
import type { InvoiceDocument } from "../schemas/invoice";
import { InvoicePaper } from "./invoice-paper";

const PAPER_PX = { w: 794, h: 1123 };

/** The real A4 page, scaled down. Thumbnails are never out of sync with the export. */
export function MiniPaper({ doc, width, className }: { doc: InvoiceDocument; width: number; className?: string }) {
  const scale = width / PAPER_PX.w;
  return (
    <span aria-hidden className={cn("relative block overflow-hidden bg-white", className)} style={{ width, height: Math.round(PAPER_PX.h * scale) }}>
      <span className="pointer-events-none absolute left-0 top-0 block origin-top-left" style={{ transform: `scale(${scale})`, width: "210mm" }}>
        <InvoicePaper doc={doc} />
      </span>
    </span>
  );
}

/**
 * Choosing a template also adopts its suggested colour, unless the user
 * already picked their own (i.e. the current colour isn't the current
 * template's default), in which case their brand colour is kept.
 */
export function withTemplate(doc: InvoiceDocument, spec: InvoiceTemplateSpec): InvoiceDocument {
  const usingDefault = doc.branding.accent.toLowerCase() === templateSpec(doc.branding.template).accent.toLowerCase();
  return { ...doc, branding: { ...doc.branding, template: spec.id, accent: usingDefault ? spec.accent : doc.branding.accent } };
}

function TemplateOption({ doc, spec, selected, onPick, width }: { doc: InvoiceDocument; spec: InvoiceTemplateSpec; selected: boolean; onPick: () => void; width: number }) {
  const preview = useMemo(() => withTemplate(doc, spec), [doc, spec]);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${spec.label} template: ${spec.description}`}
      onClick={onPick}
      className={cn("invoice-template-card group relative shrink-0 overflow-hidden rounded-xl border bg-surface p-1.5 text-left transition-all", selected ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-border-strong")}
    >
      <MiniPaper doc={preview} width={width} className="rounded-md shadow-sm ring-1 ring-black/5" />
      <span className="mt-1.5 block px-0.5 text-[12px] font-medium">{spec.label}</span>
      {selected && (
        <span className="absolute right-2.5 top-2.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
          <Check className="size-3" />
        </span>
      )}
    </button>
  );
}

/** Inline strip of every template, rendered with the user's own content. */
export function TemplateStrip({ doc, onPick }: { doc: InvoiceDocument; onPick: (spec: InvoiceTemplateSpec) => void }) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2" role="radiogroup" aria-label="Invoice template">
      {INVOICE_TEMPLATES.map((spec) => (
        <TemplateOption key={spec.id} doc={doc} spec={spec} selected={doc.branding.template === spec.id} onPick={() => onPick(spec)} width={104} />
      ))}
    </div>
  );
}

export function TemplateGalleryDialog({ doc, open, onOpenChange, onPick }: { doc: InvoiceDocument; open: boolean; onOpenChange: (o: boolean) => void; onPick: (spec: InvoiceTemplateSpec) => void }) {
  const [category, setCategory] = useState<(typeof TEMPLATE_CATEGORIES)[number] | "All">("All");
  const list = category === "All" ? INVOICE_TEMPLATES : INVOICE_TEMPLATES.filter((t) => t.category === category);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LayoutTemplate className="size-4" /> {INVOICE_TEMPLATES.length} invoice templates
          </DialogTitle>
          <DialogDescription>Previewed with your own details. Every template works for invoices, quotes, receipts and proforma invoices.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Template category">
            {(["All", ...TEMPLATE_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cn("h-7 rounded-full border px-3 text-xs font-medium transition-colors", category === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:text-foreground")}
              >
                {c}
                <span className="ml-1 opacity-60">{c === "All" ? INVOICE_TEMPLATES.length : INVOICE_TEMPLATES.filter((t) => t.category === c).length}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label="Invoice template">
            {list.map((spec) => (
              <div key={spec.id} className="flex flex-col">
                <TemplateOption
                  doc={doc}
                  spec={spec}
                  selected={doc.branding.template === spec.id}
                  width={172}
                  onPick={() => {
                    onPick(spec);
                    onOpenChange(false);
                  }}
                />
                <span className="mt-1 px-1 text-[11px] leading-snug text-muted-foreground">{spec.description}</span>
              </div>
            ))}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
