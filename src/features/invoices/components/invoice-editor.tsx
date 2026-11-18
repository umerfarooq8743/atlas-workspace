"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  CheckCircle2,
  CircleAlert,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileJson,
  ImagePlus,
  LayoutTemplate,
  ListPlus,
  MoreHorizontal,
  Palette,
  PenLine,
  Plus,
  Printer,
  ReceiptText,
  Repeat2,
  Signature,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { SaveStatus } from "@/components/common/save-status";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Segmented, Switch } from "@/components/ui/primitives";
import { useAutosave } from "@/hooks/use-autosave";
import { useHotkeys } from "@/hooks/use-browser";
import { useCollection } from "@/hooks/use-repository";
import { pickFiles } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, moveItem } from "@/lib/utils";
import { computeTotals, dueDateFor, effectiveStatus, formatMoney, invoiceTitle, STATUS_META } from "../domain/calc";
import { convertDocument, knownClients, readinessIssues } from "../domain/smart";
import { ACCENTS, CURRENCIES, createLineItem, DOC_TYPES, LOGO_SIZES, PAYMENT_TERMS, todayIso, type DocType, type InvoiceDocument, type InvoiceStatus, type LineItem, type LogoSize, type Party, type PaymentTerms, invoiceRepository } from "../schemas/invoice";
import { INVOICE_TEMPLATES, templateSpec } from "../domain/templates";
import { TemplateGalleryDialog, TemplateStrip, withTemplate } from "./template-gallery";
import { brandColorFromLogo, exportInvoiceJson, prepareImage, printInvoice } from "../services/export";
import { InvoicePaper } from "./invoice-paper";
import { SignaturePad } from "./signature-pad";

/* --------------------------------- Helpers --------------------------------- */

function Section({ icon, title, description, action, children, id }: { icon: ReactNode; title: string; description?: string; action?: ReactNode; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="invoice-section rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary [&_svg]:size-4">{icon}</span>
          <div className="min-w-0">
            <h2 id={id} className="font-display text-[15px] leading-tight">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Numeric input that lets people type freely ("1.", "") and commits a clean number. */
function NumberInput({ value, onChange, id, min = 0, max, step = "any", className, "aria-label": ariaLabel, suffix }: { value: number; onChange: (n: number) => void; id?: string; min?: number; max?: number; step?: string; className?: string; "aria-label"?: string; suffix?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (Number.isFinite(value) ? String(value) : "");
  return (
    <div className="relative">
      <Input
        id={id}
        aria-label={ariaLabel}
        inputMode="decimal"
        value={shown}
        className={cn("tabular-nums", suffix && "pr-7", className)}
        onFocus={(e) => {
          setDraft(shown);
          e.currentTarget.select();
        }}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const text = e.target.value.replace(",", ".");
          if (!/^\d*\.?\d*$/.test(text)) return;
          setDraft(text);
          let n = text === "" || text === "." ? 0 : Number(text);
          if (!Number.isFinite(n)) return;
          n = Math.max(min, max !== undefined ? Math.min(max, n) : n);
          onChange(n);
        }}
        data-step={step}
      />
      {suffix && <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground">{suffix}</span>}
    </div>
  );
}

/** Scales the A4 sheet to the available width while keeping layout exact. */
function ScaledPaper({ doc }: { doc: InvoiceDocument }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 0.6, height: 1123 * 0.6 });
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const paperWidth = i.offsetWidth || 794;
      const scale = Math.min(1, o.clientWidth / paperWidth);
      setBox({ scale, height: i.offsetHeight * scale });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="w-full" style={{ height: box.height }}>
      <div ref={inner} className="origin-top-left" style={{ transform: `scale(${box.scale})`, width: "210mm" }}>
        <InvoicePaper doc={doc} className="rounded-sm shadow-[0_30px_80px_-30px_rgba(15,23,42,0.45),0_0_0_1px_rgba(15,23,42,0.06)]" />
      </div>
    </div>
  );
}

const STATUS_LABELS: Record<DocType, Record<InvoiceStatus, string>> = {
  invoice: { draft: "Draft", sent: "Sent", paid: "Paid", void: "Void" },
  proforma: { draft: "Draft", sent: "Sent", paid: "Paid", void: "Void" },
  quote: { draft: "Draft", sent: "Sent", paid: "Accepted", void: "Declined" },
  receipt: { draft: "Draft", sent: "Issued", paid: "Paid", void: "Void" },
};

/* --------------------------------- Editor ---------------------------------- */

export function InvoiceEditor({ initial }: { initial: InvoiceDocument }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [doc, setDoc] = useState<InvoiceDocument>(initial);
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [signing, setSigning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const history = useCollection(invoiceRepository);
  const others = useMemo(() => history.items.filter((d) => d.id !== doc.id), [history.items, doc.id]);
  const clients = useMemo(() => knownClients(others), [others]);
  const totals = useMemo(() => computeTotals(doc), [doc]);
  const today = todayIso();
  const status = effectiveStatus(doc, totals, today);
  const issues = useMemo(() => readinessIssues(doc, totals), [doc, totals]);
  const meta = DOC_TYPES[doc.docType];
  const money = (n: number) => formatMoney(n, doc.currency);

  const save = useCallback((d: InvoiceDocument) => invoiceRepository.save(d), []);
  const autosave = useAutosave(doc, save, { delay: 600 });

  const update = useCallback((fn: (d: InvoiceDocument) => InvoiceDocument) => {
    setDoc((d) => {
      const next = fn(d);
      return { ...next, title: invoiceTitle(next) };
    });
  }, []);
  const set = <K extends keyof InvoiceDocument>(key: K, value: InvoiceDocument[K]) => update((d) => ({ ...d, [key]: value }));
  const setParty = (who: "sender" | "client", key: keyof Party, value: string) => update((d) => ({ ...d, [who]: { ...d[who], [key]: value } }));
  const setItem = (id: string, patch: Partial<LineItem>) => update((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));

  const download = useCallback(async () => {
    await autosave.flush();
    if (issues.some((i) => i.level === "error")) toast.warning("Heads up: some details are still missing. Check the list above the preview.");
    toast.info("Choose “Save as PDF” as the destination to download your file.", { id: "invoice-pdf-hint" });
    await printInvoice(doc);
  }, [autosave, doc, issues]);

  useHotkeys({ "mod+s": () => void autosave.flush().then((ok) => ok && toast.success("Saved")), "mod+p": () => void download() }, { allowInInputs: true });

  const markPaid = () =>
    update((d) => ({ ...d, status: "paid", paidAt: Date.now(), amountPaid: d.docType === "quote" ? d.amountPaid : computeTotals(d).total }));

  const openCopy = async (copy: InvoiceDocument, message: string) => {
    try {
      await autosave.flush();
      const saved = await invoiceRepository.create(copy);
      toast.success(message);
      router.push(`/invoices/?id=${encodeURIComponent(saved.id)}`);
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  const duplicate = () => {
    const copy = convertDocument(doc, doc.docType, history.items, today);
    return openCopy({ ...copy, reference: doc.reference }, `Duplicated as ${copy.number}`);
  };
  const convert = (to: DocType) => {
    const copy = convertDocument(doc, to, history.items, today);
    return openCopy(copy, `Created ${DOC_TYPES[to].label.toLowerCase()} ${copy.number}`);
  };

  const remove = async () => {
    const ok = await confirm({ title: `Delete ${doc.number || "this document"}?`, description: "It will be removed from this browser. This can't be undone unless you have a backup.", confirmLabel: "Delete", tone: "destructive" });
    if (!ok) return;
    try {
      await invoiceRepository.delete(doc.id);
      router.push("/invoices/");
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  const addLogo = async (file: File | undefined) => {
    if (!file) return;
    try {
      const logo = await prepareImage(file);
      update((d) => ({ ...d, branding: { ...d.branding, logo } }));
      const color = await brandColorFromLogo(logo).catch(() => null);
      if (color) {
        toast.success("Logo added", {
          description: "Want the invoice to match your logo?",
          action: { label: "Use logo colour", onClick: () => update((d) => ({ ...d, branding: { ...d.branding, accent: color } })) },
        });
      } else toast.success("Logo added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't use that image");
    }
  };
  const uploadLogo = async () => {
    const [file] = await pickFiles("image/png,image/jpeg,image/webp,image/svg+xml,image/gif");
    await addLogo(file);
  };
  const matchLogo = async () => {
    if (!doc.branding.logo) return;
    const color = await brandColorFromLogo(doc.branding.logo).catch(() => null);
    if (color) update((d) => ({ ...d, branding: { ...d.branding, accent: color } }));
    else toast.info("This logo has no strong colour to match. Pick a colour below instead.");
  };
  const uploadSignature = async () => {
    const [file] = await pickFiles("image/png,image/jpeg,image/webp");
    if (!file) return;
    try {
      const image = await prepareImage(file, 600, 200);
      update((d) => ({ ...d, signature: { ...d.signature, image } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't use that image");
    }
  };

  const pickClient = (name: string) => {
    const match = clients.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
    update((d) => ({ ...d, client: match && !d.client.email && !d.client.address ? { ...match, name } : { ...d.client, name } }));
  };

  const changeType = (docType: DocType) =>
    update((d) => {
      const prefixOld = DOC_TYPES[d.docType].prefix;
      const keepsDefaultNumber = new RegExp(`^${prefixOld}-\\d+$`, "i").test(d.number.trim());
      const number = keepsDefaultNumber ? d.number.replace(new RegExp(`^${prefixOld}`, "i"), DOC_TYPES[docType].prefix) : d.number;
      return { ...d, docType, number, status: docType === "receipt" ? "paid" : d.status };
    });

  /* ---------------------------------- Toolbar -------------------------------- */
  const toolbar = (
    <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-border bg-background/85 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon-sm" aria-label="All invoices">
          <Link href="/invoices/">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate font-display text-base sm:text-lg">{doc.number || meta.label}</h1>
            <Badge tone={STATUS_META[status].tone}>{STATUS_META[status].label}</Badge>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {meta.label}
            {doc.client.name && <> · {doc.client.name}</>} · <span className="tabular-nums">{money(totals.total)}</span>
          </p>
        </div>
        <SaveStatus status={autosave} className="hidden sm:flex" />
        {(doc.docType === "invoice" || doc.docType === "proforma") && status !== "paid" && status !== "void" && (
          <Button variant="secondary" size="sm" onClick={markPaid} className="hidden md:inline-flex">
            <CheckCircle2 /> Mark as paid
          </Button>
        )}
        {doc.docType === "quote" && (
          <Button variant="secondary" size="sm" onClick={() => void convert("invoice")} className="hidden md:inline-flex">
            <Repeat2 /> Convert to invoice
          </Button>
        )}
        <Button variant="primary" size="sm" onClick={() => void download()}>
          <Download /> <span className="hidden sm:inline">Download PDF</span>
          <span className="sm:hidden">PDF</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="icon-sm" aria-label="More actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => void download()}>
              <Printer /> Print
            </DropdownMenuItem>
            {(doc.docType === "invoice" || doc.docType === "proforma") && status !== "paid" && (
              <DropdownMenuItem onSelect={markPaid}>
                <CheckCircle2 /> Mark as paid
              </DropdownMenuItem>
            )}
            {doc.docType !== "invoice" && doc.docType !== "receipt" && (
              <DropdownMenuItem onSelect={() => void convert("invoice")}>
                <Repeat2 /> Convert to invoice
              </DropdownMenuItem>
            )}
            {doc.docType === "invoice" && (
              <DropdownMenuItem onSelect={() => void convert("receipt")}>
                <ReceiptText /> Create receipt
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => void duplicate()}>
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exportInvoiceJson(doc)}>
              <FileJson /> Export as file
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void remove()} className="text-destructive focus:text-destructive">
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Segmented
        className="mt-3 lg:hidden"
        label="Editor view"
        value={mobileView}
        onValueChange={setMobileView}
        options={[
          { value: "edit", label: "Edit", icon: <PenLine className="size-3.5" /> },
          { value: "preview", label: "Preview", icon: <Eye className="size-3.5" /> },
        ]}
      />
    </div>
  );

  /* ----------------------------------- Form ---------------------------------- */
  const form = (
    <div className={cn("min-w-0 space-y-4", mobileView === "preview" && "hidden lg:block")}>
      <Section id="inv-doc" icon={<SlidersHorizontal />} title="Document" description="Type, numbering, dates and currency">
        <Segmented
          className="mb-4 w-full [&>*]:flex-1"
          label="Document type"
          value={doc.docType}
          onValueChange={changeType}
          options={(Object.keys(DOC_TYPES) as DocType[]).map((t) => ({ value: t, label: t === "proforma" ? "Proforma" : DOC_TYPES[t].label === "Quotation" ? "Quote" : DOC_TYPES[t].label }))}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Number" htmlFor="inv-number">
            <Input id="inv-number" value={doc.number} maxLength={40} onChange={(e) => set("number", e.target.value)} />
          </Field>
          <Field label="Reference / PO" htmlFor="inv-ref" optional>
            <Input id="inv-ref" value={doc.reference} maxLength={80} placeholder="PO-2291" onChange={(e) => set("reference", e.target.value)} />
          </Field>
          <Field label="Issue date" htmlFor="inv-issue">
            <Input id="inv-issue" type="date" value={doc.issueDate} onChange={(e) => e.target.value && update((d) => ({ ...d, issueDate: e.target.value, dueDate: dueDateFor(e.target.value, d.terms, d.dueDate) }))} />
          </Field>
          {doc.docType !== "receipt" && (
            <Field label="Payment terms" htmlFor="inv-terms">
              <NativeSelect id="inv-terms" value={doc.terms} onChange={(e) => update((d) => ({ ...d, terms: e.target.value as PaymentTerms, dueDate: dueDateFor(d.issueDate, e.target.value as PaymentTerms, d.dueDate || d.issueDate) }))}>
                {(Object.keys(PAYMENT_TERMS) as PaymentTerms[]).map((k) => (
                  <option key={k} value={k}>
                    {PAYMENT_TERMS[k].label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          {doc.docType !== "receipt" && (
            <Field label={meta.dueLabel} htmlFor="inv-due">
              <Input id="inv-due" type="date" value={doc.dueDate} min={doc.issueDate} onChange={(e) => update((d) => ({ ...d, dueDate: e.target.value, terms: "custom" }))} />
            </Field>
          )}
          <Field label="Currency" htmlFor="inv-currency">
            <NativeSelect id="inv-currency" value={doc.currency} onChange={(e) => set("currency", e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Status" htmlFor="inv-status">
            <NativeSelect id="inv-status" value={doc.status} onChange={(e) => update((d) => ({ ...d, status: e.target.value as InvoiceStatus, paidAt: e.target.value === "paid" ? (d.paidAt ?? Date.now()) : null }))}>
              {(["draft", "sent", "paid", "void"] as const).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[doc.docType][s]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      </Section>

      <Section id="inv-brand" icon={<ImagePlus />} title="Brand" description="Your company logo, template and colours">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div
            role="button"
            tabIndex={0}
            onClick={() => void uploadLogo()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                void uploadLogo();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void addLogo(e.dataTransfer.files[0]);
            }}
            aria-label={doc.branding.logo ? "Replace company logo" : "Upload company logo"}
            className={cn("group relative flex min-h-28 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed p-4 text-center transition-colors", dragging ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50 hover:bg-accent/40")}
          >
            {doc.branding.logo ? (
              <>
                <img src={doc.branding.logo} alt="Your logo" className="max-h-20 max-w-[85%] object-contain" />
                <span className="absolute inset-x-0 bottom-0 bg-foreground/70 py-1 text-[11px] font-medium text-background opacity-0 transition-opacity group-hover:opacity-100">Click or drop to replace</span>
              </>
            ) : (
              <span className="flex flex-col items-center gap-1.5 text-sm">
                <Upload className="size-5 text-primary" />
                <span className="font-medium">Add your company logo</span>
                <span className="text-xs text-muted-foreground">Drop an image here or click. PNG, JPG, SVG or WebP</span>
              </span>
            )}
          </div>
          {doc.branding.logo && (
            <div className="flex flex-col gap-2 sm:w-44">
              <Segmented
                label="Logo size"
                value={doc.branding.logoSize}
                onValueChange={(v: LogoSize) => update((d) => ({ ...d, branding: { ...d.branding, logoSize: v } }))}
                options={(Object.keys(LOGO_SIZES) as LogoSize[]).map((k) => ({ value: k, label: LOGO_SIZES[k] }))}
              />
              <Button variant="secondary" size="sm" onClick={() => void matchLogo()}>
                <Palette /> Match logo colour
              </Button>
              <Button variant="destructive-ghost" size="sm" onClick={() => update((d) => ({ ...d, branding: { ...d.branding, logo: null } }))}>
                <X /> Remove logo
              </Button>
            </div>
          )}
        </div>
        <div className="mt-5 flex items-center justify-between gap-2">
          <p className="text-[13px] font-medium">
            Template <span className="text-muted-foreground">· {templateSpec(doc.branding.template).label}</span>
          </p>
          <Button variant="link" size="xs" onClick={() => setGalleryOpen(true)}>
            <LayoutTemplate /> Browse all {INVOICE_TEMPLATES.length}
          </Button>
        </div>
        <div className="mt-2">
          <TemplateStrip doc={doc} onPick={(spec) => update((d) => withTemplate(d, spec))} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Brand colour">
          {ACCENTS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={doc.branding.accent.toLowerCase() === c}
              aria-label={`Brand colour ${c}`}
              onClick={() => update((d) => ({ ...d, branding: { ...d.branding, accent: c } }))}
              className={cn("size-7 rounded-full border-2 border-surface shadow-sm ring-offset-2 ring-offset-surface transition-transform hover:scale-110", doc.branding.accent.toLowerCase() === c && "ring-2 ring-foreground/60")}
              style={{ background: c }}
            />
          ))}
          <label className="relative flex size-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-border-strong text-muted-foreground hover:text-foreground" title="Custom colour">
            <Plus className="size-3.5" />
            <input type="color" aria-label="Custom brand colour" value={doc.branding.accent} onChange={(e) => update((d) => ({ ...d, branding: { ...d.branding, accent: e.target.value } }))} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
          <span className="ml-1 font-mono text-[11px] uppercase text-muted-foreground">{doc.branding.accent}</span>
        </div>
      </Section>

      <Section
        id="inv-from"
        icon={<Building2 />}
        title="Your business"
        description="Saved and reused on your next invoice"
      >
        <PartyFields party={doc.sender} prefix="from" onChange={(k, v) => setParty("sender", k, v)} withWebsite />
      </Section>

      <Section id="inv-to" icon={<UserRound />} title={meta.partyLabel} description={clients.length ? `${clients.length} saved client${clients.length === 1 ? "" : "s"}: start typing a name` : "Who is this for?"}>
        <datalist id="inv-clients">
          {clients.map((c) => (
            <option key={c.name} value={c.name} />
          ))}
        </datalist>
        <PartyFields party={doc.client} prefix="to" onChange={(k, v) => (k === "name" ? pickClient(v) : setParty("client", k, v))} nameList="inv-clients" />
      </Section>

      <Section
        id="inv-items"
        icon={<ListPlus />}
        title="Line items"
        description={`${doc.items.length} item${doc.items.length === 1 ? "" : "s"} · ${money(totals.subtotal)} before tax`}
        action={
          <Button variant="soft" size="xs" onClick={() => update((d) => ({ ...d, items: [...d.items, createLineItem({ taxPct: d.items.at(-1)?.taxPct ?? 0 })] }))} disabled={doc.items.length >= 200}>
            <Plus /> Add item
          </Button>
        }
      >
        <ol className="space-y-3">
          {doc.items.map((item, i) => (
            <li key={item.id} className="invoice-item group rounded-xl border border-border bg-background/60 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-2 w-5 shrink-0 text-center font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1 space-y-2">
                  <Input aria-label={`Item ${i + 1} description`} value={item.description} maxLength={300} placeholder="Description, e.g. Website design" onChange={(e) => setItem(item.id, { description: e.target.value })} className="font-medium" />
                  <Textarea aria-label={`Item ${i + 1} details`} value={item.details} maxLength={1000} rows={1} placeholder="Details (optional)" onChange={(e) => setItem(item.id, { details: e.target.value })} className="min-h-9 resize-y text-[13px]" />
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[0.8fr_1.2fr_0.8fr_0.8fr_1.1fr]">
                    <label className="space-y-1">
                      <span className="text-[11px] text-muted-foreground">Qty</span>
                      <NumberInput aria-label={`Item ${i + 1} quantity`} value={item.quantity} max={1e9} onChange={(n) => setItem(item.id, { quantity: n })} />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-muted-foreground">Rate</span>
                      <NumberInput aria-label={`Item ${i + 1} rate`} value={item.unitPrice} max={1e12} onChange={(n) => setItem(item.id, { unitPrice: n })} />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-muted-foreground">Disc.</span>
                      <NumberInput aria-label={`Item ${i + 1} discount percent`} value={item.discountPct} max={100} suffix="%" onChange={(n) => setItem(item.id, { discountPct: n })} />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-muted-foreground">Tax</span>
                      <NumberInput aria-label={`Item ${i + 1} tax percent`} value={item.taxPct} max={100} suffix="%" onChange={(n) => setItem(item.id, { taxPct: n })} />
                    </label>
                    <div className="col-span-2 space-y-1 text-right sm:col-span-1">
                      <span className="text-[11px] text-muted-foreground">Amount</span>
                      <p className="flex h-9 items-center justify-end font-semibold tabular-nums">{money(totals.lines[i]?.amount ?? 0)}</p>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-0.5 opacity-70 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <Button variant="ghost" size="icon-xs" aria-label={`Move item ${i + 1} up`} disabled={i === 0} onClick={() => update((d) => ({ ...d, items: moveItem(d.items, i, i - 1) }))}>
                    <ArrowUp />
                  </Button>
                  <Button variant="ghost" size="icon-xs" aria-label={`Move item ${i + 1} down`} disabled={i === doc.items.length - 1} onClick={() => update((d) => ({ ...d, items: moveItem(d.items, i, i + 1) }))}>
                    <ArrowDown />
                  </Button>
                  <Button variant="ghost" size="icon-xs" aria-label={`Duplicate item ${i + 1}`} disabled={doc.items.length >= 200} onClick={() => update((d) => ({ ...d, items: [...d.items.slice(0, i + 1), { ...item, id: createLineItem().id }, ...d.items.slice(i + 1)] }))}>
                    <Copy />
                  </Button>
                  <Button variant="destructive-ghost" size="icon-xs" aria-label={`Remove item ${i + 1}`} onClick={() => update((d) => ({ ...d, items: d.items.filter((x) => x.id !== item.id) }))}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {doc.items.length === 0 && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No items yet. Add your first product or service.</p>}
        <Button variant="secondary" className="mt-3 w-full border-dashed" onClick={() => update((d) => ({ ...d, items: [...d.items, createLineItem({ taxPct: d.items.at(-1)?.taxPct ?? 0 })] }))} disabled={doc.items.length >= 200}>
          <Plus /> Add line item
        </Button>
      </Section>

      <Section id="inv-totals" icon={<CreditCard />} title="Totals & payment" description="Discounts, shipping, payments received and how to pay">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Discount" htmlFor="inv-discount">
            <div className="flex gap-1.5">
              <NumberInput id="inv-discount" value={doc.discount.value} max={doc.discount.type === "percent" ? 100 : 1e12} onChange={(n) => update((d) => ({ ...d, discount: { ...d.discount, value: n } }))} />
              <NativeSelect aria-label="Discount type" className="w-[4.5rem] shrink-0" value={doc.discount.type} onChange={(e) => update((d) => ({ ...d, discount: { type: e.target.value as "percent" | "amount", value: e.target.value === "percent" ? Math.min(d.discount.value, 100) : d.discount.value } }))}>
                <option value="percent">%</option>
                <option value="amount">{doc.currency}</option>
              </NativeSelect>
            </div>
          </Field>
          <Field label="Shipping" htmlFor="inv-shipping">
            <NumberInput id="inv-shipping" value={doc.shipping} max={1e12} onChange={(n) => set("shipping", n)} />
          </Field>
          {doc.docType !== "receipt" && doc.docType !== "quote" && (
            <Field label="Amount paid" htmlFor="inv-paid">
              <NumberInput id="inv-paid" value={doc.amountPaid} max={1e12} onChange={(n) => set("amountPaid", n)} />
            </Field>
          )}
        </div>

        <dl className="mt-4 space-y-1.5 rounded-xl bg-muted/60 p-4 text-sm">
          <Row k="Subtotal" v={money(totals.subtotal)} />
          {totals.lineDiscounts > 0 && <Row k="Item discounts" v={`−${money(totals.lineDiscounts)}`} />}
          {totals.invoiceDiscount > 0 && <Row k="Discount" v={`−${money(totals.invoiceDiscount)}`} />}
          {totals.taxes.map((t) => (
            <Row key={t.rate} k={`Tax ${t.rate}%`} v={money(t.amount)} />
          ))}
          {totals.shipping > 0 && <Row k="Shipping" v={money(totals.shipping)} />}
          <div className="!mt-2.5 flex items-baseline justify-between border-t border-border pt-2.5">
            <dt className="font-semibold">Total</dt>
            <dd className="font-display text-xl tabular-nums">{money(totals.total)}</dd>
          </div>
          {totals.paid > 0 && doc.docType !== "receipt" && <Row k="Balance due" v={money(totals.balance)} strong />}
        </dl>

        {doc.docType !== "receipt" && (
          <div className="mt-4 grid gap-3">
            <Field label="Payment instructions" htmlFor="inv-pay" hint="Bank details, wallet numbers, or anything your client needs to pay you.">
              <Textarea id="inv-pay" rows={3} maxLength={1000} value={doc.payment.instructions} placeholder={"Bank: Meezan Bank\nAccount title: Your Business\nIBAN: PK00 MEZN 0000 0000 0000 0000"} onChange={(e) => update((d) => ({ ...d, payment: { ...d.payment, instructions: e.target.value } }))} />
            </Field>
            <Field label="Payment link" htmlFor="inv-link" optional hint="Stripe, PayPal, Wise, Payoneer, Raast or any URL. Shown as a scannable QR code.">
              <div className="flex items-center gap-3">
                <Input id="inv-link" value={doc.payment.link} maxLength={500} placeholder="https://paypal.me/yourname" onChange={(e) => update((d) => ({ ...d, payment: { ...d.payment, link: e.target.value } }))} />
                <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={doc.payment.showQr} onCheckedChange={(v) => update((d) => ({ ...d, payment: { ...d.payment, showQr: v } }))} aria-label="Show QR code" />
                  QR
                </label>
              </div>
            </Field>
          </div>
        )}
      </Section>

      <Section id="inv-notes" icon={<StickyNote />} title="Notes & terms">
        <div className="grid gap-3">
          <Field label="Note to client" htmlFor="inv-notes-text" optional>
            <Textarea id="inv-notes-text" rows={2} maxLength={2000} value={doc.notes} placeholder="Thank you for your business!" onChange={(e) => set("notes", e.target.value)} />
          </Field>
          <Field label="Terms & conditions" htmlFor="inv-terms-text" optional>
            <Textarea id="inv-terms-text" rows={3} maxLength={3000} value={doc.termsText} onChange={(e) => set("termsText", e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section
        id="inv-sign"
        icon={<Signature />}
        title="Signature"
        description="Draw or upload; it's stored only on this device"
        action={
          doc.signature.image ? (
            <Button variant="ghost" size="xs" onClick={() => update((d) => ({ ...d, signature: { ...d.signature, image: null } }))}>
              <X /> Remove
            </Button>
          ) : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          {doc.signature.image ? (
             
            <img src={doc.signature.image} alt="Your signature" className="h-14 max-w-48 rounded-lg border border-border bg-white object-contain p-1.5" />
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => setSigning(true)}>
                <PenLine /> Draw signature
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void uploadSignature()}>
                <Upload /> Upload image
              </Button>
            </>
          )}
        </div>
        <Field label="Signed by" htmlFor="inv-signer" optional className="mt-3">
          <Input id="inv-signer" value={doc.signature.name} maxLength={120} placeholder="Name, title" onChange={(e) => update((d) => ({ ...d, signature: { ...d.signature, name: e.target.value } }))} />
        </Field>
      </Section>
    </div>
  );

  /* --------------------------------- Preview --------------------------------- */
  const errors = issues.filter((i) => i.level === "error");
  const preview = (
    <aside aria-label="Live preview" className={cn("min-w-0 lg:sticky lg:top-[5.5rem] lg:self-start", mobileView === "edit" && "hidden lg:block")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <LayoutTemplate className="size-3.5" /> Live preview · A4 · {templateSpec(doc.branding.template).label}
        </p>
        {issues.length === 0 ? (
          <span className="flex items-center gap-1.5 text-xs font-medium text-success">
            <CheckCircle2 className="size-3.5" /> Ready to send
          </span>
        ) : (
          <details className="group relative text-xs">
            <summary className={cn("flex cursor-pointer list-none items-center gap-1.5 font-medium", errors.length ? "text-warning" : "text-muted-foreground")}>
              <CircleAlert className="size-3.5" /> {issues.length} thing{issues.length === 1 ? "" : "s"} to check
            </summary>
            <ul className="absolute right-0 z-10 mt-2 w-64 space-y-1.5 rounded-xl border border-border bg-popover p-3 shadow-lg">
              {issues.map((i) => (
                <li key={i.message} className="flex gap-2">
                  <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", i.level === "error" ? "bg-warning" : "bg-muted-foreground/50")} />
                  {i.message}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="invoice-stage rounded-2xl border border-border p-3 sm:p-5">
        <ScaledPaper doc={doc} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Stat label="Total" value={money(totals.total)} />
        <Stat label={doc.docType === "quote" ? "Valid until" : "Balance"} value={doc.docType === "quote" ? doc.dueDate || "—" : money(totals.balance)} />
        <Stat label="Tax" value={money(totals.tax)} />
      </div>
    </aside>
  );

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 pb-16 sm:px-6 lg:px-8">
      {toolbar}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] xl:gap-8">
        {form}
        {preview}
      </div>
      {/* Only rendered client-side (after the document loads from IndexedDB), so document is available. */}
      {typeof document !== "undefined" &&
        createPortal(
          <div className="invoice-print-root" aria-hidden>
            <InvoicePaper doc={doc} />
          </div>,
          document.body,
        )}
      <TemplateGalleryDialog doc={doc} open={galleryOpen} onOpenChange={setGalleryOpen} onPick={(spec) => update((d) => withTemplate(d, spec))} />
      <Dialog open={signing} onOpenChange={setSigning}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Draw your signature</DialogTitle>
            <DialogDescription>It is saved with this document on your device only.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <SignaturePad
              onCancel={() => setSigning(false)}
              onSave={(image) => {
                update((d) => ({ ...d, signature: { ...d.signature, image } }));
                setSigning(false);
              }}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "font-semibold" : "text-muted-foreground")}>
      <dt>{k}</dt>
      <dd className="tabular-nums text-foreground">{v}</dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-2 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function PartyFields({ party, prefix, onChange, withWebsite, nameList }: { party: Party; prefix: string; onChange: (key: keyof Party, value: string) => void; withWebsite?: boolean; nameList?: string }) {
  const id = (k: string) => `inv-${prefix}-${k}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Name" htmlFor={id("name")} className="sm:col-span-2">
        <Input id={id("name")} list={nameList} autoComplete="off" value={party.name} maxLength={160} placeholder={prefix === "from" ? "Your business name" : "Client or company name"} onChange={(e) => onChange("name", e.target.value)} />
      </Field>
      <Field label="Email" htmlFor={id("email")} optional>
        <Input id={id("email")} type="email" value={party.email} maxLength={200} onChange={(e) => onChange("email", e.target.value)} />
      </Field>
      <Field label="Phone" htmlFor={id("phone")} optional>
        <Input id={id("phone")} type="tel" value={party.phone} maxLength={60} onChange={(e) => onChange("phone", e.target.value)} />
      </Field>
      <Field label="Address" htmlFor={id("address")} optional className="sm:col-span-2">
        <Textarea id={id("address")} rows={2} value={party.address} maxLength={600} onChange={(e) => onChange("address", e.target.value)} />
      </Field>
      <Field label="Tax / VAT / NTN" htmlFor={id("tax")} optional>
        <Input id={id("tax")} value={party.taxId} maxLength={80} onChange={(e) => onChange("taxId", e.target.value)} />
      </Field>
      {withWebsite && (
        <Field label="Website" htmlFor={id("web")} optional>
          <Input id={id("web")} value={party.website} maxLength={200} onChange={(e) => onChange("website", e.target.value)} />
        </Field>
      )}
    </div>
  );
}
