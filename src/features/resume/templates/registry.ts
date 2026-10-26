import type { FontId } from "@/config/fonts";
import type { FontPairingId, ResumeSettings, SectionType, TemplateId } from "../schemas/resume";

export interface TemplateLayout {
  kind: "single" | "two-column";
  sidebar?: "left" | "right";
  /** Sidebar width as a fraction of the content width. */
  sidebarFraction?: number;
  /** Section types placed in the sidebar for two-column layouts. */
  sidebarSections?: SectionType[];
  /** Whether contact details render in the sidebar instead of the header. */
  contactsInSidebar?: boolean;
  /** Whether the name/headline render at the top of the sidebar (no full-width header). */
  headerInSidebar?: boolean;
}

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  description: string;
  tags: string[];
  atsFriendly: boolean;
  layout: TemplateLayout;
  fonts: { heading: FontId; body: FontId };
  defaultAccent: string;
  /** Multiplier applied to the base 10pt font size. */
  baseScale: number;
}

export const TEMPLATES: Record<TemplateId, TemplateDefinition> = {
  classic: {
    id: "classic",
    name: "Classic Professional",
    description: "Centred serif header and ruled sections. Timeless and conservative.",
    tags: ["Single column", "Serif", "Traditional"],
    atsFriendly: true,
    layout: { kind: "single" },
    fonts: { heading: "source-serif", body: "source-serif" },
    defaultAccent: "#1f2937",
    baseScale: 1.02,
  },
  modern: {
    id: "modern",
    name: "Modern Minimal",
    description: "Generous whitespace, crisp sans-serif type and a single accent colour.",
    tags: ["Single column", "Sans-serif", "Minimal"],
    atsFriendly: true,
    layout: { kind: "single" },
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#0f6e78",
    baseScale: 1,
  },
  executive: {
    id: "executive",
    name: "Executive",
    description: "Authoritative display serif headings with a strong rule for senior roles.",
    tags: ["Single column", "Display serif", "Leadership"],
    atsFriendly: true,
    layout: { kind: "single" },
    fonts: { heading: "playfair", body: "inter" },
    defaultAccent: "#1e3a5f",
    baseScale: 1,
  },
  compact: {
    id: "compact",
    name: "Compact",
    description: "Dense side-label layout that fits more experience on each page.",
    tags: ["Single column", "Dense", "Side labels"],
    atsFriendly: true,
    layout: { kind: "single" },
    fonts: { heading: "plex-sans", body: "plex-sans" },
    defaultAccent: "#334155",
    baseScale: 0.93,
  },
  creative: {
    id: "creative",
    name: "Creative",
    description: "Bold colour sidebar with your name, contacts and skills.",
    tags: ["Two column", "Colour sidebar", "Visual"],
    atsFriendly: false,
    layout: {
      kind: "two-column",
      sidebar: "left",
      sidebarFraction: 0.33,
      sidebarSections: ["skills", "languages", "certifications", "awards", "courses", "references"],
      contactsInSidebar: true,
      headerInSidebar: true,
    },
    fonts: { heading: "manrope", body: "manrope" },
    defaultAccent: "#5b3cc4",
    baseScale: 0.98,
  },
  technical: {
    id: "technical",
    name: "Technical",
    description: "Monospace accents and skill chips designed for engineers.",
    tags: ["Single column", "Monospace", "Developer"],
    atsFriendly: true,
    layout: { kind: "single" },
    fonts: { heading: "jetbrains", body: "plex-sans" },
    defaultAccent: "#0b7a52",
    baseScale: 0.98,
  },
  editorial: {
    id: "editorial",
    name: "Elegant Editorial",
    description: "Magazine-inspired italic serif display and centred small-caps headings.",
    tags: ["Single column", "Serif", "Elegant"],
    atsFriendly: true,
    layout: { kind: "single" },
    fonts: { heading: "playfair", body: "lora" },
    defaultAccent: "#7a2e3a",
    baseScale: 0.98,
  },
  contemporary: {
    id: "contemporary",
    name: "Contemporary Two-Column",
    description: "Main column for experience with a tinted sidebar for skills and details.",
    tags: ["Two column", "Sans-serif", "Balanced"],
    atsFriendly: false,
    layout: {
      kind: "two-column",
      sidebar: "right",
      sidebarFraction: 0.31,
      sidebarSections: ["skills", "languages", "certifications", "courses", "awards", "references"],
      contactsInSidebar: true,
    },
    fonts: { heading: "manrope", body: "inter" },
    defaultAccent: "#2457c5",
    baseScale: 0.98,
  },
};

export const TEMPLATE_LIST: TemplateDefinition[] = Object.values(TEMPLATES);

export interface FontPairing {
  id: FontPairingId;
  label: string;
  heading?: FontId;
  body?: FontId;
}

export const FONT_PAIRINGS: FontPairing[] = [
  { id: "template", label: "Template default" },
  { id: "inter", label: "Inter", heading: "inter", body: "inter" },
  { id: "plex", label: "IBM Plex Sans", heading: "plex-sans", body: "plex-sans" },
  { id: "manrope", label: "Manrope", heading: "manrope", body: "manrope" },
  { id: "source-serif", label: "Source Serif", heading: "source-serif", body: "source-serif" },
  { id: "lora", label: "Lora", heading: "lora", body: "lora" },
  { id: "playfair-inter", label: "Playfair + Inter", heading: "playfair", body: "inter" },
  { id: "mono-tech", label: "JetBrains Mono + Plex", heading: "jetbrains", body: "plex-sans" },
];

export function resolveFonts(settings: ResumeSettings): { heading: FontId; body: FontId } {
  const template = TEMPLATES[settings.templateId];
  const pairing = FONT_PAIRINGS.find((p) => p.id === settings.fontPairing);
  if (!pairing || pairing.id === "template" || !pairing.heading || !pairing.body) return template.fonts;
  return { heading: pairing.heading, body: pairing.body };
}

export const ACCENT_SWATCHES = ["#0f6e78", "#1e3a5f", "#2457c5", "#5b3cc4", "#7a2e3a", "#b4532a", "#0b7a52", "#334155", "#1f2937", "#9d174d"];

/* ------------------------------- Page geometry -------------------------------- */

export const PAGE_SIZES = {
  A4: { label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  Letter: { label: "US Letter (8.5 × 11 in)", widthMm: 215.9, heightMm: 279.4 },
} as const;

export const MARGINS = {
  compact: { x: 12, y: 11 },
  normal: { x: 16, y: 14 },
  spacious: { x: 20, y: 18 },
} as const;

export const LINE_HEIGHTS = { tight: 1.3, normal: 1.42, relaxed: 1.56 } as const;

export const MM_TO_PX = 96 / 25.4;
