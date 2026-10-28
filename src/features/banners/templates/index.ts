import type { BannerPreset } from "@/config/banner-presets";
import { createEllipse, createLine, createRect, createText } from "../canvas/elements";
import type { BannerBackground, BannerElement } from "../schemas/banner";
import { CATALOG_TEMPLATES } from "./catalog";

/*
 * Banner templates. Each one lays out elements proportionally to the
 * canvas so it works for every preset, and anchors text away from areas
 * covered by platform UI (e.g. LinkedIn's profile photo).
 */

export interface BannerContent {
  name: string;
  title: string;
  skills: string[];
  url: string;
  contacts: string[];
}

export const BANNER_CATEGORIES = [
  { id: "personal", label: "Personal branding" },
  { id: "business", label: "Business" },
  { id: "creator", label: "Creators" },
  { id: "marketing", label: "Marketing" },
  { id: "event", label: "Events" },
  { id: "minimal", label: "Minimal & abstract" },
] as const;

export type BannerCategory = (typeof BANNER_CATEGORIES)[number]["id"];

export interface BannerTemplate {
  id: string;
  name: string;
  description: string;
  category: BannerCategory | "blank";
  /** Size the template was designed for; it still adapts to any size. */
  presetId?: string;
  /** Example content for templates that aren't about a person. */
  sample?: BannerContent;
  build: (size: { width: number; height: number }, content: BannerContent, preset?: BannerPreset) => { background: BannerBackground; elements: BannerElement[] };
}

export const DEFAULT_CONTENT: BannerContent = {
  name: "Alex Morgan",
  title: "Product Designer · Design Systems",
  skills: ["UX Research", "Prototyping", "Figma"],
  url: "alexmorgan.design",
  contacts: [],
};

/** Horizontal text region honouring the preset's anchor. */
function textRegion(w: number, preset?: BannerPreset) {
  const anchor = preset?.textAnchor ?? "left";
  const pad = w * 0.06;
  if (anchor === "right") return { x: w * 0.42, width: w * 0.52, align: "left" as const };
  if (anchor === "center") return { x: w * 0.12, width: w * 0.76, align: "center" as const };
  return { x: pad, width: w * 0.62, align: "left" as const };
}

/** Vertical band to use (YouTube banners only show a central strip on all devices). */
function verticalBand(h: number, preset?: BannerPreset) {
  const safe = preset?.zones.find((z) => z.kind === "safe" && z.label.includes("all devices"));
  return safe ? { top: safe.y, height: safe.height } : { top: 0, height: h };
}

function scaleFont(w: number, h: number, factor: number) {
  return Math.max(12, Math.round(Math.min(h * factor, w * factor * 0.45)));
}

function chips(skills: string[], x: number, y: number, fontSize: number, colors: { bg: string; fg: string }, maxRight: number, center = false): BannerElement[] {
  const out: BannerElement[] = [];
  const padX = fontSize * 0.7;
  const h = fontSize * 1.9;
  const widths = skills.map((s) => Math.round(s.length * fontSize * 0.58 + padX * 2));
  const total = widths.reduce((a, b) => a + b, 0) + (widths.length - 1) * fontSize * 0.5;
  let cx = center ? x - total / 2 : x;
  skills.forEach((s, i) => {
    const w = widths[i]!;
    if (cx + w > maxRight) return;
    out.push(createRect({ width: 1, height: 1 }, { name: `Chip ${s}`, x: Math.round(cx), y: Math.round(y), width: w, height: Math.round(h), fill: colors.bg, radius: Math.round(h / 2) }));
    out.push(createText({ width: 1, height: 1 }, { name: s, text: s, x: Math.round(cx), y: Math.round(y + (h - fontSize * 1.2) / 2), width: w, fontSize, fontWeight: 600, color: colors.fg, align: "center", lineHeight: 1.2 }));
    cx += w + fontSize * 0.5;
  });
  return out;
}

const BASE_TEMPLATES: BannerTemplate[] = [
  {
    id: "professional",
    category: "personal",
    presetId: "linkedin-profile",
    name: "Professional",
    description: "Deep navy gradient with clear hierarchy and skill chips.",
    build: ({ width: w, height: h }, c, preset) => {
      const r = textRegion(w, preset);
      const band = verticalBand(h, preset);
      const nameSize = scaleFont(w, band.height, 0.2);
      const titleSize = Math.round(nameSize * 0.45);
      const chipSize = Math.round(nameSize * 0.28);
      const top = band.top + band.height * 0.24;
      const els: BannerElement[] = [
        createEllipse({ width: w, height: h }, { name: "Glow", x: Math.round(w * 0.72), y: Math.round(-h * 0.4), width: Math.round(h * 1.4), height: Math.round(h * 1.4), fill: "#14b8a6", opacity: 0.18 }),
        createText({ width: w, height: h }, { name: "Name", text: c.name, x: Math.round(r.x), y: Math.round(top), width: Math.round(r.width), fontSize: nameSize, fontWeight: 800, color: "#ffffff", align: r.align, fontId: "manrope", letterSpacing: -1 }),
        createText({ width: w, height: h }, { name: "Title", text: c.title, x: Math.round(r.x), y: Math.round(top + nameSize * 1.42), width: Math.round(r.width), fontSize: titleSize, fontWeight: 500, color: "#99f6e4", align: r.align, fontId: "inter" }),
      ];
      const chipY = top + nameSize * 1.42 + titleSize * 2;
      els.push(...chips(c.skills.slice(0, 4), r.align === "center" ? w / 2 : r.x, chipY, chipSize, { bg: "#ffffff1f", fg: "#ffffff" }, r.x + r.width, r.align === "center"));
      if (c.url) els.push(createText({ width: w, height: h }, { name: "URL", text: c.url, x: Math.round(r.x), y: Math.round(band.top + band.height * 0.84), width: Math.round(r.width), fontSize: Math.round(chipSize * 1.05), fontWeight: 500, color: "#cbd5e1", align: r.align, fontId: "inter" }));
      return { background: { type: "linear", angle: 120, from: "#0b1d33", to: "#123c52" }, elements: els };
    },
  },
  {
    id: "minimal",
    category: "minimal",
    presetId: "linkedin-profile",
    name: "Minimal Light",
    description: "Warm paper background, serif name and a single accent bar.",
    build: ({ width: w, height: h }, c, preset) => {
      const r = textRegion(w, preset);
      const band = verticalBand(h, preset);
      const nameSize = scaleFont(w, band.height, 0.22);
      const titleSize = Math.round(nameSize * 0.38);
      const top = band.top + band.height * 0.26;
      const barX = r.align === "center" ? w / 2 - nameSize : r.x;
      return {
        background: { type: "solid", color: "#f7f4ee" },
        elements: [
          createRect({ width: w, height: h }, { name: "Accent bar", x: Math.round(barX), y: Math.round(top - nameSize * 0.45), width: Math.round(nameSize * 2), height: Math.max(3, Math.round(nameSize * 0.08)), fill: "#0f6e78" }),
          createText({ width: w, height: h }, { name: "Name", text: c.name, x: Math.round(r.x), y: Math.round(top), width: Math.round(r.width), fontSize: nameSize, fontWeight: 400, color: "#1c1917", align: r.align, fontId: "dm-serif" }),
          createText({ width: w, height: h }, { name: "Title", text: c.title, x: Math.round(r.x), y: Math.round(top + nameSize * 1.25), width: Math.round(r.width), fontSize: titleSize, fontWeight: 500, color: "#57534e", align: r.align, fontId: "inter", letterSpacing: 0.5 }),
          createText({ width: w, height: h }, { name: "Details", text: [c.skills.slice(0, 4).join("  ·  "), c.url].filter(Boolean).join("\n"), x: Math.round(r.x), y: Math.round(top + nameSize * 1.25 + titleSize * 2), width: Math.round(r.width), fontSize: Math.round(titleSize * 0.72), fontWeight: 500, color: "#78716c", align: r.align, fontId: "inter", lineHeight: 1.5 }),
        ],
      };
    },
  },
  {
    id: "gradient",
    category: "creator",
    presetId: "youtube-banner",
    name: "Bold Gradient",
    description: "Vibrant gradient with oversized, centred type.",
    build: ({ width: w, height: h }, c, preset) => {
      const band = verticalBand(h, preset);
      const r = textRegion(w, preset);
      const nameSize = scaleFont(w, band.height, 0.26);
      const top = band.top + band.height * 0.22;
      return {
        background: { type: "linear", angle: 135, from: "#7c3aed", to: "#f97316" },
        elements: [
          createEllipse({ width: w, height: h }, { name: "Orb", x: Math.round(w * 0.05), y: Math.round(h * 0.55), width: Math.round(h * 0.9), height: Math.round(h * 0.9), fill: "#ffffff", opacity: 0.12 }),
          createText({ width: w, height: h }, { name: "Name", text: c.name, x: Math.round(r.x), y: Math.round(top), width: Math.round(r.width), fontSize: nameSize, fontWeight: 400, color: "#ffffff", align: r.align, fontId: "bebas", letterSpacing: 2, uppercase: true, lineHeight: 1 }),
          createText({ width: w, height: h }, { name: "Title", text: c.title, x: Math.round(r.x), y: Math.round(top + nameSize * 1.1), width: Math.round(r.width), fontSize: Math.round(nameSize * 0.32), fontWeight: 600, color: "#fff7ed", align: r.align, fontId: "space-grotesk" }),
          ...(c.url ? [createText({ width: w, height: h }, { name: "URL", text: c.url, x: Math.round(r.x), y: Math.round(top + nameSize * 1.1 + nameSize * 0.6), width: Math.round(r.width), fontSize: Math.round(nameSize * 0.2), fontWeight: 500, color: "#ffedd5", align: r.align, fontId: "space-grotesk" })] : []),
        ],
      };
    },
  },
  {
    id: "developer",
    category: "personal",
    presetId: "x-header",
    name: "Developer",
    description: "Dark terminal aesthetic with monospace type and tags.",
    build: ({ width: w, height: h }, c, preset) => {
      const r = textRegion(w, preset);
      const band = verticalBand(h, preset);
      const nameSize = scaleFont(w, band.height, 0.17);
      const top = band.top + band.height * 0.24;
      const tagText = c.skills.slice(0, 6).map((s) => `#${s.replace(/\s+/g, "")}`).join("  ");
      return {
        background: { type: "solid", color: "#0d1117" },
        elements: [
          createRect({ width: w, height: h }, { name: "Grid accent", x: Math.round(w * 0.8), y: Math.round(h * 0.1), width: Math.round(w * 0.15), height: Math.round(w * 0.15), fill: "#22c55e", opacity: 0.08, radius: Math.round(w * 0.02) }),
          createText({ width: w, height: h }, { name: "Prompt", text: `> ${c.name}`, x: Math.round(r.x), y: Math.round(top), width: Math.round(r.width), fontSize: nameSize, fontWeight: 700, color: "#e6edf3", align: r.align, fontId: "jetbrains", letterSpacing: -1 }),
          createText({ width: w, height: h }, { name: "Title", text: `// ${c.title}`, x: Math.round(r.x), y: Math.round(top + nameSize * 1.35), width: Math.round(r.width), fontSize: Math.round(nameSize * 0.42), fontWeight: 500, color: "#3fb950", align: r.align, fontId: "jetbrains" }),
          createText({ width: w, height: h }, { name: "Tags", text: tagText, x: Math.round(r.x), y: Math.round(top + nameSize * 2.3), width: Math.round(r.width), fontSize: Math.round(nameSize * 0.3), fontWeight: 500, color: "#79c0ff", align: r.align, fontId: "jetbrains", lineHeight: 1.5 }),
          ...(c.url ? [createText({ width: w, height: h }, { name: "URL", text: c.url, x: Math.round(r.x), y: Math.round(band.top + band.height * 0.82), width: Math.round(r.width), fontSize: Math.round(nameSize * 0.28), fontWeight: 400, color: "#8b949e", align: r.align, fontId: "jetbrains" })] : []),
        ],
      };
    },
  },
  {
    id: "promo",
    category: "event",
    presetId: "og-image",
    name: "Event / Promo",
    description: "Headline, supporting line and a call-to-action button.",
    build: ({ width: w, height: h }, c, preset) => {
      const r = textRegion(w, preset);
      const band = verticalBand(h, preset);
      const head = scaleFont(w, band.height, 0.18);
      const top = band.top + band.height * 0.2;
      const btnH = Math.round(head * 0.9);
      const btnW = Math.round(Math.max(head * 4, (c.url || "Learn more").length * head * 0.28 + head));
      const btnX = r.align === "center" ? (w - btnW) / 2 : r.x;
      const btnY = top + head * 2.6;
      return {
        background: { type: "radial", from: "#fff7ed", to: "#fde68a" },
        elements: [
          createText({ width: w, height: h }, { name: "Headline", text: c.name, x: Math.round(r.x), y: Math.round(top), width: Math.round(r.width), fontSize: head, fontWeight: 800, color: "#1f2937", align: r.align, fontId: "space-grotesk", letterSpacing: -1 }),
          createText({ width: w, height: h }, { name: "Subline", text: c.title, x: Math.round(r.x), y: Math.round(top + head * 1.3), width: Math.round(r.width), fontSize: Math.round(head * 0.42), fontWeight: 500, color: "#4b5563", align: r.align, fontId: "inter" }),
          createRect({ width: w, height: h }, { name: "Button", x: Math.round(btnX), y: Math.round(btnY), width: btnW, height: btnH, fill: "#1f2937", radius: Math.round(btnH / 2), shadow: { color: "#0000003d", blur: Math.round(head * 0.4), offsetX: 0, offsetY: Math.round(head * 0.12) } }),
          createText({ width: w, height: h }, { name: "Button label", text: c.url || "Learn more", x: Math.round(btnX), y: Math.round(btnY + (btnH - head * 0.38 * 1.2) / 2), width: btnW, fontSize: Math.round(head * 0.38), fontWeight: 600, color: "#ffffff", align: "center", fontId: "inter", lineHeight: 1.2 }),
          createLine({ width: w, height: h }, { name: "Underline", x: Math.round(r.align === "center" ? w / 2 - head : r.x), y: Math.round(top - head * 0.35), width: Math.round(head * 2), strokeWidth: Math.max(3, Math.round(head * 0.08)), stroke: "#f59e0b" }),
        ],
      };
    },
  },
];

export const BANNER_TEMPLATES: BannerTemplate[] = [...BASE_TEMPLATES, ...CATALOG_TEMPLATES];

/** Content shown in previews and new designs when no resume is used. */
export function contentFor(template: BannerTemplate): BannerContent {
  return template.sample ?? DEFAULT_CONTENT;
}

export const BLANK_TEMPLATE: BannerTemplate = {
  id: "blank",
  name: "Blank",
  description: "Start from an empty canvas.",
  category: "blank",
  build: () => ({ background: { type: "solid", color: "#ffffff" }, elements: [] }),
};

export function templateById(id: string): BannerTemplate {
  return BANNER_TEMPLATES.find((t) => t.id === id) ?? BLANK_TEMPLATE;
}
