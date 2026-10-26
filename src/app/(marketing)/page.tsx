import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Braces,
  Check,
  Command,
  FileDown,
  FileUser,
  FolderLock,
  LayoutTemplate,
  Minus,
  NotebookPen,
  PenTool,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/config/app-config";
import { BANNER_PRESETS } from "@/config/banner-presets";
import { TOOL_CATEGORIES, TOOLS, categoryHref, toolsInCategory } from "@/config/tool-registry";
import { ResumeThumbnail } from "@/features/resume/components/template-thumbnail";
import { SAMPLE_DEVELOPER_RESUME, SAMPLE_RESUME } from "@/features/resume/services/sample-data";
import { TEMPLATE_LIST } from "@/features/resume/templates/registry";
import { ToolCard } from "@/features/tools/components/tool-directory";
import { faqJsonLd, graph, JsonLd, organizationJsonLd, pageMetadata, webApplicationJsonLd, websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: `${APP_CONFIG.name}: Free private resume builder, notepad & developer tools`,
  description: APP_CONFIG.description,
  path: "/",
  absoluteTitle: true,
});

const withTemplate = (base: typeof SAMPLE_RESUME, id: (typeof TEMPLATE_LIST)[number]["id"], accent: string) => ({ ...base, settings: { ...base.settings, templateId: id, accentColor: accent } });

const FAQ = [
  { q: "Is Atlas Workspace really free and private?", a: "Yes. Everything runs in your browser: resumes, tools, notes and banners are processed and saved on your device. There's no account, no upload and no server storing your documents." },
  { q: "Where are my documents saved?", a: "In your browser's local storage (IndexedDB) on this device. They don't sync to other devices automatically. Export a backup from My Documents whenever you want a copy, and import it anywhere." },
  { q: "Will my PDF resume pass applicant tracking systems?", a: "Atlas exports real, selectable text with standard headings, and the single-column templates are designed to be easy to parse. No tool can guarantee how a specific employer's system reads a document, so we don't claim to." },
  { q: "Do I need an internet connection?", a: "Only to load the app. Once a page is open, its editors and tools work offline because nothing is sent to a server." },
  { q: "Can I move my resumes to another computer?", a: "Yes. Download a JSON backup (one resume or your whole workspace) and import it in Atlas on the other computer." },
];

const COMPARISON: Array<{ label: string; atlas: string | boolean; cloud: string | boolean }> = [
  { label: "Account required", atlas: false, cloud: true },
  { label: "Documents uploaded to a server", atlas: false, cloud: true },
  { label: "Works offline once loaded", atlas: true, cloud: false },
  { label: "PDF with selectable text", atlas: true, cloud: true },
  { label: "Sync across devices", atlas: "Manual backup & import", cloud: "Automatic" },
  { label: "Data lost if browser storage is cleared", atlas: "Yes, so keep backups", cloud: "No" },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="mx-auto size-4 text-success" aria-label="Yes" />;
  if (value === false) return <Minus className="mx-auto size-4 text-muted-foreground" aria-label="No" />;
  return <span className="text-[13px]">{value}</span>;
}

export default function HomePage() {
  const popular = TOOLS.filter((t) => t.popular).slice(0, 8);

  return (
    <>
      {/* Structured data: who we are (with logo), the site, the app and the FAQ. */}
      <JsonLd
        data={graph(
          organizationJsonLd(),
          websiteJsonLd(),
          webApplicationJsonLd({ name: APP_CONFIG.name, description: APP_CONFIG.description, path: "/" }),
          faqJsonLd(FAQ),
        )}
      />
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] opacity-60" />
        <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:pb-28 lg:pt-24">
          <div className="animate-slide-up">
            <Badge tone="primary" className="h-7 px-3 text-xs">
              <ShieldCheck /> Private by design · No sign-up
            </Badge>
            <h1 className="mt-6 font-display text-5xl leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl">
              Your career documents and daily tools, <em className="text-primary">in one private workspace.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground text-pretty">
              Build a polished resume, design a LinkedIn banner, keep Markdown notes and use {TOOLS.length}+ text and developer tools. Everything runs in your browser and stays on your device.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="primary" size="lg">
                <Link href="/resume/?new=1">
                  Build your resume <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/tools/">Explore tools</Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {[
                { icon: FolderLock, label: "Stored only in your browser" },
                { icon: FileDown, label: "PDF, PNG & JSON export" },
                { icon: WifiOff, label: "Works offline once loaded" },
              ].map((i) => (
                <li key={i.label} className="flex items-center gap-2">
                  <i.icon className="size-4 text-primary" aria-hidden /> {i.label}
                </li>
              ))}
            </ul>
          </div>

          {/* Product composition built from real components */}
          <div className="relative mx-auto w-full max-w-lg lg:max-w-none" aria-label="Preview of a resume made with Atlas Workspace" role="img">
            <div className="relative mx-auto w-[78%] rotate-[-2deg] overflow-hidden rounded-lg border border-border bg-white shadow-lg transition-transform duration-500 hover:rotate-0">
              <ResumeThumbnail doc={withTemplate(SAMPLE_RESUME, "modern", "#0f6e78")} />
            </div>
            <div className="absolute -left-2 top-[42%] w-56 rotate-[-4deg] rounded-xl border border-border bg-popover p-3 shadow-lg sm:-left-6">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Braces className="size-3.5 text-primary" aria-hidden /> JSON Formatter
              </div>
              <pre className="mt-2 rounded-md bg-code-bg p-2 font-mono text-[10.5px] leading-relaxed">
                <span className="text-[var(--syntax-property)]">&quot;private&quot;</span>: <span className="text-[var(--syntax-bool)]">true</span>,{"\n"}
                <span className="text-[var(--syntax-property)]">&quot;uploads&quot;</span>: <span className="text-[var(--syntax-number)]">0</span>
              </pre>
            </div>
            <div className="absolute -right-2 bottom-6 w-60 rotate-[3deg] overflow-hidden rounded-xl border border-border bg-popover shadow-lg sm:-right-4">
              <div className="h-14 bg-[linear-gradient(120deg,#0b1d33,#123c52)] px-3 py-2.5">
                <p className="text-[11px] font-extrabold text-white">Zoë Marchetti-Okafor</p>
                <p className="text-[9px] text-[#99f6e4]">Senior Product Designer</p>
              </div>
              <p className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium">
                <PenTool className="size-3 text-primary" aria-hidden /> LinkedIn banner · 1584×396
              </p>
            </div>
            <div className="absolute -bottom-4 left-6 flex items-center gap-2 rounded-full border border-border bg-popover px-3 py-1.5 text-xs font-medium shadow-md">
              <span className="size-2 rounded-full bg-success" aria-hidden /> Saved in this browser
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section aria-label="At a glance" className="border-y border-border bg-surface">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-border px-4 sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            { value: TEMPLATE_LIST.length, label: "resume templates" },
            { value: `${TOOLS.length}+`, label: "local tools" },
            { value: BANNER_PRESETS.length, label: "banner sizes" },
            { value: 0, label: "files uploaded" },
          ].map((s) => (
            <div key={s.label} className="px-4 py-8 text-center">
              <dt className="sr-only">{s.label}</dt>
              <dd>
                <span className="block font-display text-4xl tracking-tight">{s.value}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{s.label}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Features */}
      <section aria-labelledby="features" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-primary">One workspace</p>
          <h2 id="features" className="mt-2 font-display text-4xl tracking-tight text-balance sm:text-5xl">
            Everything you need to present your work, nothing you don&apos;t.
          </h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <Link href="/resume/" className="group relative overflow-hidden rounded-2xl border border-border bg-card p-7 shadow-xs transition-shadow hover:shadow-md md:col-span-4 md:row-span-2">
            <FileUser className="size-6 text-primary" aria-hidden />
            <h3 className="mt-4 text-xl font-semibold tracking-tight">Resume Builder</h3>
            <p className="mt-2 max-w-md text-muted-foreground text-pretty">Structured editing with live preview, eight distinct templates, autosave, undo, local quality checks and true multi-page PDF export with selectable text.</p>
            <ul className="mt-5 flex flex-wrap gap-2 text-xs">
              {["Live paginated preview", "A4 & US Letter", "Section reordering", "JSON backup"].map((t) => (
                <li key={t} className="rounded-full border border-border bg-surface px-2.5 py-1 text-muted-foreground">
                  {t}
                </li>
              ))}
            </ul>
            <div className="pointer-events-none mt-8 grid grid-cols-3 gap-3 transition-transform duration-500 group-hover:-translate-y-1">
              {(["classic", "contemporary", "technical"] as const).map((id, i) => (
                <div key={id} className="overflow-hidden rounded-md border border-border shadow-paper">
                  <ResumeThumbnail doc={withTemplate(i === 2 ? SAMPLE_DEVELOPER_RESUME : SAMPLE_RESUME, id, TEMPLATE_LIST.find((t) => t.id === id)!.defaultAccent)} className="aspect-[210/170]" />
                </div>
              ))}
            </div>
          </Link>
          {[
            { href: "/tools/", icon: Braces, title: "Developer & text tools", body: "Format JSON, convert YAML/CSV, test regex, decode JWTs, convert case and much more." },
            { href: "/banners/", icon: PenTool, title: "Banner Studio", body: "Design LinkedIn, YouTube and Instagram graphics, or turn your resume into a banner." },
            { href: "/notes/", icon: NotebookPen, title: "Markdown notepad", body: "Tags, pinning, search, trash and backups. Fast and distraction-free." },
            { href: "/documents/", icon: FolderLock, title: "Your local library", body: "One place for every document, with full backup and validated import." },
          ].map((f) => (
            <Link key={f.href} href={f.href} className="group rounded-2xl border border-border bg-card p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md md:col-span-2">
              <f.icon className="size-5 text-primary" aria-hidden />
              <h3 className="mt-3 font-semibold tracking-tight">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{f.body}</p>
            </Link>
          ))}
          <div className="flex items-center gap-4 rounded-2xl border border-border bg-[linear-gradient(135deg,var(--primary-soft),var(--highlight-soft))] p-6 md:col-span-6">
            <Command className="size-6 shrink-0 text-primary" aria-hidden />
            <p className="text-sm text-pretty">
              <strong>Press Ctrl / ⌘ K anywhere</strong> to jump to any tool, page or document, or to create something new.
            </p>
          </div>
        </div>
      </section>

      {/* Templates */}
      <section aria-labelledby="templates" className="border-y border-border bg-surface-sunken/60">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-primary">
                <LayoutTemplate className="mr-1.5 inline size-4" aria-hidden />
                Templates
              </p>
              <h2 id="templates" className="mt-2 font-display text-4xl tracking-tight sm:text-5xl">
                Distinct designs, same content.
              </h2>
              <p className="mt-3 text-muted-foreground">Each template has its own layout and typography. Switch whenever you like; your words never change.</p>
            </div>
            <Button asChild variant="secondary">
              <Link href="/resume/templates/">
                See all {TEMPLATE_LIST.length} templates <ArrowRight />
              </Link>
            </Button>
          </div>
          <ul className="mt-12 grid grid-cols-2 gap-6 lg:grid-cols-4">
            {TEMPLATE_LIST.slice(0, 4).map((t, i) => (
              <li key={t.id}>
                <Link href={`/resume/?template=${t.id}`} className="group block">
                  <div className="overflow-hidden rounded-lg border border-border bg-white shadow-paper transition-transform duration-300 group-hover:-translate-y-1">
                    <ResumeThumbnail doc={withTemplate(i % 2 ? SAMPLE_DEVELOPER_RESUME : SAMPLE_RESUME, t.id, t.defaultAccent)} />
                  </div>
                  <p className="mt-3 text-sm font-semibold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.atsFriendly ? "ATS-friendly" : "Visual layout"}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Tools */}
      <section aria-labelledby="tools" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-primary">
            <Sparkles className="mr-1.5 inline size-4" aria-hidden />
            Popular tools
          </p>
          <h2 id="tools" className="mt-2 font-display text-4xl tracking-tight sm:text-5xl">
            Fast utilities that never see a server.
          </h2>
        </div>
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((t) => (
            <li key={t.slug}>
              <ToolCard slug={t.slug} />
            </li>
          ))}
        </ul>
        <ul className="mt-10 flex flex-wrap gap-2">
          {TOOL_CATEGORIES.map((c) => (
            <li key={c.id}>
              <Link href={categoryHref(c.id)} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium transition-colors hover:border-border-strong hover:bg-accent">
                <c.icon className="size-4 text-primary" aria-hidden />
                {c.name}
                <span className="text-xs text-muted-foreground">{toolsInCategory(c.id).length}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Privacy & comparison */}
      <section aria-labelledby="privacy" className="border-y border-border bg-[oklch(0.2_0.02_255)] text-[oklch(0.95_0.005_255)]">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:px-8">
          <div>
            <p className="text-sm font-semibold text-[oklch(0.8_0.1_190)]">
              <ShieldCheck className="mr-1.5 inline size-4" aria-hidden />
              Local-first
            </p>
            <h2 id="privacy" className="mt-2 font-display text-4xl tracking-tight text-balance sm:text-5xl">
              Your resume is personal. It should stay that way.
            </h2>
            <p className="mt-5 text-[oklch(0.78_0.01_255)] text-pretty">
              Atlas has no backend for your documents. Text you paste into a tool, the resume you write and the images you add are processed by your own browser and saved on your device. The trade-off is honest: there&apos;s no automatic sync, so keep a backup.
            </p>
            <Button asChild variant="secondary" className="mt-8 border-white/15 bg-white/10 text-white hover:bg-white/15">
              <Link href="/privacy/">How your data is handled</Link>
            </Button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Atlas Workspace compared with typical cloud resume builders</caption>
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[oklch(0.75_0.01_255)]">
                  <th scope="col" className="px-5 py-3 font-medium">
                    &nbsp;
                  </th>
                  <th scope="col" className="px-5 py-3 text-center font-semibold text-white">
                    Atlas
                  </th>
                  <th scope="col" className="px-5 py-3 text-center font-medium">
                    Typical cloud builder
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {COMPARISON.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-3.5 font-medium">
                      {row.label}
                    </th>
                    <td className="px-5 py-3.5 text-center">
                      <Cell value={row.atlas} />
                    </td>
                    <td className="px-5 py-3.5 text-center text-[oklch(0.78_0.01_255)]">
                      <Cell value={row.cloud} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq" className="mx-auto max-w-3xl px-4 py-24 sm:px-6 lg:px-8">
        <h2 id="faq" className="text-center font-display text-4xl tracking-tight sm:text-5xl">
          Questions, answered
        </h2>
        <Accordion type="single" collapsible className="mt-10">
          {FAQ.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent>{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA */}
      <section className="px-4 pb-24 sm:px-6 lg:px-8">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-border bg-[linear-gradient(135deg,var(--primary),color-mix(in_oklch,var(--primary)_60%,var(--highlight)))] px-8 py-14 text-center text-primary-foreground shadow-lg sm:px-14">
          <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-20" />
          <h2 className="relative font-display text-4xl tracking-tight text-balance sm:text-5xl">Start your next application in minutes.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-primary-foreground/85">No sign-up, no paywall for your own data. Just open the workspace and start writing.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-white text-[oklch(0.25_0.04_200)] hover:bg-white/90">
              <Link href="/resume/?new=1">
                Create a resume <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-primary-foreground hover:bg-white/10">
              <Link href="/banners/?from=resume">
                Make a LinkedIn banner
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
