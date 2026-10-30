import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Braces,
  Briefcase,
  Check,
  Code2,
  Command,
  FileDown,
  FileStack,
  FolderLock,
  GraduationCap,
  Laptop,
  Megaphone,
  Minus,
  NotebookPen,
  Palette,
  PenTool,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/primitives";
import { ToolSearch } from "@/components/marketing/tool-search";
import { APP_CONFIG } from "@/config/app-config";
import { areaToolCount, PRODUCT_AREAS } from "@/config/product-areas";
import { getCategory, isNewTool, TOOL_BY_SLUG, TOOL_CATEGORIES, TOOLS, categoryHref, toolHref, toolsInCategory } from "@/config/tool-registry";
import { BANNER_TEMPLATES } from "@/features/banners/templates";
import { LazyResumeThumbnail, ResumeThumbnail } from "@/features/resume/components/template-thumbnail";
import { SAMPLE_DEVELOPER_RESUME, SAMPLE_RESUME } from "@/features/resume/services/sample-data";
import { TEMPLATE_LIST, TEMPLATES } from "@/features/resume/templates/registry";
import type { TemplateId } from "@/features/resume/schemas/resume";
import { ToolCard } from "@/features/tools/components/tool-directory";
import { faqJsonLd, graph, JsonLd, organizationJsonLd, pageMetadata, webApplicationJsonLd, websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: `${APP_CONFIG.name}: Resume builder, PDF, developer & everyday tools in one private workspace`,
  description: APP_CONFIG.description,
  path: "/",
  absoluteTitle: true,
});

const withTemplate = (base: typeof SAMPLE_RESUME, id: TemplateId) => ({ ...base, settings: { ...base.settings, templateId: id, accentColor: TEMPLATES[id].defaultAccent } });

const FAQ = [
  { q: "Is Atlas Workspace really free and private?", a: "Yes. Resumes, tools, notes, PDFs and banners are processed in your browser and saved on your device. There is no account, no upload and no server storing your documents." },
  { q: "Where are my documents saved?", a: "In your browser's local storage (IndexedDB) on this device. They don't sync automatically. Export a backup from My Documents whenever you want a copy, and import it anywhere." },
  { q: "Do the PDF tools upload my files?", a: "No. Merging, splitting, rotating, numbering and watermarking all happen in your browser with an open-source PDF library. Password-protected PDFs aren't supported, and very large files are limited by your device's memory." },
  { q: "Will my PDF resume pass applicant tracking systems?", a: "Atlas exports real, selectable text with standard headings, and templates marked ATS-friendly use a simple single-column structure. No tool can guarantee how a specific employer's system reads a document, so we don't claim to." },
  { q: "Do I need an internet connection?", a: "Only to load a page. Once it's open, its editors and tools work offline because nothing is sent to a server." },
];

const COMPARISON: Array<{ label: string; atlas: string | boolean; cloud: string | boolean }> = [
  { label: "Account required", atlas: false, cloud: true },
  { label: "Files uploaded to a server", atlas: false, cloud: true },
  { label: "Works offline once loaded", atlas: true, cloud: false },
  { label: "PDF with selectable text", atlas: true, cloud: true },
  { label: "Sync across devices", atlas: "Manual backup & import", cloud: "Automatic" },
  { label: "Data lost if browser storage is cleared", atlas: "Yes, so keep backups", cloud: "No" },
];

const USE_CASES = [
  { icon: Briefcase, title: "Job seekers", body: "Write a resume, export a PDF, then turn it into a LinkedIn banner.", links: [["Resume builder", "/resume/?new=1"], ["LinkedIn banner", "/banners/?from=resume"]] },
  { icon: Laptop, title: "Developers", body: "Format JSON, generate types, test regex and decode tokens without pasting secrets into random sites.", links: [["JSON to TypeScript", "/tools/json/json-to-typescript/"], ["JWT Decoder", "/tools/developer/jwt-decoder/"]] },
  { icon: Palette, title: "Designers & creators", body: "Design social banners, compress images and build favicons in minutes.", links: [["Banner Studio", "/banners/"], ["Image Compressor", "/tools/image/image-compressor/"]] },
  { icon: GraduationCap, title: "Students", body: "Count words, clean pasted text, merge PDFs and keep notes in one place.", links: [["Word Counter", "/tools/text/word-counter/"], ["Merge PDFs", "/tools/pdf/pdf-merge/"]] },
  { icon: Megaphone, title: "Freelancers", body: "Watermark proposals, compute discounts and plan calls across time zones.", links: [["PDF Watermark", "/tools/pdf/pdf-watermark/"], ["World Clock", "/tools/productivity/world-clock/"]] },
  { icon: BookOpenCheck, title: "Everyone", body: "Percentages, units, dates and timers, without ads following you around.", links: [["Percentage Calculator", "/tools/productivity/percentage-calculator/"], ["Unit Converter", "/tools/productivity/unit-converter/"]] },
] as const;

const FEATURED = ["json-formatter", "pdf-merge", "image-compressor", "word-counter", "password-generator", "unit-converter", "regex-tester", "image-to-pdf"];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="mx-auto size-4 text-success" aria-label="Yes" />;
  if (value === false) return <Minus className="mx-auto size-4 opacity-60" aria-label="No" />;
  return <span className="text-[13px]">{value}</span>;
}

function SectionHeading({ eyebrow, title, body, id, tone }: { eyebrow: string; title: string; body?: string; id: string; tone?: string }) {
  return (
    <div className="max-w-2xl" data-tone={tone}>
      <p className="tone-text text-sm font-semibold">{eyebrow}</p>
      <h2 id={id} className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl">
        {title}
      </h2>
      {body && <p className="mt-4 text-muted-foreground text-pretty">{body}</p>}
    </div>
  );
}

/** Small, decorative product snippets for the hero composition. */
function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-xl" aria-hidden>
      <div className="absolute left-[18%] top-[4%] w-[52%] rotate-[-3deg] overflow-hidden rounded-lg border border-border bg-white shadow-lg transition-transform duration-700 [animation-delay:0ms] hover:rotate-0 motion-safe:animate-float">
        <ResumeThumbnail doc={withTemplate(SAMPLE_RESUME, "modern")} />
      </div>
      <div className="absolute left-0 top-[44%] w-[46%] -rotate-2 rounded-xl border border-border bg-popover p-3 shadow-lg motion-safe:animate-float [animation-delay:-2s]" data-tone="dev">
        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="tone-icon size-5">
            <Braces className="size-3" />
          </span>
          JSON → TypeScript
        </div>
        <pre className="mt-2 overflow-hidden rounded-md bg-code-bg p-2 font-mono text-[10px] leading-relaxed">
          <span className="text-[var(--syntax-keyword)]">export interface</span> <span className="text-[var(--syntax-property)]">User</span> {"{"}
          {"\n  "}id: <span className="text-[var(--syntax-bool)]">number</span>;{"\n  "}email: <span className="text-[var(--syntax-bool)]">string</span>;{"\n}"}
        </pre>
      </div>
      <div className="absolute right-0 top-[10%] w-[44%] rotate-[3deg] overflow-hidden rounded-xl border border-border bg-popover shadow-lg motion-safe:animate-float [animation-delay:-4s]" data-tone="design">
        <div className="h-16 bg-[linear-gradient(120deg,#2a1257,#7c3aed_55%,#f97316)] px-3 py-2.5">
          <p className="text-[11px] font-extrabold text-white">Zoë Marchetti-Okafor</p>
          <p className="text-[9px] text-white/80">Product Designer · Design Systems</p>
        </div>
        <p className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium">
          <PenTool className="tone-text size-3" /> LinkedIn banner · 1584×396
        </p>
      </div>
      <div className="absolute bottom-[4%] right-[4%] w-[42%] rotate-[2deg] rounded-xl border border-border bg-popover p-3 shadow-lg motion-safe:animate-float [animation-delay:-1s]" data-tone="files">
        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="tone-icon size-5">
            <FileStack className="size-3" />
          </span>
          Merge PDFs
        </div>
        <div className="mt-2 space-y-1">
          {["proposal.pdf", "invoice.pdf", "terms.pdf"].map((f, i) => (
            <div key={f} className="flex items-center justify-between rounded-md bg-muted px-2 py-1 text-[10px]">
              <span>{f}</span>
              <span className="text-muted-foreground">{[4, 1, 6][i]} pp</span>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute bottom-[12%] left-[10%] flex items-center gap-2 rounded-full border border-border bg-popover px-3 py-1.5 text-xs font-medium shadow-md">
        <span className="size-2 rounded-full bg-success" /> Saved in this browser · 0 uploads
      </div>
    </div>
  );
}

export default function HomePage() {
  const recentlyAdded = TOOLS.filter(isNewTool).slice(0, 8);
  const popular = TOOLS.filter((t) => t.popular).slice(0, 8);
  const showcaseTemplates: TemplateId[] = ["classic", "contemporary", "technical", "creative"];

  return (
    <>
      <JsonLd
        data={graph(
          organizationJsonLd(),
          websiteJsonLd(),
          webApplicationJsonLd({ name: APP_CONFIG.name, description: APP_CONFIG.description, path: "/" }),
          faqJsonLd(FAQ),
        )}
      />

      {/* 1. Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="bg-aurora pointer-events-none absolute inset-0" />
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black_25%,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pb-24 lg:pt-20">
          <div>
            <Badge tone="primary" className="enter h-7 px-3 text-xs" style={{ "--i": 0 } as React.CSSProperties}>
              <Sparkles /> One workspace · {Math.floor(TOOLS.length / 10) * 10}+ tools · No sign-up
            </Badge>
            <h1 className="enter mt-6 font-display text-5xl leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-[4.6rem]" style={{ "--i": 1 } as React.CSSProperties}>
              Everything you need to create, build &amp; <em className="text-gradient">get things done.</em>
            </h1>
            <p className="enter mt-6 max-w-xl text-lg text-muted-foreground text-pretty" style={{ "--i": 2 } as React.CSSProperties}>
              Your all-in-one workspace for resumes, developer utilities, creative design, PDFs and everyday productivity. Powerful tools, beautifully connected, and private by design: everything runs in your browser.
            </p>
            <div className="enter mt-8 flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
              <Button asChild variant="primary" size="lg">
                <Link href="/tools/">
                  Explore all tools <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/resume/?new=1">Create your resume</Link>
              </Button>
            </div>
            <ul className="enter mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground" style={{ "--i": 4 } as React.CSSProperties}>
              {[
                { icon: FolderLock, label: "Stored only in your browser" },
                { icon: FileDown, label: "PDF, PNG, CSV & JSON export" },
                { icon: WifiOff, label: "Works offline once loaded" },
              ].map((i) => (
                <li key={i.label} className="flex items-center gap-2">
                  <i.icon className="size-4 text-primary" aria-hidden /> {i.label}
                </li>
              ))}
            </ul>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* 2. Search + category shortcuts */}
      <section aria-label="Find a tool" className="relative z-10 -mt-4 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <ToolSearch />
        </div>
        <ul className="mx-auto mt-8 flex max-w-5xl flex-wrap justify-center gap-2">
          {TOOL_CATEGORIES.map((c) => (
            <li key={c.id} data-tone={c.tone}>
              <Link href={categoryHref(c.id)} className="tone-border inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-sm font-medium shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm">
                <c.icon className="tone-text size-4" aria-hidden />
                {c.name}
                <span className="text-xs tabular-nums text-muted-foreground">{toolsInCategory(c.id).length}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. Product areas */}
      <section aria-labelledby="areas" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <SectionHeading id="areas" eyebrow="One workspace, six disciplines" title="Pick a lane, or use them all together." body="Every area is fully working today, shares one design language and saves to the same private library on your device." />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCT_AREAS.map((a) => {
            const count = a.id === "career" ? TEMPLATE_LIST.length : areaToolCount(a);
            return (
              <li key={a.id} data-tone={a.tone} className="reveal">
                <div className="tone-border group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                  <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-[radial-gradient(closest-side,var(--tone-soft),transparent)] opacity-80 transition-transform duration-500 group-hover:scale-125" />
                  <div className="relative flex items-center justify-between">
                    <span className="tone-icon size-11">
                      <a.icon className="size-5" aria-hidden />
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">{a.id === "career" ? `${count} templates` : `${count} tools`}</span>
                  </div>
                  <h3 className="relative mt-5 text-xl font-semibold tracking-tight">
                    <Link href={a.href} className="after:absolute after:inset-0">
                      {a.name}
                    </Link>
                  </h3>
                  <p className="tone-text relative text-sm font-medium">{a.tagline}</p>
                  <p className="relative mt-2 text-sm text-muted-foreground text-pretty">{a.description}</p>
                  <ul className="relative z-10 mt-5 flex flex-wrap gap-1.5">
                    {a.highlights.map((h) => (
                      <li key={h.href}>
                        <Link href={h.href} className="inline-flex rounded-full border border-border bg-surface px-2.5 py-1 text-xs transition-colors hover:border-[var(--tone)] hover:text-[var(--tone)]">
                          {h.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 4. Featured tools */}
      <section aria-labelledby="featured" className="border-y border-border bg-surface-sunken/60">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading id="featured" eyebrow="Featured" title="Favourites from every corner of the workspace." />
            <Button asChild variant="secondary">
              <Link href="/tools/">
                All {TOOLS.length} tools <ArrowRight />
              </Link>
            </Button>
          </div>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED.filter((s) => TOOL_BY_SLUG.has(s)).map((slug) => (
              <li key={slug} className="reveal">
                <ToolCard slug={slug} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Showcases */}
      <section aria-labelledby="showcase" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <SectionHeading id="showcase" eyebrow="Inside the workspace" title="Real tools, not demos." body="A closer look at what you can do in each area. Every card opens the working feature." />
        <div className="mt-12 grid gap-4 lg:grid-cols-6">
          {/* Resume */}
          <Link href="/resume/templates/" data-tone="career" className="tone-border group reveal relative overflow-hidden rounded-2xl border border-border bg-card p-7 shadow-xs transition-shadow hover:shadow-lg lg:col-span-4 lg:row-span-2">
            <span className="tone-icon size-10">
              <BookOpenCheck className="size-5" aria-hidden />
            </span>
            <h3 className="mt-4 text-xl font-semibold tracking-tight">Resume Builder</h3>
            <p className="mt-2 max-w-lg text-muted-foreground text-pretty">{TEMPLATE_LIST.length} original templates, live multi-page preview, autosave, undo, quality checks and true PDF export with selectable text. Switch templates any time; your words never change.</p>
            <div className="pointer-events-none mt-8 grid grid-cols-2 gap-3 transition-transform duration-500 group-hover:-translate-y-1 sm:grid-cols-4">
              {showcaseTemplates.map((id, i) => (
                <div key={id} className="overflow-hidden rounded-md border border-border shadow-paper">
                  <LazyResumeThumbnail doc={withTemplate(i % 2 ? SAMPLE_DEVELOPER_RESUME : SAMPLE_RESUME, id)} className="aspect-[210/180]" />
                </div>
              ))}
            </div>
            <span className="tone-text mt-6 inline-flex items-center gap-1 text-sm font-medium">
              Browse templates <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
          {/* Developer */}
          <Link href={categoryHref("developer")} data-tone="dev" className="tone-border group reveal rounded-2xl border border-border bg-card p-6 shadow-xs transition-shadow hover:shadow-lg lg:col-span-2">
            <span className="tone-icon size-10">
              <Code2 className="size-5" aria-hidden />
            </span>
            <h3 className="mt-4 font-semibold tracking-tight">Developer tools</h3>
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">JSON, YAML, TypeScript, regex, JWT, cron, SemVer, hashes and IDs, powered by real parsers and formatters.</p>
            <pre className="mt-4 overflow-hidden rounded-lg bg-code-bg p-3 font-mono text-[11px] leading-relaxed" aria-hidden>
              <span className="text-[var(--syntax-comment)]"># 0 9 * * 1-5</span>
              {"\n"}At 09:00, on Monday–Friday
            </pre>
          </Link>
          {/* Writing */}
          <Link href={categoryHref("text")} data-tone="writing" className="tone-border group reveal rounded-2xl border border-border bg-card p-6 shadow-xs transition-shadow hover:shadow-lg lg:col-span-2">
            <span className="tone-icon size-10">
              <NotebookPen className="size-5" aria-hidden />
            </span>
            <h3 className="mt-4 font-semibold tracking-tight">Writing & documents</h3>
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">Word counts, diffs, case conversion, Markdown conversion and a Markdown notepad with tags and search.</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center" aria-hidden>
              {[
                ["1,248", "words"],
                ["6 min", "read"],
                ["14", "paras"],
              ].map(([v, l]) => (
                <div key={l} className="rounded-lg bg-muted px-2 py-2">
                  <p className="text-sm font-semibold tabular-nums">{v}</p>
                  <p className="text-[10px] text-muted-foreground">{l}</p>
                </div>
              ))}
            </div>
          </Link>
          {/* Design */}
          <Link href="/banners/" data-tone="design" className="tone-border group reveal overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs transition-shadow hover:shadow-lg lg:col-span-3">
            <span className="tone-icon size-10">
              <PenTool className="size-5" aria-hidden />
            </span>
            <h3 className="mt-4 font-semibold tracking-tight">Banner Studio & creative tools</h3>
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{BANNER_TEMPLATES.length} fully editable templates for LinkedIn, YouTube, X, Instagram and the web, plus image compression, cropping and favicons.</p>
            <div className="mt-5 grid grid-cols-3 gap-2" aria-hidden>
              {["linear-gradient(120deg,#0b1d33,#123c52)", "linear-gradient(135deg,#7c3aed,#f97316)", "linear-gradient(135deg,#f7f4ee,#e7e1d6)"].map((bg, i) => (
                <div key={bg} className="flex aspect-[4/1.4] flex-col justify-center rounded-md px-2 shadow-sm transition-transform duration-500 group-hover:-translate-y-0.5" style={{ background: bg, transitionDelay: `${i * 60}ms` }}>
                  <span className={`block h-1.5 w-2/3 rounded-full ${i === 2 ? "bg-stone-800" : "bg-white/90"}`} />
                  <span className={`mt-1 block h-1 w-1/2 rounded-full ${i === 2 ? "bg-stone-400" : "bg-white/50"}`} />
                </div>
              ))}
            </div>
          </Link>
          {/* Files */}
          <Link href={categoryHref("pdf")} data-tone="files" className="tone-border group reveal rounded-2xl border border-border bg-card p-6 shadow-xs transition-shadow hover:shadow-lg lg:col-span-3">
            <span className="tone-icon size-10">
              <FileStack className="size-5" aria-hidden />
            </span>
            <h3 className="mt-4 font-semibold tracking-tight">PDF, image & file utilities</h3>
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">Convert PDF, Word, Excel and CSV files, pull tables out of PDFs, and merge, split, optimise and watermark PDFs. Files never leave your device.</p>
            <ul className="mt-5 flex flex-wrap gap-1.5 text-xs" aria-hidden>
              {toolsInCategory("pdf").slice(0, 6).map((t) => (
                <li key={t.slug} className="rounded-full border border-border bg-surface px-2.5 py-1">
                  {t.name}
                </li>
              ))}
            </ul>
          </Link>
        </div>
      </section>

      {/* 6. Popular & recently added */}
      <section aria-label="Popular and new tools" className="border-y border-border bg-surface-sunken/60">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8">
          {[
            { id: "popular", eyebrow: "Popular", title: "Most-used tools", list: popular },
            { id: "new", eyebrow: "Recently added", title: "New in this release", list: recentlyAdded },
          ].map((block) => (
            <div key={block.id} className="min-w-0">
              <p className="text-sm font-semibold text-primary">{block.eyebrow}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">{block.title}</h2>
              <ul className="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {block.list.map((t) => {
                  const cat = getCategory(t.category);
                  return (
                    <li key={t.slug} data-tone={cat.tone}>
                      <Link href={toolHref(t)} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent">
                        <span className="tone-icon size-8 shrink-0">
                          <t.icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{t.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{t.description}</span>
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:block">{cat.short}</span>
                        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Privacy */}
      <section aria-labelledby="privacy" className="bg-[oklch(0.19_0.025_270)] text-[oklch(0.95_0.005_255)]">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:px-8">
          <div>
            <p className="text-sm font-semibold text-[oklch(0.82_0.1_285)]">
              <ShieldCheck className="mr-1.5 inline size-4" aria-hidden />
              Local-first by design
            </p>
            <h2 id="privacy" className="mt-2 font-display text-4xl tracking-tight text-balance sm:text-5xl">
              Your files are personal. They should stay that way.
            </h2>
            <p className="mt-5 text-[oklch(0.8_0.01_255)] text-pretty">
              Atlas has no backend for your documents. The resume you write, the PDFs you merge, the JSON you paste and the images you compress are processed by your own browser and saved on your device. The trade-off is honest: there&apos;s no automatic sync, so keep a backup.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-[oklch(0.85_0.01_255)]">
              {["No account, no tracking pixels on your documents", "Validated import and full workspace backups", "Open file formats: PDF, PNG, JSON, CSV, Markdown"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="size-4 text-[oklch(0.8_0.13_160)]" aria-hidden /> {t}
                </li>
              ))}
            </ul>
            <Button asChild variant="secondary" className="mt-8 border-white/15 bg-white/10 text-white hover:bg-white/15">
              <Link href="/privacy/">How your data is handled</Link>
            </Button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Atlas Workspace compared with typical cloud tools</caption>
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[oklch(0.78_0.01_255)]">
                  <th scope="col" className="px-5 py-3 font-medium">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col" className="px-5 py-3 text-center font-semibold text-white">
                    Atlas
                  </th>
                  <th scope="col" className="px-5 py-3 text-center font-medium">
                    Typical cloud tool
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
                    <td className="px-5 py-3.5 text-center text-[oklch(0.8_0.01_255)]">
                      <Cell value={row.cloud} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 8. Use cases */}
      <section aria-labelledby="use-cases" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <SectionHeading id="use-cases" eyebrow="Made for" title="Whatever you're working on today." />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {USE_CASES.map((u) => (
            <li key={u.title} className="reveal rounded-2xl border border-border bg-card p-6 shadow-xs">
              <u.icon className="size-5 text-primary" aria-hidden />
              <h3 className="mt-3 font-semibold tracking-tight">{u.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{u.body}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {u.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      {label} <ArrowRight className="size-3" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <div className="mt-10 flex items-center gap-4 rounded-2xl border border-border bg-[linear-gradient(135deg,var(--primary-soft),var(--cat-career-soft))] p-6">
          <Command className="size-6 shrink-0 text-primary" aria-hidden />
          <p className="text-sm text-pretty">
            <strong>Press Ctrl / ⌘ K anywhere</strong> to jump to any tool, page or document, or to create something new.
          </p>
        </div>
      </section>

      {/* 9. FAQ */}
      <section aria-labelledby="faq" className="mx-auto max-w-3xl px-4 pb-24 sm:px-6 lg:px-8">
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

      {/* 10. Final CTA */}
      <section className="px-4 pb-24 sm:px-6 lg:px-8">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-border bg-[linear-gradient(135deg,oklch(0.42_0.17_285),oklch(0.45_0.12_230)_55%,oklch(0.5_0.1_196))] px-8 py-14 text-center text-white shadow-lg sm:px-14">
          <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-20" />
          <h2 className="relative font-display text-4xl tracking-tight text-balance sm:text-5xl">One workspace. Dozens of powerful tools. Endless possibilities.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-white/85">No sign-up, no paywall for your own data. Open a tool and start working.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-white text-[oklch(0.3_0.1_280)] hover:bg-white/90">
              <Link href="/tools/">
                Explore all tools <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/10">
              <Link href="/resume/?new=1">Create your resume</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
