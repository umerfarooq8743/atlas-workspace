import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Briefcase,
  Check,
  Code2,
  Command,
  FileDown,
  FileText,
  FileUser,
  Sheet,
  LayoutDashboard,
  MousePointer2,
  Download,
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
import { DecorativeIcon } from "@/components/common/decorative-icon";
import { Badge } from "@/components/ui/display";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/primitives";
import { HomeIntro } from "@/components/marketing/home-intro";
import { ToolSearch } from "@/components/marketing/tool-search";
import { APP_CONFIG } from "@/config/app-config";
import { areaToolCount, PRODUCT_AREAS } from "@/config/product-areas";
import { getCategory, isNewTool, TOOL_BY_SLUG, TOOL_CATEGORIES, TOOLS, categoryHref, toolHref, toolsInCategory } from "@/config/tool-registry";
import { BANNER_TEMPLATES } from "@/features/banners/templates";
import { LazyResumeThumbnail } from "@/features/resume/components/template-thumbnail";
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
  { q: "Is Toolnest really free and private?", a: "Yes. Resumes, tools, notes, PDFs and banners are processed in your browser and saved on your device. There is no account, no upload and no server storing your documents." },
  { q: "Where are my documents saved?", a: "In your browser's local storage (IndexedDB) on this device. They don't sync automatically. Export a backup from My Documents whenever you want a copy, and import it anywhere." },
  { q: "Do the PDF tools upload my files?", a: "No. Merging, splitting, rotating, numbering and watermarking all happen in your browser with an open-source PDF library. Password-protected PDFs aren't supported, and very large files are limited by your device's memory." },
  { q: "Will my PDF resume pass applicant tracking systems?", a: "Toolnest exports real, selectable text with standard headings, and templates marked ATS-friendly use a simple single-column structure. No tool can guarantee how a specific employer's system reads a document, so we don't claim to." },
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
      <p className="eyebrow eyebrow-line">{eyebrow}</p>
      <h2 id={id} className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl">
        {title}
      </h2>
      {body && <p className="mt-4 text-muted-foreground text-pretty">{body}</p>}
    </div>
  );
}

const WORKSPACE_STARTS = [
  { name: "Resume builder", detail: "A resume you can be proud of", action: "Build a resume", href: "/resume/", icon: FileUser, tone: "career" },
  { name: "Writer", detail: "Documents, beautifully written", action: "Write a document", href: "/writer/", icon: FileText, tone: "writing" },
  { name: "Sheets", detail: "Bring your numbers together", action: "Open a spreadsheet", href: "/sheets/", icon: Sheet, tone: "productivity" },
  { name: "Banner studio", detail: "Make your next idea stand out", action: "Design a banner", href: "/banners/", icon: PenTool, tone: "design" },
  { name: "PDF & file tools", detail: "Merge, split and convert files", action: "Work with files", href: "/tools/pdf/", icon: FileStack, tone: "files" },
  { name: "Notes & code", detail: "A home for your thoughts", action: "Take a note", href: "/notes/", icon: NotebookPen, tone: "dev" },
] as const;

/** Working shortcuts, not fictional user activity or a screenshot. */
function HeroVisual() {
  return (
    <div className="home-workspace-preview relative overflow-hidden rounded-2xl border border-border bg-surface shadow-lg">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-sunken/70 px-5 py-3.5">
        <span className="flex gap-1.5" aria-hidden><span className="size-2 rounded-full bg-rose-400/80" /><span className="size-2 rounded-full bg-amber-400/80" /><span className="size-2 rounded-full bg-emerald-400/80" /></span>
        <span className="font-mono text-[10px] text-muted-foreground">TOOLNEST / YOUR WORKSPACE</span>
        <LayoutDashboard className="size-3.5 text-muted-foreground" aria-hidden />
      </div>
      <div className="p-5 sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div><p className="eyebrow">Make room for good work</p><h2 className="mt-2 font-display text-xl sm:text-2xl">What will you create today?</h2></div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft text-primary"><Sparkles className="size-4" aria-hidden /></span>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:gap-3.5">
          {WORKSPACE_STARTS.map((item, index) => (
            <li key={item.href} className="min-w-0">
              <Link href={item.href} data-tone={item.tone} className="home-preview-tile group relative flex h-full min-h-36 flex-col overflow-hidden rounded-2xl border border-border bg-surface p-3.5 sm:min-h-40 sm:p-4">
                <DecorativeIcon icon={item.icon} align="top" />
                <span className="relative flex items-start justify-between gap-2">
                  <span className="home-preview-icon icon-tile size-8 sm:size-9"><item.icon className="size-4" aria-hidden /></span>
                  <span aria-hidden className="home-preview-index font-mono text-[10px] tracking-wider">0{index + 1}</span>
                </span>
                <span className="relative mt-3 font-display text-[13px] leading-snug sm:text-sm">{item.name}</span>
                <span className="relative mt-1 max-w-[22ch] text-[11px] leading-snug text-muted-foreground">{item.detail}</span>
                <span className="home-preview-action relative mt-auto flex items-center justify-between gap-2 pt-2.5 text-[10px] font-semibold sm:text-[11px]">
                  <span>{item.action}</span><span className="home-preview-arrow flex size-5 shrink-0 items-center justify-center rounded-full"><ArrowRight className="size-3" aria-hidden /></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/dashboard/" className="mt-5 flex items-center justify-between rounded-xl bg-primary-soft px-4 py-3 text-xs font-medium text-primary-soft-foreground">Your tools. One organised workspace.<ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <div className="flex items-center gap-2 border-t border-border px-5 py-3 text-[11px] text-muted-foreground"><ShieldCheck className="size-3.5 text-success" aria-hidden /> Private by design. Your files stay in your browser.</div>
    </div>
  );
}

const AREA_COPY: Record<string, { title: string; body: string; action: string }> = {
  career: { title: "Build a better resume", body: "Choose a template, add your experience and download a polished PDF. Your details stay on your device.", action: "Open resume builder" },
  developer: { title: "Make code work for you", body: "Format JSON, compare changes, test patterns and decode data with practical tools for everyday development.", action: "Explore developer tools" },
  writing: { title: "Give your words a polish", body: "Count words, compare drafts, clean pasted text and turn Markdown into ready-to-use content.", action: "Explore writing tools" },
  design: { title: "Create something worth sharing", body: "Design a social banner, crop a photo or compress an image. Start with a template and make it yours.", action: "Open banner studio" },
  files: { title: "Get your files into shape", body: "Merge PDFs, convert Word documents, work with spreadsheets and import data without uploading your files.", action: "Explore file tools" },
  productivity: { title: "Make everyday tasks easier", body: "Convert units, calculate percentages, plan across time zones and find a little more focus in your day.", action: "Explore everyday tools" },
};

export default function HomePage() {
  const recentlyAdded = TOOLS.filter(isNewTool).slice(0, 8);
  const popular = TOOLS.filter((t) => t.popular).slice(0, 8);
  const showcaseTemplates: TemplateId[] = ["classic", "contemporary", "technical", "creative"];

  return (
    <>
      <HomeIntro />
      <div data-home-intro-target>
      <JsonLd
        data={graph(
          organizationJsonLd(),
          websiteJsonLd(),
          webApplicationJsonLd({ name: APP_CONFIG.name, description: APP_CONFIG.description, path: "/" }),
          faqJsonLd(FAQ),
        )}
      />

      {/* 1. Hero */}
      <section className="home-hero relative overflow-hidden border-b border-border/60">
        <div aria-hidden className="bg-glow pointer-events-none absolute inset-0" />
        <div aria-hidden className="bg-grid-fade pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black_25%,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-8 lg:pb-20 lg:pt-20">
          <div>
            <Badge tone="primary" className="enter h-7 px-3 text-xs" style={{ "--i": 0 } as React.CSSProperties}>
              <Sparkles /> Your free, private productivity workspace
            </Badge>
            <h1 className="enter mt-6 font-display text-[2.65rem] leading-[1.07] tracking-tight sm:text-6xl lg:text-[4.15rem]" style={{ "--i": 1 } as React.CSSProperties}>
              Create. Convert.<br /><span className="text-accent-gradient">Get things done.</span>
            </h1>
            <p className="enter mt-6 max-w-xl text-lg text-muted-foreground text-pretty" style={{ "--i": 2 } as React.CSSProperties}>
              Build a resume. Write a document. Edit a spreadsheet. Design a banner or convert a PDF. All the tools for your day, together in one place.
            </p>
            <div className="enter mt-8 flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
              <Button asChild variant="primary" size="lg">
                <Link href="/dashboard/">
                  Open your workspace <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/tools/">Explore all tools</Link>
              </Button>
            </div>
            <ul className="enter mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground" style={{ "--i": 4 } as React.CSSProperties}>
              {[
                { icon: FolderLock, label: "No account needed" },
                { icon: FileDown, label: "Export your work" },
                { icon: WifiOff, label: "Works offline once loaded" },
              ].map((i) => (
                <li key={i.label} className="flex items-center gap-2">
                  <i.icon className="size-4 text-primary" aria-hidden /> {i.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="enter min-w-0" style={{ "--i": 3 } as React.CSSProperties}><HeroVisual /></div>
        </div>
      </section>

      {/* 2. Search + category shortcuts */}
      <section aria-label="Find a tool" className="relative z-10 px-4 pb-6 pt-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 text-center text-sm font-medium">Have a quick task? Find the right tool.</p>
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
      <section aria-labelledby="areas" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <SectionHeading id="areas" eyebrow="A place for every kind of work" title="What would you like to do?" body="Start with the task in front of you. Each space has the tools you need, ready when you are." />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCT_AREAS.map((a) => {
            const count = a.id === "career" ? TEMPLATE_LIST.length : areaToolCount(a);
            const copy = AREA_COPY[a.id];
            return (
              <li key={a.id} data-tone={a.tone} className="reveal">
                <div className="tone-border group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                  <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-[radial-gradient(closest-side,var(--tone-soft),transparent)] opacity-80 transition-transform duration-500 group-hover:scale-125" />
                  <div className="relative flex items-center justify-between">
                    <span className="icon-tile size-11">
                      <a.icon className="size-5" aria-hidden />
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">{a.id === "career" ? `${count} templates` : `${count} tools`}</span>
                  </div>
                  <h3 className="relative mt-5 text-xl font-semibold tracking-tight">
                    <Link href={a.href} className="after:absolute after:inset-0">
                      {copy.title}
                    </Link>
                  </h3>
                  <p className="tone-text relative text-sm font-medium">{a.name}</p>
                  <p className="relative mt-2 text-sm text-muted-foreground text-pretty">{copy.body}</p>
                  <Link href={a.href} className="tone-text relative z-10 mt-5 inline-flex items-center gap-2 self-start text-sm font-semibold">{copy.action}<ArrowRight className="size-4" aria-hidden /></Link>
                  <ul className="relative z-10 mt-4 flex flex-wrap gap-1.5">
                    {a.highlights.slice(0, 3).map((h) => (
                      <li key={h.href}>
                        <Link href={h.href} className="inline-flex min-h-8 items-center rounded-lg border border-border bg-surface px-2.5 py-1 text-xs transition-colors hover:border-[var(--tone)] hover:text-[var(--tone)]">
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

      <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-24 border-y border-border bg-surface/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.5fr] lg:gap-16">
            <SectionHeading id="how-title" eyebrow="Less setup. More doing." title="From idea to done." body="No sign-up forms. No complicated setup. Just open a tool and make something useful." />
            <ol className="grid gap-6 sm:grid-cols-3">
              {[{ icon: MousePointer2, title: "Choose your tool", text: "Pick a workspace or search for the task you want to do." }, { icon: PenTool, title: "Make it yours", text: "Start from a template, add your content or open a file from your device." }, { icon: Download, title: "Take it with you", text: "Download your finished work. Back up saved documents to keep a copy." }].map((step, i) => <li key={step.title} className="relative"><span className="mb-5 flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-surface text-primary shadow-xs"><step.icon className="size-5" aria-hidden /></span><span className="font-mono text-xs text-muted-foreground">0{i + 1}</span></span><h3 className="font-display text-base">{step.title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p></li>)}
            </ol>
          </div>
        </div>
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
              Toolnest has no backend for your documents. The resume you write, the PDFs you merge, the JSON you paste and the images you compress are processed by your own browser and saved on your device. The trade-off is honest: there&apos;s no automatic sync, so keep a backup.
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
              <caption className="sr-only">Toolnest compared with typical cloud tools</caption>
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[oklch(0.78_0.01_255)]">
                  <th scope="col" className="px-5 py-3 font-medium">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col" className="px-5 py-3 text-center font-semibold text-white">
                    Toolnest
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
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-border bg-[linear-gradient(135deg,oklch(0.24_0.06_268),oklch(0.36_0.15_275)_55%,oklch(0.46_0.2_295))] px-8 py-14 text-center text-white shadow-lg sm:px-14">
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
      </div>
    </>
  );
}
