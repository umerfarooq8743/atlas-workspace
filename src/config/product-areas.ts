import type { LucideIcon } from "lucide-react";
import { Braces, Calculator, FileStack, FileUser, NotebookPen, PenTool, Type } from "lucide-react";
import { categoryHref, toolsInCategory, type ToolCategoryId, type ToolTone } from "./tool-registry";

/**
 * The product areas shown on the homepage and in navigation. Each area
 * links to real routes; tool counts are derived from the registry so they
 * can never drift from what is actually implemented.
 */
export interface ProductArea {
  id: string;
  name: string;
  tagline: string;
  description: string;
  href: string;
  icon: LucideIcon;
  tone: ToolTone;
  /** Tool categories that belong to this area (for counts and listings). */
  categories: ToolCategoryId[];
  /** Highlighted destinations: tool slugs or workspace routes. */
  highlights: Array<{ label: string; href: string }>;
}

export const PRODUCT_AREAS: ProductArea[] = [
  {
    id: "career",
    name: "Career",
    tagline: "Resumes that get read",
    description: "A structured resume builder with 40+ original templates, live pagination, quality checks and PDF export.",
    href: "/resume/",
    icon: FileUser,
    tone: "career",
    categories: [],
    highlights: [
      { label: "Resume builder", href: "/resume/?new=1" },
      { label: "Template gallery", href: "/resume/templates/" },
      { label: "Resume → LinkedIn banner", href: "/banners/?from=resume" },
    ],
  },
  {
    id: "developer",
    name: "Developer",
    tagline: "Format, decode, generate",
    description: "JSON, YAML, TypeScript, regex, JWT, cron, hashes, UUIDs and more, with real parsers instead of fragile regex.",
    href: categoryHref("developer"),
    icon: Braces,
    tone: "dev",
    categories: ["developer", "json", "web"],
    highlights: [
      { label: "JSON Formatter", href: "/tools/json/json-formatter/" },
      { label: "Regex Tester", href: "/tools/developer/regex-tester/" },
      { label: "JSON to TypeScript", href: "/tools/json/json-to-typescript/" },
    ],
  },
  {
    id: "writing",
    name: "Writing",
    tagline: "Clean, count, compare",
    description: "Case conversion, word counts, diffs, Markdown conversion and a cleaner for text pasted from PDFs and Word.",
    href: categoryHref("text"),
    icon: Type,
    tone: "writing",
    categories: ["text"],
    highlights: [
      { label: "Word Counter", href: "/tools/text/word-counter/" },
      { label: "Text Compare", href: "/tools/text/text-diff/" },
      { label: "Text Cleaner", href: "/tools/text/text-cleaner/" },
    ],
  },
  {
    id: "design",
    name: "Design",
    tagline: "Banners, images, colour",
    description: "Banner Studio with 25+ editable templates, plus image compression, cropping, favicons, QR codes and palettes.",
    href: "/banners/",
    icon: PenTool,
    tone: "design",
    categories: ["image"],
    highlights: [
      { label: "Banner Studio", href: "/banners/" },
      { label: "Image Compressor", href: "/tools/image/image-compressor/" },
      { label: "Favicon Generator", href: "/tools/image/favicon-generator/" },
    ],
  },
  {
    id: "files",
    name: "PDF & Files",
    tagline: "Merge, split, convert",
    description: "Convert PDF, Word, Excel and CSV files, extract PDF tables, and merge, split, optimise and watermark PDFs.",
    href: categoryHref("pdf"),
    icon: FileStack,
    tone: "files",
    categories: ["pdf"],
    highlights: [
      { label: "Writer", href: "/writer/" },
      { label: "Sheets", href: "/sheets/" },
      { label: "Excel & CSV import", href: "/data-import/" },
      { label: "PDF to Word", href: "/tools/pdf/pdf-to-docx/" },
      { label: "Merge PDFs", href: "/tools/pdf/pdf-merge/" },
      { label: "Excel to CSV", href: "/tools/pdf/xlsx-to-csv/" },
    ],
  },
  {
    id: "productivity",
    name: "Everyday",
    tagline: "Calculate, plan, focus",
    description: "Percentages, loans, dates, units, time zones, a Pomodoro timer and Markdown notes for daily work.",
    href: categoryHref("productivity"),
    icon: Calculator,
    tone: "productivity",
    categories: ["productivity"],
    highlights: [
      { label: "Notepad & code editor", href: "/notes/" },
      { label: "Unit Converter", href: "/tools/productivity/unit-converter/" },
      { label: "Pomodoro Timer", href: "/tools/productivity/pomodoro-timer/" },
    ],
  },
];

export const NOTES_AREA = { name: "Notes", icon: NotebookPen, href: "/notes/" };

/** Number of distinct tools in an area (tools listed in several categories count once). */
export function areaToolCount(area: ProductArea): number {
  return new Set(area.categories.flatMap((c) => toolsInCategory(c).map((t) => t.slug))).size;
}
