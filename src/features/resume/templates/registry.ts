import type { FontId } from "@/config/fonts";
import type { FontPairingId, ResumeSettings, SectionType, TemplateId } from "../schemas/resume";

/*
 * Resume template registry.
 *
 * Every template renders the same resume data through the shared block
 * renderer (blocks.tsx) and paginator, so switching templates never loses
 * content. A template is defined by:
 *  - layout: single column or two columns, sidebar side/width/sections;
 *  - features: structural choices the renderer makes (inline entry
 *    headings, skill chips, split header, side labels, developer flair);
 *  - look: visual treatments applied as data attributes and styled in
 *    templates.css (header, name, section headings, bullets, decoration,
 *    sidebar, contacts, photo);
 *  - fonts, default accent colour and base type scale.
 * The first eight templates predate `look` and are styled by their id.
 */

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

export interface TemplateFeatures {
  /** "inline": title · subtitle on one line; "stacked": subtitle on its own row. */
  entry: "inline" | "stacked";
  skills: "chips" | "list";
  /** "split": name left, contacts stacked on the right. */
  header: "stacked" | "split";
  /** Section titles in a left gutter beside their content. */
  sideLabels: boolean;
  /** Developer flair: prompt-style name, contact prefixes, "##" headings. */
  tech: boolean;
}

export interface TemplateLook {
  header?: "left" | "center" | "split" | "banner" | "band-dark" | "bar" | "boxed" | "underline";
  name?: "bold" | "light" | "caps" | "italic" | "condensed";
  heading?: "caps" | "rule" | "underline" | "bar" | "pill" | "band" | "serif" | "center" | "dot" | "overline" | "bracket";
  bullet?: "dot" | "dash" | "square" | "arrow" | "chevron" | "ring";
  deco?: "none" | "top-band" | "side-strip" | "frame" | "corner" | "bottom-band";
  sidebar?: "solid" | "tint" | "rule" | "dark" | "plain";
  contacts?: "dot" | "bar" | "slash" | "stack";
  subtitle?: "accent" | "muted" | "italic" | "caps";
  dates?: "plain" | "pill" | "accent";
  photo?: "circle" | "rounded" | "none";
}

export const TEMPLATE_CATEGORIES = [
  { id: "professional", label: "Professional" },
  { id: "modern", label: "Modern" },
  { id: "executive", label: "Executive" },
  { id: "minimal", label: "Minimal" },
  { id: "ats", label: "ATS-friendly" },
  { id: "technical", label: "Tech & engineering" },
  { id: "creative", label: "Creative & design" },
  { id: "elegant", label: "Elegant" },
  { id: "academic", label: "Academic & research" },
  { id: "graduate", label: "Graduate & entry-level" },
  { id: "corporate", label: "Corporate & finance" },
  { id: "two-column", label: "Two-column" },
  { id: "compact", label: "Compact" },
  { id: "international", label: "International CV" },
  { id: "photo", label: "With photo" },
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]["id"];

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  description: string;
  /** Short descriptors shown on cards. */
  tags: string[];
  categories: TemplateCategory[];
  /** Suggested roles, used for search. */
  roles: string[];
  atsFriendly: boolean;
  layout: TemplateLayout;
  features: TemplateFeatures;
  look?: TemplateLook;
  fonts: { heading: FontId; body: FontId };
  defaultAccent: string;
  /** Multiplier applied to the base 10pt font size. */
  baseScale: number;
}

const STACKED: TemplateFeatures = { entry: "stacked", skills: "list", header: "stacked", sideLabels: false, tech: false };
const f = (patch: Partial<TemplateFeatures>): TemplateFeatures => ({ ...STACKED, ...patch });

const SIDE_DEFAULT: SectionType[] = ["skills", "languages", "certifications", "awards", "courses", "references"];
const twoCol = (sidebar: "left" | "right", extra: Partial<TemplateLayout> = {}): TemplateLayout => ({ kind: "two-column", sidebar, sidebarFraction: 0.32, sidebarSections: SIDE_DEFAULT, contactsInSidebar: true, ...extra });

export const TEMPLATES: Record<TemplateId, TemplateDefinition> = {
  /* ------------------------------ Original eight ------------------------------ */
  classic: {
    id: "classic",
    name: "Classic Professional",
    description: "Centred serif header and ruled sections. Timeless and conservative.",
    tags: ["Single column", "Serif", "Traditional"],
    categories: ["professional", "ats", "corporate"],
    roles: ["lawyer", "accountant", "administrator", "civil service"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    fonts: { heading: "source-serif", body: "source-serif" },
    defaultAccent: "#1f2937",
    baseScale: 1.02,
  },
  modern: {
    id: "modern",
    name: "Modern Minimal",
    description: "Generous whitespace, crisp sans-serif type and a single accent colour.",
    tags: ["Single column", "Sans-serif", "Minimal"],
    categories: ["modern", "minimal", "ats"],
    roles: ["product manager", "analyst", "operations", "generalist"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ entry: "inline" }),
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#0f6e78",
    baseScale: 1,
  },
  executive: {
    id: "executive",
    name: "Executive",
    description: "Authoritative display serif headings with a strong rule for senior roles.",
    tags: ["Single column", "Display serif", "Leadership"],
    categories: ["executive", "professional", "ats"],
    roles: ["director", "vice president", "head of", "chief"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ header: "split" }),
    fonts: { heading: "playfair", body: "inter" },
    defaultAccent: "#1e3a5f",
    baseScale: 1,
  },
  compact: {
    id: "compact",
    name: "Compact",
    description: "Dense side-label layout that fits more experience on each page.",
    tags: ["Single column", "Dense", "Side labels"],
    categories: ["compact", "ats", "professional"],
    roles: ["consultant", "engineer", "senior individual contributor"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ header: "split", sideLabels: true }),
    fonts: { heading: "plex-sans", body: "plex-sans" },
    defaultAccent: "#334155",
    baseScale: 0.93,
  },
  creative: {
    id: "creative",
    name: "Creative",
    description: "Bold colour sidebar with your name, contacts and skills.",
    tags: ["Two column", "Colour sidebar", "Visual"],
    categories: ["creative", "two-column"],
    roles: ["designer", "illustrator", "content creator", "marketing"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.33, headerInSidebar: true }),
    features: f({ skills: "chips" }),
    fonts: { heading: "manrope", body: "manrope" },
    defaultAccent: "#5b3cc4",
    baseScale: 0.98,
  },
  technical: {
    id: "technical",
    name: "Technical",
    description: "Monospace accents and skill chips designed for engineers.",
    tags: ["Single column", "Monospace", "Developer"],
    categories: ["technical", "ats"],
    roles: ["software engineer", "devops", "sre", "data engineer"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips", tech: true }),
    fonts: { heading: "jetbrains", body: "plex-sans" },
    defaultAccent: "#0b7a52",
    baseScale: 0.98,
  },
  editorial: {
    id: "editorial",
    name: "Elegant Editorial",
    description: "Magazine-inspired italic serif display and centred small-caps headings.",
    tags: ["Single column", "Serif", "Elegant"],
    categories: ["elegant", "creative", "ats"],
    roles: ["writer", "editor", "communications", "publishing"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    fonts: { heading: "playfair", body: "lora" },
    defaultAccent: "#7a2e3a",
    baseScale: 0.98,
  },
  contemporary: {
    id: "contemporary",
    name: "Contemporary Two-Column",
    description: "Main column for experience with a tinted sidebar for skills and details.",
    tags: ["Two column", "Sans-serif", "Balanced"],
    categories: ["modern", "two-column", "professional"],
    roles: ["product manager", "marketing manager", "consultant"],
    atsFriendly: false,
    layout: twoCol("right", { sidebarFraction: 0.31, sidebarSections: ["skills", "languages", "certifications", "courses", "awards", "references"] }),
    features: f({ skills: "chips" }),
    fonts: { heading: "manrope", body: "inter" },
    defaultAccent: "#2457c5",
    baseScale: 0.98,
  },

  /* ------------------------------- Modern & minimal ------------------------------ */
  aurora: {
    id: "aurora",
    name: "Aurora",
    description: "A full-width colour banner for your name with soft pill headings.",
    tags: ["Single column", "Colour banner", "Friendly"],
    categories: ["modern", "creative"],
    roles: ["marketing", "customer success", "community", "product"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "banner", name: "bold", heading: "pill", bullet: "dot", contacts: "dot", subtitle: "accent" },
    fonts: { heading: "manrope", body: "inter" },
    defaultAccent: "#6d28d9",
    baseScale: 0.98,
  },
  nordic: {
    id: "nordic",
    name: "Nordic",
    description: "Light, airy type with hairline rules and nothing that isn't needed.",
    tags: ["Single column", "Light weight", "Airy"],
    categories: ["minimal", "modern", "ats"],
    roles: ["designer", "researcher", "architect", "product"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "left", name: "light", heading: "rule", bullet: "dash", contacts: "slash", subtitle: "muted" },
    fonts: { heading: "geist", body: "geist" },
    defaultAccent: "#475569",
    baseScale: 1,
  },
  zen: {
    id: "zen",
    name: "Zen",
    description: "Centred, quiet and monochrome. Your experience does the talking.",
    tags: ["Single column", "Monochrome", "Centred"],
    categories: ["minimal", "ats"],
    roles: ["any role", "career changer", "generalist"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "center", name: "caps", heading: "center", bullet: "dash", contacts: "bar", subtitle: "italic" },
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#27272a",
    baseScale: 0.99,
  },
  horizon: {
    id: "horizon",
    name: "Horizon",
    description: "Underlined header with a slim, ruled sidebar for skills and languages.",
    tags: ["Two column", "Ruled sidebar", "Clean"],
    categories: ["modern", "two-column"],
    roles: ["analyst", "project manager", "account manager"],
    atsFriendly: false,
    layout: twoCol("right", { sidebarFraction: 0.3, contactsInSidebar: false }),
    features: f({ skills: "chips" }),
    look: { header: "underline", name: "bold", heading: "caps", bullet: "dot", sidebar: "rule", contacts: "dot", subtitle: "accent" },
    fonts: { heading: "manrope", body: "manrope" },
    defaultAccent: "#0e7490",
    baseScale: 0.97,
  },
  metro: {
    id: "metro",
    name: "Metro",
    description: "A dark title band and bold geometric type with confident accents.",
    tags: ["Single column", "Dark header", "Geometric"],
    categories: ["modern", "creative"],
    roles: ["startup", "growth", "sales", "product"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "band-dark", name: "bold", heading: "caps", bullet: "square", contacts: "slash", subtitle: "accent", dates: "accent" },
    fonts: { heading: "space-grotesk", body: "inter" },
    defaultAccent: "#ea580c",
    baseScale: 0.97,
  },
  meridian: {
    id: "meridian",
    name: "Meridian",
    description: "Accent bar beside your name and clean rules between sections.",
    tags: ["Single column", "Accent bar", "Balanced"],
    categories: ["professional", "modern", "ats"],
    roles: ["operations", "hr", "project manager", "analyst"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "bar", name: "bold", heading: "rule", bullet: "dot", contacts: "dot", subtitle: "accent" },
    fonts: { heading: "plex-sans", body: "plex-sans" },
    defaultAccent: "#0f6e78",
    baseScale: 0.99,
  },

  /* --------------------------- Executive & corporate ---------------------------- */
  keystone: {
    id: "keystone",
    name: "Keystone",
    description: "A deep navy title band with serif headings for leadership roles.",
    tags: ["Single column", "Dark header", "Serif headings"],
    categories: ["executive", "corporate"],
    roles: ["general manager", "director", "operations lead"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ header: "split" }),
    look: { header: "band-dark", name: "bold", heading: "serif", bullet: "square", contacts: "stack", subtitle: "accent" },
    fonts: { heading: "playfair", body: "inter" },
    defaultAccent: "#1e3a8a",
    baseScale: 0.99,
  },
  summit: {
    id: "summit",
    name: "Summit",
    description: "A framed page, centred capital name and refined serif detailing.",
    tags: ["Single column", "Framed", "Formal"],
    categories: ["executive", "elegant"],
    roles: ["c-suite", "partner", "board member"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "center", name: "caps", heading: "center", bullet: "ring", deco: "frame", contacts: "bar", subtitle: "caps" },
    fonts: { heading: "playfair", body: "lora" },
    defaultAccent: "#78350f",
    baseScale: 0.97,
  },
  slate: {
    id: "slate",
    name: "Slate Corporate",
    description: "A thin accent band, split header and underlined headings. Safe for any office.",
    tags: ["Single column", "Split header", "Corporate"],
    categories: ["corporate", "professional", "ats"],
    roles: ["banking", "insurance", "procurement", "administration"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ header: "split" }),
    look: { header: "split", name: "bold", heading: "underline", bullet: "square", deco: "top-band", contacts: "stack", subtitle: "muted" },
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#334155",
    baseScale: 0.99,
  },
  ledger: {
    id: "ledger",
    name: "Ledger",
    description: "Conservative serif body with crisp sans headings, built for finance.",
    tags: ["Single column", "Serif body", "Finance"],
    categories: ["corporate", "professional", "ats"],
    roles: ["financial analyst", "accountant", "auditor", "investment"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ header: "split" }),
    look: { header: "underline", name: "bold", heading: "underline", bullet: "dot", contacts: "stack", subtitle: "italic", dates: "plain" },
    fonts: { heading: "plex-sans", body: "source-serif" },
    defaultAccent: "#14532d",
    baseScale: 1,
  },
  boardroom: {
    id: "boardroom",
    name: "Boardroom",
    description: "A tinted header panel with bar headings for management profiles.",
    tags: ["Single column", "Header panel", "Management"],
    categories: ["executive", "corporate", "professional"],
    roles: ["manager", "program manager", "consulting manager"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "boxed", name: "bold", heading: "bar", bullet: "dot", contacts: "dot", subtitle: "accent" },
    fonts: { heading: "inter", body: "source-serif" },
    defaultAccent: "#1d4ed8",
    baseScale: 0.99,
  },
  consultant: {
    id: "consultant",
    name: "Consultant",
    description: "Overlined section headings and square bullets for crisp, structured stories.",
    tags: ["Single column", "Overlined", "Structured"],
    categories: ["corporate", "professional", "ats"],
    roles: ["management consultant", "strategy", "business analyst"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ header: "split", entry: "inline" }),
    look: { header: "split", name: "bold", heading: "overline", bullet: "square", contacts: "stack", subtitle: "muted" },
    fonts: { heading: "plex-sans", body: "inter" },
    defaultAccent: "#0f766e",
    baseScale: 0.98,
  },

  /* ------------------------------ Tech & data ------------------------------ */
  kernel: {
    id: "kernel",
    name: "Kernel",
    description: "A tidy engineering layout with inline roles, rules and skill chips.",
    tags: ["Single column", "Skill chips", "Engineering"],
    categories: ["technical", "ats"],
    roles: ["backend engineer", "full-stack developer", "platform engineer"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "underline", name: "bold", heading: "rule", bullet: "chevron", contacts: "slash", subtitle: "accent", dates: "plain" },
    fonts: { heading: "plex-sans", body: "plex-sans" },
    defaultAccent: "#2563eb",
    baseScale: 0.97,
  },
  terminal: {
    id: "terminal",
    name: "Terminal",
    description: "A dark sidebar with monospace details for developers who ship.",
    tags: ["Two column", "Dark sidebar", "Monospace"],
    categories: ["technical", "two-column", "creative"],
    roles: ["software engineer", "security engineer", "open-source maintainer"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.31, headerInSidebar: true }),
    features: f({ entry: "inline", skills: "chips", tech: true }),
    look: { name: "bold", heading: "bracket", bullet: "chevron", sidebar: "dark", subtitle: "accent" },
    fonts: { heading: "jetbrains", body: "plex-sans" },
    defaultAccent: "#22c55e",
    baseScale: 0.95,
  },
  quant: {
    id: "quant",
    name: "Quant",
    description: "Bracketed headings and chevron bullets for data scientists and analysts.",
    tags: ["Single column", "Data", "Precise"],
    categories: ["technical", "ats"],
    roles: ["data scientist", "machine learning engineer", "quantitative analyst"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "left", name: "bold", heading: "bracket", bullet: "chevron", contacts: "slash", subtitle: "accent", dates: "pill" },
    fonts: { heading: "jetbrains", body: "inter" },
    defaultAccent: "#7c3aed",
    baseScale: 0.97,
  },
  vector: {
    id: "vector",
    name: "Vector",
    description: "Dot headings and a tinted sidebar, designed for product managers.",
    tags: ["Two column", "Tinted sidebar", "Product"],
    categories: ["two-column", "modern", "technical"],
    roles: ["product manager", "product owner", "technical program manager"],
    atsFriendly: false,
    layout: twoCol("right", { sidebarFraction: 0.3 }),
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "left", name: "bold", heading: "dot", bullet: "dot", sidebar: "tint", subtitle: "accent", dates: "pill" },
    fonts: { heading: "manrope", body: "inter" },
    defaultAccent: "#db2777",
    baseScale: 0.97,
  },

  /* ---------------------------- Creative & design ---------------------------- */
  atelier: {
    id: "atelier",
    name: "Atelier",
    description: "A charcoal sidebar with your photo, plus bold geometric headings.",
    tags: ["Two column", "Photo", "Dark sidebar"],
    categories: ["creative", "two-column", "photo"],
    roles: ["ux designer", "art director", "brand designer"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.33, headerInSidebar: true }),
    features: f({ skills: "chips" }),
    look: { name: "bold", heading: "bar", bullet: "dot", sidebar: "dark", subtitle: "accent", photo: "circle" },
    fonts: { heading: "space-grotesk", body: "inter" },
    defaultAccent: "#f59e0b",
    baseScale: 0.97,
  },
  canvas: {
    id: "canvas",
    name: "Canvas",
    description: "A vivid colour sidebar on the right with a rounded photo and display serif name.",
    tags: ["Two column", "Photo", "Colour sidebar"],
    categories: ["creative", "two-column", "photo"],
    roles: ["graphic designer", "photographer", "social media manager"],
    atsFriendly: false,
    layout: twoCol("right", { sidebarFraction: 0.32, headerInSidebar: true }),
    features: f({ skills: "chips" }),
    look: { name: "bold", heading: "caps", bullet: "ring", sidebar: "solid", subtitle: "accent", photo: "rounded" },
    fonts: { heading: "dm-serif", body: "manrope" },
    defaultAccent: "#be185d",
    baseScale: 0.97,
  },
  folio: {
    id: "folio",
    name: "Folio",
    description: "A side colour strip and an oversized light serif name, like a portfolio cover.",
    tags: ["Single column", "Side strip", "Display serif"],
    categories: ["creative", "elegant"],
    roles: ["designer", "architect", "creative director"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "left", name: "light", heading: "caps", bullet: "dash", deco: "side-strip", contacts: "slash", subtitle: "accent" },
    fonts: { heading: "instrument", body: "inter" },
    defaultAccent: "#0d9488",
    baseScale: 1,
  },
  pulse: {
    id: "pulse",
    name: "Pulse",
    description: "Energetic banner, pill headings and arrow bullets for marketers.",
    tags: ["Single column", "Banner", "Energetic"],
    categories: ["creative", "modern"],
    roles: ["marketing manager", "brand manager", "growth marketer"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "banner", name: "condensed", heading: "pill", bullet: "arrow", contacts: "bar", subtitle: "accent", dates: "pill" },
    fonts: { heading: "bebas", body: "inter" },
    defaultAccent: "#e11d48",
    baseScale: 0.98,
  },
  sienna: {
    id: "sienna",
    name: "Sienna",
    description: "Warm terracotta sidebar holding your name and details, with serif headings.",
    tags: ["Two column", "Warm colour", "Serif"],
    categories: ["creative", "two-column", "elegant"],
    roles: ["hospitality", "interior designer", "events", "retail"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.34, headerInSidebar: true }),
    features: STACKED,
    look: { name: "bold", heading: "serif", bullet: "dot", sidebar: "solid", subtitle: "italic" },
    fonts: { heading: "dm-serif", body: "manrope" },
    defaultAccent: "#b4532a",
    baseScale: 0.98,
  },

  /* ------------------------------- Elegant ------------------------------- */
  monarch: {
    id: "monarch",
    name: "Monarch",
    description: "Italic display name, centred rules and a hairline frame.",
    tags: ["Single column", "Italic serif", "Framed"],
    categories: ["elegant", "executive"],
    roles: ["luxury retail", "fashion", "public relations"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "center", name: "italic", heading: "center", bullet: "ring", deco: "frame", contacts: "dot", subtitle: "caps" },
    fonts: { heading: "playfair", body: "lora" },
    defaultAccent: "#6b21a8",
    baseScale: 0.98,
  },
  linen: {
    id: "linen",
    name: "Linen",
    description: "Soft serif text, italic name and understated underlines.",
    tags: ["Single column", "Serif", "Understated"],
    categories: ["elegant", "minimal", "ats"],
    roles: ["teacher", "counsellor", "non-profit", "writer"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "left", name: "italic", heading: "underline", bullet: "dash", contacts: "slash", subtitle: "italic" },
    fonts: { heading: "lora", body: "lora" },
    defaultAccent: "#9a3412",
    baseScale: 1,
  },

  /* --------------------------- Academic & research --------------------------- */
  ivy: {
    id: "ivy",
    name: "Ivy",
    description: "Traditional academic CV with centred heading rules and serif type.",
    tags: ["Single column", "Academic", "Serif"],
    categories: ["academic", "ats", "professional"],
    roles: ["professor", "lecturer", "postdoctoral researcher"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "center", name: "bold", heading: "center", bullet: "ring", contacts: "bar", subtitle: "italic" },
    fonts: { heading: "source-serif", body: "source-serif" },
    defaultAccent: "#14532d",
    baseScale: 1,
  },
  scholar: {
    id: "scholar",
    name: "Scholar",
    description: "Overlined headings and a quiet underlined header for publication-heavy CVs.",
    tags: ["Single column", "Publications", "Serif"],
    categories: ["academic", "ats"],
    roles: ["phd candidate", "research scientist", "academic"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "underline", name: "bold", heading: "overline", bullet: "dash", contacts: "dot", subtitle: "italic" },
    fonts: { heading: "lora", body: "lora" },
    defaultAccent: "#1e40af",
    baseScale: 0.99,
  },
  researcher: {
    id: "researcher",
    name: "Researcher",
    description: "Sentence-case serif headings and generous spacing for research CVs.",
    tags: ["Single column", "Research", "Readable"],
    categories: ["academic", "ats"],
    roles: ["clinical researcher", "scientist", "policy researcher"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: STACKED,
    look: { header: "center", name: "bold", heading: "serif", bullet: "dot", contacts: "dot", subtitle: "muted" },
    fonts: { heading: "source-serif", body: "inter" },
    defaultAccent: "#0f766e",
    baseScale: 1,
  },

  /* ------------------------- Graduate & entry-level ------------------------- */
  graduate: {
    id: "graduate",
    name: "Graduate",
    description: "Filled heading bands make a short first resume look complete.",
    tags: ["Single column", "Heading bands", "Entry-level"],
    categories: ["graduate", "modern"],
    roles: ["graduate", "intern", "career starter"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ skills: "chips" }),
    look: { header: "center", name: "bold", heading: "band", bullet: "dot", contacts: "dot", subtitle: "accent" },
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#2563eb",
    baseScale: 1.01,
  },
  campus: {
    id: "campus",
    name: "Campus",
    description: "Friendly two-column layout with a ruled sidebar for skills and activities.",
    tags: ["Two column", "Ruled sidebar", "Student"],
    categories: ["graduate", "two-column"],
    roles: ["student", "graduate", "trainee"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.3 }),
    features: f({ skills: "chips" }),
    look: { header: "left", name: "bold", heading: "dot", bullet: "dot", sidebar: "rule", subtitle: "accent" },
    fonts: { heading: "manrope", body: "manrope" },
    defaultAccent: "#059669",
    baseScale: 0.99,
  },
  intern: {
    id: "intern",
    name: "Intern",
    description: "Compact, clean and confident: fits projects and coursework on one page.",
    tags: ["Single column", "Compact", "Entry-level"],
    categories: ["graduate", "compact", "ats"],
    roles: ["intern", "apprentice", "junior developer"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ entry: "inline", skills: "chips" }),
    look: { header: "left", name: "bold", heading: "dot", bullet: "dash", contacts: "slash", subtitle: "accent" },
    fonts: { heading: "geist", body: "geist" },
    defaultAccent: "#0891b2",
    baseScale: 0.95,
  },

  /* -------------------------------- Compact -------------------------------- */
  dense: {
    id: "dense",
    name: "Dense",
    description: "Side labels and tight spacing to fit a long career on fewer pages.",
    tags: ["Single column", "Side labels", "Space-saving"],
    categories: ["compact", "ats", "professional"],
    roles: ["senior engineer", "consultant", "contractor"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ header: "split", sideLabels: true, entry: "inline" }),
    look: { header: "split", name: "bold", heading: "caps", bullet: "dot", contacts: "stack", subtitle: "muted" },
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#4338ca",
    baseScale: 0.9,
  },
  brief: {
    id: "brief",
    name: "Brief",
    description: "A one-page workhorse: inline roles, small type and clear rules.",
    tags: ["Single column", "One page", "Efficient"],
    categories: ["compact", "ats", "minimal"],
    roles: ["any role", "sales", "operations"],
    atsFriendly: true,
    layout: { kind: "single" },
    features: f({ entry: "inline" }),
    look: { header: "left", name: "bold", heading: "rule", bullet: "dot", contacts: "dot", subtitle: "muted" },
    fonts: { heading: "inter", body: "inter" },
    defaultAccent: "#0f172a",
    baseScale: 0.9,
  },

  /* ------------------------------ International ------------------------------ */
  continental: {
    id: "continental",
    name: "Continental",
    description: "A European-style CV with a photo, side labels and full contact details.",
    tags: ["Single column", "Photo", "Side labels"],
    categories: ["international", "photo", "professional"],
    roles: ["engineer", "nurse", "teacher", "any role in Europe"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ header: "split", sideLabels: true }),
    look: { header: "split", name: "bold", heading: "caps", bullet: "dot", contacts: "stack", subtitle: "accent", photo: "rounded" },
    fonts: { heading: "source-serif", body: "inter" },
    defaultAccent: "#1e40af",
    baseScale: 0.96,
  },
  globe: {
    id: "globe",
    name: "Globe",
    description: "International CV with a tinted sidebar, photo and languages up front.",
    tags: ["Two column", "Photo", "Languages first"],
    categories: ["international", "two-column", "photo"],
    roles: ["hospitality", "logistics", "translator", "international roles"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.33, headerInSidebar: true, sidebarSections: ["languages", "skills", "certifications", "awards", "courses", "references"] }),
    features: f({ skills: "chips" }),
    look: { name: "bold", heading: "underline", bullet: "dot", sidebar: "tint", subtitle: "accent", photo: "circle" },
    fonts: { heading: "manrope", body: "inter" },
    defaultAccent: "#0369a1",
    baseScale: 0.97,
  },
  harbor: {
    id: "harbor",
    name: "Harbor",
    description: "A tinted left sidebar, dot headings and calm blue tones.",
    tags: ["Two column", "Tinted sidebar", "Calm"],
    categories: ["two-column", "professional", "modern"],
    roles: ["healthcare", "operations", "customer success"],
    atsFriendly: false,
    layout: twoCol("left", { sidebarFraction: 0.31 }),
    features: STACKED,
    look: { header: "left", name: "bold", heading: "dot", bullet: "dot", sidebar: "tint", subtitle: "accent", deco: "bottom-band" },
    fonts: { heading: "manrope", body: "inter" },
    defaultAccent: "#0369a1",
    baseScale: 0.98,
  },
  corner: {
    id: "corner",
    name: "Cornerstone",
    description: "A geometric corner accent and strong bar headings for confident profiles.",
    tags: ["Single column", "Corner accent", "Bold"],
    categories: ["modern", "creative"],
    roles: ["sales lead", "entrepreneur", "business development"],
    atsFriendly: false,
    layout: { kind: "single" },
    features: f({ entry: "inline" }),
    look: { header: "left", name: "bold", heading: "bar", bullet: "square", deco: "corner", contacts: "dot", subtitle: "accent" },
    fonts: { heading: "space-grotesk", body: "inter" },
    defaultAccent: "#0d9488",
    baseScale: 0.98,
  },
};

export const TEMPLATE_LIST: TemplateDefinition[] = Object.values(TEMPLATES);

export function templateMatches(t: TemplateDefinition, query: string, category: TemplateCategory | "all"): boolean {
  if (category !== "all" && !t.categories.includes(category)) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${t.name} ${t.description} ${t.tags.join(" ")} ${t.roles.join(" ")} ${t.categories.join(" ")}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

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
  const template = TEMPLATES[settings.templateId] ?? TEMPLATES.modern;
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
