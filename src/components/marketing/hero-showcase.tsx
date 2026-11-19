"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Binary,
  BrainCircuit,
  Braces,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Code2,
  DatabaseZap,
  FileArchive,
  FileDiff,
  FileSpreadsheet,
  FileStack,
  FileText,
  FileType2,
  FileUser,
  FolderOpen,
  Gauge,
  ImageDown,
  Images,
  KeyRound,
  LayoutDashboard,
  NotebookPen,
  Pause,
  PenTool,
  Play,
  ReceiptText,
  IdCard,
  Heart,
  MoonStar,
  FileCheck2,
  FileSignature,
  Briefcase,
  Award,
  UtensilsCrossed,
  Megaphone,
  Presentation,
  Palette,
  Regex,
  Settings2,
  Sheet,
  ShieldCheck,
  Sigma,
  Sparkles,
  Table2,
  TimerReset,
} from "lucide-react";
import { DecorativeIcon } from "@/components/common/decorative-icon";

type Tone = "career" | "dev" | "writing" | "design" | "files" | "productivity";

interface ShowcaseItem {
  name: string;
  detail: string;
  action: string;
  href: string;
  icon: LucideIcon;
  tone: Tone;
}

interface ShowcaseSlide {
  id: string;
  label: string;
  eyebrow: string;
  title: string;
  badge: LucideIcon;
  cta: { label: string; href: string };
  items: ShowcaseItem[];
}

/** Every tile links to a working route; tool paths follow /tools/{category}/{slug}/. */
const SLIDES: ShowcaseSlide[] = [
  {
    id: "create",
    label: "Create",
    eyebrow: "Make room for good work",
    title: "What will you create today?",
    badge: Sparkles,
    cta: { label: "Open your workspace", href: "/dashboard/" },
    items: [
      { name: "Resume builder", detail: "A resume you can be proud of", action: "Build a resume", href: "/resume/", icon: FileUser, tone: "career" },
      { name: "Writer", detail: "Documents, beautifully written", action: "Write a document", href: "/writer/", icon: FileText, tone: "writing" },
      { name: "Sheets", detail: "Bring your numbers together", action: "Open a spreadsheet", href: "/sheets/", icon: Sheet, tone: "productivity" },
      { name: "Banner studio", detail: "Make your next idea stand out", action: "Design a banner", href: "/banners/", icon: PenTool, tone: "design" },
      { name: "Invoice studio", detail: "Invoices & quotes that get paid", action: "Create an invoice", href: "/invoices/", icon: ReceiptText, tone: "files" },
      { name: "Notes & code", detail: "A home for your thoughts", action: "Take a note", href: "/notes/", icon: NotebookPen, tone: "dev" },
    ],
  },
  {
    id: "business",
    label: "Business",
    eyebrow: "New · Invoice & Card Studio",
    title: "Get paid. Get noticed.",
    badge: Briefcase,
    cta: { label: "Open Invoice Studio", href: "/invoices/" },
    items: [
      { name: "Invoices", detail: "20 templates, your logo, PDF", action: "Create invoice", href: "/invoices/?new=invoice", icon: ReceiptText, tone: "files" },
      { name: "Quotations", detail: "Convert to an invoice in a click", action: "Write a quote", href: "/invoices/?new=quote", icon: FileSignature, tone: "productivity" },
      { name: "Receipts", detail: "Proof of payment in seconds", action: "Issue receipt", href: "/invoices/?new=receipt", icon: FileCheck2, tone: "dev" },
      { name: "Business cards", detail: "Scan-to-save QR, print sheets", action: "Design a card", href: "/cards/", icon: IdCard, tone: "career" },
      { name: "Nikkah & wedding", detail: "Bismillah, Urdu, gold arches", action: "Make invitation", href: "/cards/", icon: Heart, tone: "design" },
      { name: "Eid & Ramadan", detail: "Greetings and Iftar invites", action: "Send wishes", href: "/cards/", icon: MoonStar, tone: "writing" },
    ],
  },
  {
    id: "design",
    label: "Design",
    eyebrow: "New · Design studios",
    title: "Designed for you. Edited by you.",
    badge: Palette,
    cta: { label: "Make a certificate", href: "/certificates/" },
    items: [
      { name: "Certificates", detail: "Bulk PDF with verification QR", action: "Create certificate", href: "/certificates/", icon: Award, tone: "career" },
      { name: "Restaurant menus", detail: "Print, table card and TV board", action: "Design a menu", href: "/menus/", icon: UtensilsCrossed, tone: "files" },
      { name: "Social posts", detail: "Sales, launches and events", action: "Make a post", href: "/marketing/", icon: Megaphone, tone: "design" },
      { name: "Posters & flyers", detail: "A4 flyers to 18 × 24 posters", action: "Make a poster", href: "/marketing/", icon: Presentation, tone: "writing" },
      { name: "Invitations", detail: "Nikkah, Shaadi, Eid, birthdays", action: "Make an invite", href: "/cards/", icon: IdCard, tone: "productivity" },
      { name: "Banner studio", detail: "Multi-select pro editor", action: "Open studio", href: "/banners/", icon: PenTool, tone: "dev" },
    ],
  },
  {
    id: "intelligence",
    label: "Insights",
    eyebrow: "Your workspace, understood",
    title: "Turn your data into answers.",
    badge: BrainCircuit,
    cta: { label: "Open Toolnest Intelligence", href: "/intelligence/" },
    items: [
      { name: "Intelligence", detail: "Spot patterns across your work", action: "Scan workspace", href: "/intelligence/", icon: BrainCircuit, tone: "design" },
      { name: "Smart import", detail: "Profile CSV & Excel in seconds", action: "Import data", href: "/data-import/", icon: DatabaseZap, tone: "productivity" },
      { name: "My documents", detail: "Everything you saved, in one place", action: "Browse documents", href: "/documents/", icon: FolderOpen, tone: "career" },
      { name: "Dashboard", detail: "Pick up right where you left off", action: "Open dashboard", href: "/dashboard/", icon: LayoutDashboard, tone: "writing" },
      { name: "PDF tables", detail: "Pull tables out of any PDF", action: "Extract tables", href: "/tools/pdf/pdf-table-extractor/", icon: Table2, tone: "files" },
      { name: "Backup & settings", detail: "Export your whole workspace", action: "Manage data", href: "/settings/", icon: Settings2, tone: "dev" },
    ],
  },
  {
    id: "developer",
    label: "Developer",
    eyebrow: "Built for builders",
    title: "Code tools that respect secrets.",
    badge: Code2,
    cta: { label: "Explore developer tools", href: "/tools/developer/" },
    items: [
      { name: "JSON formatter", detail: "Validate, format and explore", action: "Format JSON", href: "/tools/json/json-formatter/", icon: Braces, tone: "dev" },
      { name: "JSON to TypeScript", detail: "Types generated from samples", action: "Generate types", href: "/tools/json/json-to-typescript/", icon: FileType2, tone: "writing" },
      { name: "Regex tester", detail: "Live matches and groups", action: "Test a pattern", href: "/tools/developer/regex-tester/", icon: Regex, tone: "design" },
      { name: "JWT decoder", detail: "Inspect tokens offline", action: "Decode a token", href: "/tools/developer/jwt-decoder/", icon: Binary, tone: "career" },
      { name: "Text diff", detail: "Compare changes side by side", action: "Compare text", href: "/tools/text/text-diff/", icon: FileDiff, tone: "files" },
      { name: "Cron helper", detail: "Schedules in plain English", action: "Read a cron", href: "/tools/developer/cron-helper/", icon: TimerReset, tone: "productivity" },
    ],
  },
  {
    id: "files",
    label: "Files",
    eyebrow: "Private file utilities",
    title: "Get your files into shape.",
    badge: ShieldCheck,
    cta: { label: "See every file tool", href: "/tools/pdf/" },
    items: [
      { name: "Merge PDFs", detail: "Combine files in your browser", action: "Merge files", href: "/tools/pdf/pdf-merge/", icon: FileStack, tone: "files" },
      { name: "PDF to Word", detail: "Editable DOCX from any PDF", action: "Convert PDF", href: "/tools/pdf/pdf-to-docx/", icon: FileText, tone: "writing" },
      { name: "Excel to CSV", detail: "Clean exports, every sheet", action: "Convert sheet", href: "/tools/pdf/xlsx-to-csv/", icon: FileSpreadsheet, tone: "productivity" },
      { name: "Optimise PDF", detail: "Lighter files, same pages", action: "Optimise", href: "/tools/pdf/pdf-optimize/", icon: Gauge, tone: "design" },
      { name: "ZIP archives", detail: "Bundle or extract privately", action: "Open a ZIP", href: "/tools/pdf/zip-archive/", icon: FileArchive, tone: "career" },
      { name: "Images to PDF", detail: "Photos into one clean PDF", action: "Build a PDF", href: "/tools/pdf/image-to-pdf/", icon: Images, tone: "dev" },
    ],
  },
  {
    id: "everyday",
    label: "Everyday",
    eyebrow: "Small tasks, done fast",
    title: "Everything for your day.",
    badge: Calculator,
    cta: { label: "Explore all tools", href: "/tools/" },
    items: [
      { name: "Image compressor", detail: "Smaller images, sharp results", action: "Compress", href: "/tools/image/image-compressor/", icon: ImageDown, tone: "design" },
      { name: "Word counter", detail: "Words, reading time and more", action: "Count words", href: "/tools/text/word-counter/", icon: Sigma, tone: "writing" },
      { name: "Unit converter", detail: "Length, weight, data and more", action: "Convert units", href: "/tools/productivity/unit-converter/", icon: Calculator, tone: "productivity" },
      { name: "World clock", detail: "Plan calls across time zones", action: "Plan a call", href: "/tools/productivity/world-clock/", icon: Clock3, tone: "files" },
      { name: "Password generator", detail: "Strong and generated locally", action: "Generate", href: "/tools/developer/password-generator/", icon: KeyRound, tone: "dev" },
      { name: "Percentages", detail: "Discounts, changes and ratios", action: "Calculate", href: "/tools/productivity/percentage-calculator/", icon: Calculator, tone: "career" },
    ],
  },
];

const INTERVAL_MS = 5500;

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return document.documentElement.dataset.reduceMotion === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Auto-rotating preview of every workspace area. Pauses on hover, focus, hidden tabs and reduced motion. */
export function HeroShowcase() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const total = SLIDES.length;
  const go = useCallback((next: number) => setIndex(((next % total) + total) % total), [total]);

  useEffect(() => {
    const update = () => setReduced(prefersReducedMotion());
    update();
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-reduce-motion"] });
    const onVisibility = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      mq.removeEventListener("change", update);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const running = playing && !hovered && !focused && visible && !reduced;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => go(index + 1), INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [running, index, go]);

  const slide = SLIDES[index];
  const Badge = slide.badge;

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Toolnest workspace features"
      className="home-workspace-preview hero-showcase relative overflow-hidden rounded-2xl border border-border bg-surface shadow-lg"
      data-running={running ? "true" : "false"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
      }}
    >
      <div aria-hidden className="hero-showcase-aura pointer-events-none absolute inset-0" data-tone={slide.items[0].tone} />

      <div className="relative flex items-center justify-between gap-3 border-b border-border bg-surface-sunken/70 px-5 py-2.5">
        <span className="flex gap-1.5" aria-hidden><span className="size-2 rounded-full bg-rose-400/80" /><span className="size-2 rounded-full bg-amber-400/80" /><span className="size-2 rounded-full bg-emerald-400/80" /></span>
        <span className="font-mono text-[10px] uppercase text-muted-foreground">Toolnest / {slide.label} <span className="opacity-60 tabular-nums">· {String(index + 1).padStart(2, "0")}/{String(total).padStart(2, "0")}</span></span>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
        >
          {playing ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
        </button>
      </div>

      <div className="relative p-4 sm:p-5 xl:p-6">
        <div key={`head-${slide.id}`} className="hero-showcase-head mb-4 [@media(min-width:1024px)_and_(max-height:720px)]:mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">{slide.eyebrow}</p>
            <h2 className="mt-1.5 font-display text-lg sm:text-xl xl:text-2xl">{slide.title}</h2>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft text-primary"><Badge className="size-4" aria-hidden /></span>
        </div>

        <ul
          key={`grid-${slide.id}`}
          id="hero-showcase-panel"
          aria-live={running ? "off" : "polite"}
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${total}: ${slide.label}`}
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"
        >
          {slide.items.map((item, i) => (
            <li key={item.href + item.name} className="hero-showcase-tile min-w-0" style={{ "--i": i } as React.CSSProperties}>
              <Link href={item.href} data-tone={item.tone} className="home-preview-tile group relative flex h-full min-h-32 flex-col overflow-hidden rounded-xl border border-border bg-surface p-3 sm:min-h-[8.5rem] sm:p-3.5 [@media(min-width:1024px)_and_(max-height:720px)]:min-h-[6.25rem] [@media(min-width:1024px)_and_(max-height:720px)]:p-3">
                <DecorativeIcon icon={item.icon} align="top" />
                <span className="relative flex items-start justify-between gap-2">
                  <span className="home-preview-icon icon-tile size-8"><item.icon className="size-4" aria-hidden /></span>
                  <span aria-hidden className="home-preview-index font-mono text-[10px] tracking-wider">0{i + 1}</span>
                </span>
                <span className="relative mt-2.5 font-display text-[13px] leading-snug">{item.name}</span>
                <span className="relative mt-0.5 line-clamp-2 max-w-[22ch] text-[11px] leading-snug text-muted-foreground [@media(min-width:1024px)_and_(max-height:720px)]:hidden">{item.detail}</span>
                <span className="home-preview-action relative mt-auto flex items-center justify-between gap-2 pt-2 text-[10px] font-semibold sm:text-[11px]">
                  <span>{item.action}</span><span className="home-preview-arrow flex size-5 shrink-0 items-center justify-center rounded-full"><ArrowRight className="size-3" aria-hidden /></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-4 [@media(min-width:1024px)_and_(max-height:720px)]:mt-3 flex items-center gap-3">
          <button type="button" onClick={() => go(index - 1)} aria-label="Previous slide" className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary">
            <ChevronLeft className="size-3.5" aria-hidden />
          </button>
          <div className="flex flex-1 gap-1.5" role="tablist" aria-label="Choose a slide">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-controls="hero-showcase-panel"
                aria-label={`Show ${s.label}`}
                onClick={() => go(i)}
                className="group/dot flex flex-1 flex-col gap-1.5 py-1 text-left"
              >
                <span className="hero-showcase-track relative block h-[3px] w-full overflow-hidden rounded-full">
                  <span
                    key={i === index ? `fill-${index}` : `idle-${i}`}
                    className="hero-showcase-fill absolute inset-y-0 left-0 rounded-full"
                    data-state={i < index ? "done" : i === index ? "active" : "idle"}
                    style={{ "--duration": `${INTERVAL_MS}ms` } as React.CSSProperties}
                  />
                </span>
                <span className={`hidden text-[10px] font-medium transition-colors sm:block [@media(min-width:1024px)_and_(max-height:720px)]:hidden ${i === index ? "text-foreground" : "text-muted-foreground group-hover/dot:text-foreground"}`}>{s.label}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(index + 1)} aria-label="Next slide" className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary">
            <ChevronRight className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="relative flex items-center justify-between gap-2 border-t border-border px-5 py-2.5 text-[11px] text-muted-foreground">
        <span className="flex min-w-0 items-center gap-2 truncate"><ShieldCheck className="size-3.5 text-success" aria-hidden /> Private by design. Files stay in your browser.</span>
        <Link key={`cta-${slide.id}`} href={slide.cta.href} className="hero-showcase-head hidden min-w-0 max-w-[50%] shrink items-center gap-1 truncate font-semibold text-primary hover:underline sm:inline-flex">{slide.cta.label}<ArrowRight className="size-3" aria-hidden /></Link>
      </div>
    </div>
  );
}
