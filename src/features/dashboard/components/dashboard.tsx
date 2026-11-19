"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Clock, Code2, FileSpreadsheet, FileText, FileUser, FolderOpen, HardDrive, NotebookPen, Award, IdCard, Megaphone, PenTool, ReceiptText, Sheet, UtensilsCrossed, ShieldCheck, Sparkles, Table2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DecorativeIcon } from "@/components/common/decorative-icon";
import { Skeleton } from "@/components/ui/display";
import { categoryHref, getCategory, TOOL_BY_SLUG, TOOL_CATEGORIES, TOOLS, toolHref, toolsInCategory, type ToolMeta } from "@/config/tool-registry";
import { KIND_LABELS, type LibraryItem } from "@/features/documents/services/library";
import { useLibraryItems } from "@/features/documents/hooks/use-library-items";
import { useHydrated } from "@/hooks/use-browser";
import { usePreferences } from "@/hooks/use-preferences";
import { useStorageStatus } from "@/hooks/use-repository";
import { estimateStorage, type StorageEstimate } from "@/lib/storage/database";
import type { DocumentKind } from "@/lib/storage/repository";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";

/*
 * The workspace home. Everything shown comes from this browser: saved
 * documents, recently used tools, the storage estimate. Static content
 * (quick starts, categories) comes from the registries.
 */

interface QuickStart {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  tone: string;
}

const QUICK_STARTS: QuickStart[] = [
  { label: "Intelligence", description: "Review saved work and run local automations", href: "/intelligence/", icon: Sparkles, tone: "dev" },
  { label: "Resume", description: "Build a resume from 40+ templates", href: "/resume/?new=1", icon: FileUser, tone: "career" },
  { label: "Document", description: "Write with headings, tables and images", href: "/writer/", icon: FileText, tone: "writing" },
  { label: "Invoice", description: "Invoices, quotes and receipts with PDF", href: "/invoices/?new=invoice", icon: ReceiptText, tone: "files" },
  { label: "Card or invite", description: "Business cards, Nikkah & Eid cards", href: "/cards/", icon: IdCard, tone: "design" },
  { label: "Certificate", description: "Single or bulk, with verification QR", href: "/certificates/", icon: Award, tone: "career" },
  { label: "Menu", description: "Restaurant & café menus", href: "/menus/", icon: UtensilsCrossed, tone: "files" },
  { label: "Post or poster", description: "Sales, events and openings", href: "/marketing/", icon: Megaphone, tone: "writing" },
  { label: "Spreadsheet", description: "Formulas, filters and charts", href: "/sheets/", icon: Sheet, tone: "productivity" },
  { label: "Banner", description: "Social covers and posts", href: "/banners/?new=1", icon: PenTool, tone: "design" },
  { label: "Import data", description: "Clean and chart CSV or Excel", href: "/data-import/", icon: FileSpreadsheet, tone: "files" },
  { label: "Note", description: "Markdown notes and code", href: "/notes/?new=1", icon: NotebookPen, tone: "dev" },
];

const KIND_ICON: Record<DocumentKind, LucideIcon> = { resume: FileUser, note: NotebookPen, banner: PenTool, snippet: Code2, dataset: Table2, workbook: Sheet, document: FileText, invoice: ReceiptText };
const KIND_TONE: Record<DocumentKind, string> = { resume: "career", note: "dev", banner: "design", snippet: "dev", dataset: "files", workbook: "productivity", document: "writing", invoice: "files" };

function greeting(hour: number) {
  return hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function SectionHeader({ title, href, linkLabel, id }: { title: string; href?: string; linkLabel?: string; id: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 id={id} className="font-display text-base tracking-tight">
        {title}
      </h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 rounded-sm text-[13px] font-medium text-primary hover:underline">
          {linkLabel} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

export function Dashboard() {
  const hydrated = useHydrated();
  const [prefs] = usePreferences();
  const { items, loading } = useLibraryItems();
  const storage = useStorageStatus();
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);

  useEffect(() => {
    let live = true;
    void estimateStorage().then((e) => live && setEstimate(e));
    return () => {
      live = false;
    };
  }, [items.length]);

  const recentTools = hydrated ? prefs.recentTools.map((s) => TOOL_BY_SLUG.get(s)).filter((t): t is ToolMeta => Boolean(t)).slice(0, 6) : [];
  const popular = TOOLS.filter((t) => t.popular).slice(0, 6);
  const toolList = recentTools.length ? recentTools : popular;
  const newUser = !loading && items.length === 0;
  const counts = items.reduce<Record<string, number>>((acc, i) => ((acc[i.kind] = (acc[i.kind] ?? 0) + 1), acc), {});

  const latest = items[0];
  const LatestIcon = latest ? KIND_ICON[latest.kind] : FileText;

  return (
    <div className="dashboard-premium page-enter mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">Your daily workspace</p><p className="mt-1 text-xs text-muted-foreground">A little more clarity. A lot more possibility.</p></div>
        <Link href="/documents/" className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-surface/70 px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"><FolderOpen className="size-3.5" aria-hidden /> My library <ArrowUpRight className="size-3" aria-hidden /></Link>
      </div>
      <section aria-labelledby="dash-title" className="dashboard-welcome relative isolate overflow-hidden rounded-[1.5rem] border border-border p-6 shadow-md sm:p-8 lg:p-9">
        <div aria-hidden className="dashboard-hero-grid pointer-events-none absolute inset-0" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            <p className="eyebrow eyebrow-line">{hydrated ? greeting(new Date().getHours()) : "Welcome"}</p>
            <h1 id="dash-title" className="mt-4 max-w-xl font-display text-3xl leading-[1.12] text-foreground sm:text-4xl lg:text-[2.65rem]">{loading ? "Your workspace" : newUser ? <>Welcome to Toolnest.<br /><span className="text-accent-gradient">Make something great.</span></> : <>Back to your ideas.<br /><span className="text-accent-gradient">Right where you left them.</span></>}</h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">Create, organise and finish your best work. Your documents, creative tools and everyday essentials, beautifully connected.</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button asChild variant="primary"><Link href="/writer/"><FileText /> Open Writer <ArrowRight /></Link></Button>
              <Button asChild variant="secondary"><Link href="/tools/">Explore {TOOLS.length} tools <ArrowUpRight /></Link></Button>
            </div>
            <p className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground"><ShieldCheck className="size-3.5 text-success" aria-hidden /> Private by design. Your work stays on this device.</p>
          </div>
          <Link href={latest?.href ?? "/writer/"} data-tone={latest ? KIND_TONE[latest.kind] : "career"} className="dashboard-continue group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface/80 p-5 shadow-lg">
            <div className="flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">{latest ? "Your latest work" : "A fresh beginning"}</span><ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden /></div>
            <div className="dashboard-paper relative mx-auto my-5 hidden h-24 w-20 flex-col items-center justify-center rounded-xl border border-border bg-surface shadow-paper lg:flex" aria-hidden><LatestIcon className="size-8 text-primary" /><span className="mt-3 h-px w-10 bg-border" /><span className="mt-2 h-px w-7 bg-border" /></div>
            <span className="truncate font-display text-base">{latest?.title ?? "Your next idea starts here"}</span>
            <span className="mt-1 text-xs text-muted-foreground">{latest ? `${KIND_LABELS[latest.kind]} / ${formatRelativeTime(latest.updatedAt)}` : "A blank page. A world of possibilities."}</span>
            <span className="tone-text mt-4 flex items-center justify-between border-t border-border pt-3 text-xs font-semibold">{latest ? "Continue editing" : "Open Writer"}<ArrowRight className="size-3.5" aria-hidden /></span>
          </Link>
        </div>
      </section>

      <section aria-label="Workspace overview" className="stagger mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Saved documents", value: loading ? null : items.length, icon: FolderOpen, tone: "career", href: "/documents/", hint: "Stored on this device" },
          { label: "Available tools", value: TOOLS.length, icon: Code2, tone: "dev", href: "/tools/", hint: "Ready when you are" },
          { label: "Tool categories", value: TOOL_CATEGORIES.length, icon: Table2, tone: "productivity", href: "/tools/", hint: "Find your perfect tool" },
          { label: "Creative modules", value: QUICK_STARTS.length, icon: Sparkles, tone: "design", href: "#dash-create", hint: "Bring an idea to life" },
        ].map((stat) => <Link key={stat.label} href={stat.href} data-tone={stat.tone} className="dashboard-stat group relative min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"><div className="flex items-center justify-between gap-2"><span className="tone-icon size-8"><stat.icon className="size-4" aria-hidden /></span><ArrowUpRight className="size-3.5 text-muted-foreground/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden /></div><div className="mt-4 font-display text-3xl tabular-nums sm:text-[2.1rem]">{stat.value == null ? <Skeleton className="h-9 w-14" /> : stat.value.toLocaleString()}</div><p className="mt-1 text-xs font-medium">{stat.label}</p><p className="mt-1 text-[10px] text-muted-foreground">{stat.hint}</p></Link>)}
      </section>
      {/* Quick starts */}
      <section aria-labelledby="dash-create" className="mt-8">
        <SectionHeader id="dash-create" title="What will you make today?" />
        <ul className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {QUICK_STARTS.map((q) => (
            <li key={q.label}>
              <Link href={q.href} data-tone={q.tone} className="dashboard-launch-card card-interactive tone-border group relative flex h-full min-h-40 flex-col overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-xs">
                <DecorativeIcon icon={q.icon} />
                <span className="relative flex items-start justify-between"><span className="icon-tile size-10 transition-transform duration-200 group-hover:scale-105">
                  <q.icon className="size-4.5" aria-hidden />
                </span><ArrowUpRight className="size-3.5 text-muted-foreground/60" aria-hidden /></span>
                <span className="relative mt-4 font-display text-sm tracking-tight">{q.label}</span>
                <span className="relative mt-1 text-[11px] leading-relaxed text-muted-foreground text-pretty">{q.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Recent documents */}
        <section aria-labelledby="dash-recent" className="dashboard-panel min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
          <SectionHeader id="dash-recent" title="Recent documents" href={items.length ? "/documents/" : undefined} linkLabel="All documents" />
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading recent documents">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[76px]" />
              ))}
            </div>
          ) : newUser ? (
            <Onboarding />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.slice(0, 8).map((item) => (
                <RecentCard key={`${item.kind}-${item.id}`} item={item} />
              ))}
            </ul>
          )}
        </section>

        {/* Side column */}
        <div className="space-y-8">
          <section aria-labelledby="dash-tools">
            <SectionHeader id="dash-tools" title={recentTools.length ? "Recently used tools" : "Popular tools"} href="/tools/" linkLabel="All tools" />
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
              {toolList.map((t) => (
                <li key={t.slug}>
                  <Link href={toolHref(t)} data-tone={getCategory(t.category).tone} className="group flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-accent/60">
                    <span className="tone-icon size-8 shrink-0">
                      <t.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{t.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{getCategory(t.category).name}</span>
                    </span>
                    <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="dash-storage" className="dashboard-storage rounded-2xl border border-border bg-card p-5 shadow-xs">
            <h2 id="dash-storage" className="flex items-center gap-2 text-[13px] font-semibold">
              <HardDrive className="size-4 text-muted-foreground" aria-hidden /> Stored in this browser
            </h2>
            {storage.state === "fallback" ? (
              <p className="mt-2 text-xs text-warning">Browser storage isn&apos;t available, so changes are kept in memory only. Export anything important.</p>
            ) : (
              <>
                <p className="mt-2 text-xs text-muted-foreground">
                  {estimate?.usage != null ? `${formatBytes(estimate.usage)} used` : "Usage not reported by this browser"}
                  {estimate?.quota ? ` of about ${formatBytes(estimate.quota)} available` : ""}.
                </p>
                {estimate?.usage != null && estimate.quota ? (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((estimate.usage / estimate.quota) * 100)}>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(1, Math.min(100, (estimate.usage / estimate.quota) * 100))}%` }} />
                  </div>
                ) : null}
                {Object.keys(counts).length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {Object.entries(counts).map(([kind, n]) => (
                      <li key={kind} className="rounded-md bg-surface-sunken px-2 py-0.5 text-[11px] text-muted-foreground">
                        {n} {KIND_LABELS[kind as DocumentKind].toLowerCase()}
                        {n === 1 ? "" : "s"}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              There is no cloud sync. <Link href="/documents/" className="font-medium text-primary hover:underline">Back up your workspace</Link> to keep a copy.
            </p>
          </section>
        </div>
      </div>

      {/* Categories */}
      <section aria-labelledby="dash-categories" className="mt-10">
        <SectionHeader id="dash-categories" title="Explore tools" href="/tools/" linkLabel={`Browse all ${TOOLS.length}`} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TOOL_CATEGORIES.map((c) => (
            <li key={c.id}>
              <Link href={categoryHref(c.id)} data-tone={c.tone} className="card-interactive tone-border group flex h-full items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <span className="tone-icon size-9 shrink-0">
                  <c.icon className="size-4.5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold tracking-tight">{c.name}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{toolsInCategory(c.id).length} tools</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function RecentCard({ item }: { item: LibraryItem }) {
  const Icon = KIND_ICON[item.kind];
  return (
    <li>
      <Link href={item.href} data-tone={KIND_TONE[item.kind]} className="card-interactive group flex h-full items-center gap-3 rounded-xl border border-border bg-card p-3.5 shadow-xs transition-all duration-200 hover:border-border-strong hover:shadow-md">
        {item.thumbnail ? (
          <img src={item.thumbnail} alt="" className="size-11 shrink-0 rounded-lg border border-border object-cover" />
        ) : (
          <span className="tone-icon size-11 shrink-0 rounded-lg">
            <Icon className="size-5" aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{item.title}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.subtitle}</span>
          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="rounded bg-surface-sunken px-1.5 py-px">{KIND_LABELS[item.kind]}</span>
            <Clock className="size-3" aria-hidden /> {formatRelativeTime(item.updatedAt)}
          </span>
        </span>
      </Link>
    </li>
  );
}

function Onboarding() {
  const steps = [
    { title: "Create your first document", body: "Start a resume, a document or a spreadsheet from the cards above.", icon: Sparkles },
    { title: "Try a tool", body: "Format JSON, merge PDFs or convert Word to PDF without uploading anything.", icon: ArrowUpRight },
    { title: "Keep a backup", body: "Your work lives in this browser. Export a backup from My Documents now and then.", icon: ShieldCheck },
  ];
  return (
    <div className="rounded-xl border border-dashed border-border-strong bg-surface-sunken/35 p-5">
      <p className="text-sm font-medium">Nothing saved yet. Here&apos;s how to get started:</p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className={cn("rounded-lg bg-surface-sunken p-3.5")}>
            <span className="flex items-center justify-between"><span className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-[11px] font-semibold text-primary-soft-foreground">0{i + 1}</span><s.icon className="size-4 text-muted-foreground/60" aria-hidden /></span>
            <p className="mt-2 text-[13px] font-semibold">{s.title}</p>
            <p className="mt-1 text-xs text-muted-foreground text-pretty">{s.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
