"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlarmClock,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileCheck2,
  FileClock,
  FileDown,
  FileSignature,
  ImagePlus,
  MoreHorizontal,
  PenLine,
  Plus,
  QrCode,
  ReceiptText,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge, Callout, Skeleton } from "@/components/ui/display";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Segmented } from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-repository";
import { downloadText } from "@/lib/export/download";
import { describeStorageError, StorageError } from "@/lib/storage/errors";
import { cn } from "@/lib/utils";
import { computeTotals, effectiveStatus, formatDate, formatMoney, STATUS_META, type EffectiveStatus } from "../domain/calc";
import { convertDocument, draftFromHistory, invoicesToCsv, invoiceStats, sampleInvoice } from "../domain/smart";
import { DOC_TYPES, invoiceRepository, todayIso, type DocType, type InvoiceDocument } from "../schemas/invoice";
import { INVOICE_TEMPLATES, templateSpec } from "../domain/templates";
import { InvoiceEditor } from "./invoice-editor";
import { MiniPaper, withTemplate } from "./template-gallery";

/** /invoices/ — dashboard, or the editor with ?id=, or a fresh draft with ?new=<type>. */
export function InvoiceApp() {
  const params = useSearchParams();
  const id = params.get("id");
  const fresh = params.get("new");
  if (id) return <OpenInvoice key={id} id={id} />;
  if (fresh) return <CreateInvoice key={fresh} type={fresh in DOC_TYPES ? (fresh as DocType) : "invoice"} sample={params.get("sample") === "1"} />;
  return <InvoiceList />;
}

function EditorSkeleton() {
  return (
    <div className="mx-auto grid max-w-[1500px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-2 lg:px-8" aria-busy="true" aria-label="Loading invoice">
      <div className="space-y-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
      <Skeleton className="hidden aspect-[210/297] lg:block" />
    </div>
  );
}

function CreateInvoice({ type, sample }: { type: DocType; sample: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const history = await invoiceRepository.list();
        const draft = sample ? sampleInvoice(history) : draftFromHistory(type, history);
        const saved = await invoiceRepository.create(draft);
        router.replace(`/invoices/?id=${encodeURIComponent(saved.id)}`);
      } catch (e) {
        setError(describeStorageError(e));
      }
    })();
  }, [router, sample, type]);
  if (error)
    return (
      <PageContainer width="narrow">
        <Callout tone="destructive" title="Couldn't create the document" role="alert">
          {error}
        </Callout>
      </PageContainer>
    );
  return <EditorSkeleton />;
}

function OpenInvoice({ id }: { id: string }) {
  const [state, setState] = useState<{ doc: InvoiceDocument | null; error: string | null; corrupt: boolean }>({ doc: null, error: null, corrupt: false });
  useEffect(() => {
    let live = true;
    invoiceRepository.getOrThrow(id).then(
      (doc) => live && setState({ doc, error: null, corrupt: false }),
      (e) => live && setState({ doc: null, error: describeStorageError(e), corrupt: e instanceof StorageError && e.kind === "corrupt" }),
    );
    return () => {
      live = false;
    };
  }, [id]);
  if (state.error)
    return (
      <PageContainer width="narrow">
        <Callout tone="destructive" title="This document can't be opened" role="alert">
          {state.error}{" "}
          {state.corrupt && (
            <>
              Its raw data is kept in{" "}
              <Link href="/documents/" className="underline">
                My Documents → Recovery
              </Link>
              .
            </>
          )}
        </Callout>
        <Button asChild variant="secondary" className="mt-4">
          <Link href="/invoices/">Back to Invoice Studio</Link>
        </Button>
      </PageContainer>
    );
  if (!state.doc) return <EditorSkeleton />;
  return <InvoiceEditor initial={state.doc} />;
}

/* ---------------------------------- List ----------------------------------- */

type Filter = "all" | "unpaid" | "overdue" | "paid" | "draft" | "quote";
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "draft", label: "Drafts" },
  { value: "quote", label: "Quotes" },
];

function matches(filter: Filter, doc: InvoiceDocument, status: EffectiveStatus) {
  switch (filter) {
    case "all":
      return true;
    case "unpaid":
      return doc.docType !== "quote" && (status === "sent" || status === "partial" || status === "overdue");
    case "overdue":
      return status === "overdue";
    case "paid":
      return status === "paid";
    case "draft":
      return status === "draft";
    case "quote":
      return doc.docType === "quote";
  }
}

const TYPE_ICON: Record<DocType, typeof ReceiptText> = { invoice: ReceiptText, quote: FileSignature, receipt: FileCheck2, proforma: FileClock };

function NewMenu({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <div className="flex">
      <Button asChild variant="primary" size={size} className="rounded-r-none">
        <Link href="/invoices/?new=invoice">
          <Plus /> New invoice
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="primary" size={size === "lg" ? "lg" : "md"} className="rounded-l-none border-l border-white/20 px-2.5" aria-label="Create another type">
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {(Object.keys(DOC_TYPES) as DocType[]).map((t) => {
            const Icon = TYPE_ICON[t];
            return (
              <DropdownMenuItem key={t} asChild>
                <Link href={`/invoices/?new=${t}`}>
                  <Icon /> New {DOC_TYPES[t].label.toLowerCase()}
                </Link>
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/invoices/?new=invoice&sample=1">
              <Sparkles /> Try a sample invoice
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function InvoiceList() {
  const router = useRouter();
  const confirm = useConfirm();
  const { items, loading, error } = useCollection(invoiceRepository);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const today = todayIso();

  const rows = useMemo(
    () =>
      items.map((doc) => {
        const totals = computeTotals(doc);
        return { doc, totals, status: effectiveStatus(doc, totals, today) };
      }),
    [items, today],
  );
  const stats = useMemo(() => invoiceStats(items, today), [items, today]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, rows.filter((r) => matches(f.value, r.doc, r.status)).length])) as Record<Filter, number>, [rows]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => matches(filter, r.doc, r.status))
      .filter((r) => !q || [r.doc.number, r.doc.client.name, r.doc.client.email, r.doc.reference, ...r.doc.items.map((i) => i.description)].some((v) => v.toLowerCase().includes(q)))
      .sort((a, b) => b.doc.issueDate.localeCompare(a.doc.issueDate) || b.doc.updatedAt - a.doc.updatedAt);
  }, [rows, filter, query]);

  const money = (n: number) => formatMoney(n, stats.currency);

  const markPaid = async (doc: InvoiceDocument) => {
    try {
      await invoiceRepository.update(doc.id, (d) => ({ ...d, status: "paid", paidAt: Date.now(), amountPaid: computeTotals(d).total }));
      toast.success(`${doc.number} marked as paid`);
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };
  const duplicate = async (doc: InvoiceDocument, to: DocType = doc.docType) => {
    try {
      const saved = await invoiceRepository.create(convertDocument(doc, to, items, today));
      router.push(`/invoices/?id=${encodeURIComponent(saved.id)}`);
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };
  const remove = async (doc: InvoiceDocument) => {
    if (!(await confirm({ title: `Delete ${doc.number || "this document"}?`, description: "It will be removed from this browser.", confirmLabel: "Delete", tone: "destructive" }))) return;
    try {
      await invoiceRepository.delete(doc.id);
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  if (!loading && !error && items.length === 0) return <Welcome />;

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<ReceiptText />}
        title="Invoice Studio"
        description="Invoices, quotes and receipts that look premium and get you paid. Private, free, no sign-up."
        actions={
          <>
            <Button variant="secondary" onClick={() => downloadText(invoicesToCsv(visible.map((r) => r.doc), today), `invoices-${today}`, "csv")} disabled={!visible.length}>
              <FileDown /> Export CSV
            </Button>
            <NewMenu />
          </>
        }
      />

      {error && (
        <Callout tone="destructive" title="Couldn't load invoices" className="mt-6" role="alert">
          {error}
        </Callout>
      )}

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
        <StatCard icon={<Wallet />} tone="productivity" label="Outstanding" value={money(stats.outstanding)} hint={`${counts.unpaid} unpaid`} loading={loading} />
        <StatCard icon={<AlarmClock />} tone="career" label="Overdue" value={money(stats.overdue)} hint={stats.overdueCount ? `${stats.overdueCount} need a reminder` : "Nothing overdue"} loading={loading} alert={stats.overdueCount > 0} />
        <StatCard icon={<BadgeCheck />} tone="dev" label="Paid this month" value={money(stats.paidThisMonth)} hint={new Intl.DateTimeFormat("en", { month: "long" }).format(new Date())} loading={loading} />
        <StatCard icon={<TrendingUp />} tone="design" label={`Invoiced in ${today.slice(0, 4)}`} value={money(stats.invoicedThisYear)} hint={stats.openQuotes ? `${stats.openQuotes} open quote${stats.openQuotes === 1 ? "" : "s"}` : `${counts.all} documents`} loading={loading} />
      </ul>
      {stats.otherCurrencies > 0 && <p className="mt-2 text-xs text-muted-foreground">Totals are shown in {stats.currency}, your most-used currency. Documents in {stats.otherCurrencies} other currenc{stats.otherCurrencies === 1 ? "y are" : "ies are"} listed but not added up.</p>}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <Segmented label="Filter documents" value={filter} onValueChange={setFilter} options={FILTERS.map((f) => ({ value: f.value, label: <span className="whitespace-nowrap">{f.label} <span className="ml-0.5 tabular-nums opacity-60">{counts[f.value] ?? 0}</span></span> }))} />
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input aria-label="Search invoices" placeholder="Search number, client or item" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        {loading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">No documents match. Try another filter or search.</p>
        ) : (
          <ul className="divide-y divide-border" aria-label="Documents">
            {visible.map(({ doc, totals, status }) => {
              const Icon = TYPE_ICON[doc.docType];
              const href = `/invoices/?id=${encodeURIComponent(doc.id)}`;
              return (
                <li key={doc.id} className="invoice-row group relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-accent/50 sm:gap-4 sm:px-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in oklch, ${doc.branding.accent} 14%, transparent)`, color: doc.branding.accent }}>
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={href} className="flex items-center gap-2 font-medium after:absolute after:inset-0">
                      <span className="truncate">{doc.client.name || "No client yet"}</span>
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="font-mono">{doc.number || "—"}</span> · {DOC_TYPES[doc.docType].label} · {formatDate(doc.issueDate)}
                      {doc.dueDate && doc.docType !== "receipt" && <span className="hidden sm:inline"> · {DOC_TYPES[doc.docType].dueLabel.toLowerCase()} {formatDate(doc.dueDate)}</span>}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="font-semibold tabular-nums">{formatMoney(totals.total, doc.currency)}</p>
                    {totals.paid > 0 && totals.balance > 0 && <p className="text-xs tabular-nums text-muted-foreground">{formatMoney(totals.balance, doc.currency)} due</p>}
                  </div>
                  <Badge tone={STATUS_META[status].tone} className="shrink-0">
                    {STATUS_META[status].label}
                  </Badge>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`Actions for ${doc.number}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem asChild>
                        <Link href={href}>
                          <PenLine /> Open
                        </Link>
                      </DropdownMenuItem>
                      {(doc.docType === "invoice" || doc.docType === "proforma") && status !== "paid" && status !== "void" && (
                        <DropdownMenuItem onSelect={() => void markPaid(doc)}>
                          <CheckCircle2 /> Mark as paid
                        </DropdownMenuItem>
                      )}
                      {doc.docType === "quote" && (
                        <DropdownMenuItem onSelect={() => void duplicate(doc, "invoice")}>
                          <ArrowRight /> Convert to invoice
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={() => void duplicate(doc)}>
                        <Copy /> Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => void remove(doc)} className="text-destructive focus:text-destructive">
                        <Trash2 /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 text-success" aria-hidden /> Your invoices and client details are stored only in this browser. Back them up from My Documents.
      </p>
    </PageContainer>
  );
}

function StatCard({ icon, label, value, hint, tone, loading, alert }: { icon: React.ReactNode; label: string; value: string; hint: string; tone: string; loading: boolean; alert?: boolean }) {
  return (
    <li data-tone={tone} className="invoice-stat relative overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-xs">
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full bg-[radial-gradient(closest-side,var(--tone-soft),transparent)]" />
      <div className="relative flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="icon-tile size-8 [&_svg]:size-4">{icon}</span>
      </div>
      {loading ? <Skeleton className="mt-3 h-7 w-32" /> : <p className={cn("relative mt-2 font-display text-2xl tabular-nums tracking-tight", alert && "text-destructive")}>{value}</p>}
      <p className="relative mt-1 text-xs text-muted-foreground">{hint}</p>
    </li>
  );
}

/* --------------------------------- Welcome --------------------------------- */

const WELCOME_FEATURES = [
  { icon: Sparkles, title: `${INVOICE_TEMPLATES.length} premium templates`, body: "Professional, modern, minimal, elegant and bold, in your brand colour." },
  { icon: ImagePlus, title: "Your logo, your colours", body: "Drop in your company logo and match the invoice to it in one click." },
  { icon: QrCode, title: "Scan-to-pay QR", body: "Add a payment link and clients pay from their phone." },
  { icon: FileSignature, title: "Quotes → invoices", body: "Convert an accepted quote in one click, then issue a receipt." },
  { icon: Wallet, title: "Know who owes you", body: "Outstanding, overdue and paid totals at a glance." },
  { icon: PenLine, title: "Logo & signature", body: "Draw your signature or upload it. Add your logo." },
  { icon: ShieldCheck, title: "100% private", body: "No account. Client data never leaves your device." },
];

/** Fixed demo content for the welcome previews (never saved). */
const SAMPLE = sampleInvoice([], "2026-11-01");
const SHOWCASE = ["modern", "executive", "midnight", "luxe"];

function Welcome() {
  return (
    <PageContainer width="wide">
      <section className="invoice-welcome relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 shadow-sm sm:px-10 lg:py-14">
        <div aria-hidden className="bg-glow pointer-events-none absolute inset-0 opacity-70" />
        <div aria-hidden className="bg-grid-fade pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top_right,black_20%,transparent_70%)]" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <Badge tone="primary" className="h-7 px-3 text-xs">
              <Sparkles /> {INVOICE_TEMPLATES.length} templates · No watermark · No sign-up
            </Badge>
            <h1 className="mt-5 font-display text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl">
              Get paid with invoices that look <span className="text-accent-gradient">expensive.</span>
            </h1>
            <p className="mt-4 max-w-xl text-muted-foreground text-pretty">
              Create invoices, quotations, receipts and proforma invoices in under a minute. Taxes, discounts and 30+ currencies are calculated for you, and the PDF is ready to send.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <NewMenu size="lg" />
              <Button asChild variant="secondary" size="lg">
                <Link href="/invoices/?new=invoice&sample=1">
                  <Sparkles /> Try a sample
                </Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            {SHOWCASE.map((id, i) => (
              <div key={id} className="enter flex flex-col items-center rounded-2xl border border-border bg-background/70 p-2.5 shadow-sm backdrop-blur" style={{ "--i": i } as React.CSSProperties}>
                <MiniPaper doc={withTemplate(SAMPLE, templateSpec(id))} width={150} className="rounded-md shadow-md ring-1 ring-black/5" />
                <p className="mt-2 text-xs font-medium">{templateSpec(id).label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {WELCOME_FEATURES.map((f) => (
          <li key={f.title} className="flex gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <f.icon className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-semibold">{f.title}</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{f.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </PageContainer>
  );
}
