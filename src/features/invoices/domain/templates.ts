import type { FontId } from "@/config/fonts";

/*
 * Invoice templates are data, not components. Each one combines a header
 * layout, table style, totals style, party layout and typography; the
 * single <InvoicePaper> renderer turns the spec into the page. Adding a
 * template is one entry here, and every template supports every document
 * type, logo size, accent colour and stamp automatically.
 */

export type HeaderStyle = "band" | "classic" | "minimal" | "bold" | "letterhead" | "stripes" | "sidebar" | "centered" | "corner" | "split" | "aurora" | "midnight" | "frame" | "swiss";
export type TableStyle = "tinted" | "ruled" | "hairline" | "dark" | "zebra" | "boxed" | "accent";
export type TotalsStyle = "pill" | "rule" | "boxed" | "dark" | "bar";
export type PartyStyle = "panel" | "plain" | "cards" | "lines";

export interface InvoiceTemplateSpec {
  id: string;
  label: string;
  description: string;
  category: "Professional" | "Modern" | "Minimal" | "Elegant" | "Bold";
  header: HeaderStyle;
  table: TableStyle;
  totals: TotalsStyle;
  parties: PartyStyle;
  /** Body and heading faces (document fonts, loaded on demand). */
  font: FontId;
  heading: FontId;
  /** Suggested brand colour applied when the template is chosen. */
  accent: string;
  /** Page border for framed templates. */
  frame?: "double" | "single";
}

export const INVOICE_TEMPLATES: InvoiceTemplateSpec[] = [
  { id: "modern", label: "Modern", description: "Accent band and soft summary panel", category: "Modern", header: "band", table: "tinted", totals: "pill", parties: "panel", font: "inter", heading: "inter", accent: "#6d5dfc" },
  { id: "classic", label: "Classic", description: "Serif, double rule, timeless", category: "Professional", header: "classic", table: "ruled", totals: "rule", parties: "plain", font: "source-serif", heading: "source-serif", accent: "#1e3a5f" },
  { id: "minimal", label: "Minimal", description: "Quiet, airy and monochrome", category: "Minimal", header: "minimal", table: "hairline", totals: "rule", parties: "plain", font: "inter", heading: "inter", accent: "#0f172a" },
  { id: "bold", label: "Bold", description: "Full-colour statement header", category: "Bold", header: "bold", table: "dark", totals: "dark", parties: "plain", font: "inter", heading: "inter", accent: "#ea580c" },
  { id: "executive", label: "Executive", description: "Letterhead with Playfair headings", category: "Elegant", header: "letterhead", table: "ruled", totals: "boxed", parties: "lines", font: "inter", heading: "playfair", accent: "#1d3557" },
  { id: "corporate", label: "Corporate", description: "Brand stripes and boxed totals", category: "Professional", header: "stripes", table: "accent", totals: "boxed", parties: "cards", font: "plex-sans", heading: "plex-sans", accent: "#2563eb" },
  { id: "sidebar", label: "Sidebar", description: "Coloured side panel with your details", category: "Modern", header: "sidebar", table: "hairline", totals: "pill", parties: "plain", font: "manrope", heading: "manrope", accent: "#0f766e" },
  { id: "studio", label: "Studio", description: "Centred logo, gallery-like calm", category: "Minimal", header: "centered", table: "hairline", totals: "rule", parties: "lines", font: "manrope", heading: "dm-serif", accent: "#9a3412" },
  { id: "geometric", label: "Geometric", description: "Layered corner shapes, striped rows", category: "Modern", header: "corner", table: "zebra", totals: "pill", parties: "panel", font: "space-grotesk", heading: "space-grotesk", accent: "#7c3aed" },
  { id: "split", label: "Split", description: "Half-and-half header with amount due", category: "Bold", header: "split", table: "tinted", totals: "bar", parties: "plain", font: "inter", heading: "inter", accent: "#db2777" },
  { id: "aurora", label: "Aurora", description: "Soft gradient wash, rounded cards", category: "Modern", header: "aurora", table: "tinted", totals: "pill", parties: "cards", font: "manrope", heading: "manrope", accent: "#4f46e5" },
  { id: "midnight", label: "Midnight", description: "Dark header with glowing accent", category: "Bold", header: "midnight", table: "dark", totals: "dark", parties: "plain", font: "inter", heading: "space-grotesk", accent: "#22d3ee" },
  { id: "luxe", label: "Luxe", description: "Gold frame and display serif", category: "Elegant", header: "frame", table: "ruled", totals: "rule", parties: "lines", font: "lora", heading: "dm-serif", accent: "#b08d57", frame: "double" },
  { id: "developer", label: "Developer", description: "Monospace, precise and technical", category: "Minimal", header: "minimal", table: "hairline", totals: "boxed", parties: "plain", font: "jetbrains", heading: "jetbrains", accent: "#16a34a" },
  { id: "swiss", label: "Swiss", description: "Huge type, grid and accent rule", category: "Bold", header: "swiss", table: "hairline", totals: "bar", parties: "lines", font: "space-grotesk", heading: "space-grotesk", accent: "#dc2626" },
  { id: "ledger", label: "Ledger", description: "Accountant-style gridded table", category: "Professional", header: "classic", table: "boxed", totals: "boxed", parties: "cards", font: "plex-sans", heading: "source-serif", accent: "#334155" },
  { id: "retail", label: "Retail", description: "Shop-friendly band and striped rows", category: "Professional", header: "band", table: "zebra", totals: "bar", parties: "panel", font: "inter", heading: "inter", accent: "#059669" },
  { id: "fresh", label: "Fresh", description: "Friendly rounded layout, cards", category: "Modern", header: "aurora", table: "zebra", totals: "pill", parties: "cards", font: "manrope", heading: "manrope", accent: "#0ea5e9" },
  { id: "heritage", label: "Heritage", description: "Framed serif page with ruled lines", category: "Elegant", header: "frame", table: "ruled", totals: "rule", parties: "lines", font: "source-serif", heading: "playfair", accent: "#7f1d1d", frame: "single" },
  { id: "contractor", label: "Contractor", description: "Stripes, strong table and dark total", category: "Bold", header: "stripes", table: "dark", totals: "dark", parties: "cards", font: "plex-sans", heading: "space-grotesk", accent: "#f59e0b" },
];

export const TEMPLATE_IDS = INVOICE_TEMPLATES.map((t) => t.id);
export const TEMPLATE_BY_ID = new Map(INVOICE_TEMPLATES.map((t) => [t.id, t]));
export const TEMPLATE_CATEGORIES = ["Professional", "Modern", "Minimal", "Elegant", "Bold"] as const;

export function templateSpec(id: string): InvoiceTemplateSpec {
  return TEMPLATE_BY_ID.get(id) ?? INVOICE_TEMPLATES[0]!;
}
