import type { BannerPreset } from "@/config/banner-presets";
import { createEllipse, createLine, createRect, createText } from "../canvas/elements";
import type { BannerElement, TextElement } from "../schemas/banner";
import type { BannerTemplate } from "./index";

/*
 * Additional banner templates (2026.10). Every template is built from real,
 * editable elements (text, shapes, lines) laid out proportionally to the
 * canvas, so it adapts to any preset or custom size and respects each
 * preset's text anchor and safe area.
 */

type Size = { width: number; height: number };

/** Layout frame for a canvas: usable band, text region and a font scale. */
function frame(size: Size, preset?: BannerPreset, anchorOverride?: "left" | "center" | "right") {
  const { width: w, height: h } = size;
  const safe = preset?.zones.find((z) => z.kind === "safe" && z.label.includes("all devices"));
  const top = safe ? safe.y : 0;
  const bandH = safe ? safe.height : h;
  const avoidTop = preset?.zones.filter((z) => z.kind === "avoid" && z.y === 0).reduce((m, z) => Math.max(m, z.height), 0) ?? 0;
  const avoidBottom = preset?.zones.filter((z) => z.kind === "avoid" && z.y + z.height >= h - 1 && z.width >= w * 0.9).reduce((m, z) => Math.max(m, z.height), 0) ?? 0;
  const bandTop = Math.max(top, avoidTop);
  const bandBottom = Math.min(top + bandH, h - avoidBottom);
  const band = { top: bandTop, height: bandBottom - bandTop };
  const anchor = anchorOverride ?? preset?.textAnchor ?? "left";
  const pad = Math.round(Math.min(w, h) * 0.07 + w * 0.02);
  const region =
    anchor === "right"
      ? { x: Math.round(w * 0.4), width: Math.round(w * 0.54), align: "left" as const }
      : anchor === "center"
        ? { x: Math.round(w * 0.1), width: Math.round(w * 0.8), align: "center" as const }
        : { x: pad, width: Math.round(Math.min(w * 0.64, w - pad * 2)), align: "left" as const };
  const portrait = h > w * 1.05;
  /** Font size relative to the band height, capped by width so text fits narrow canvases. */
  const fs = (k: number) => Math.max(12, Math.round(Math.min(band.height * k * (portrait ? 0.55 : 1), w * k * 0.42)));
  return { w, h, band, region, anchor, pad, portrait, fs, cx: (width: number) => Math.round(region.align === "center" ? (w - width) / 2 : region.x) };
}

const T = (s: Size, p: Partial<TextElement>) => createText(s, { fontId: "inter", ...p, x: Math.round(p.x ?? 0), y: Math.round(p.y ?? 0), width: Math.round(p.width ?? s.width) });
const R = (s: Size, p: Parameters<typeof createRect>[1]) => createRect(s, { ...p, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), width: Math.max(1, Math.round(p?.width ?? 1)), height: Math.max(1, Math.round(p?.height ?? 1)) });
const E = (s: Size, p: Parameters<typeof createEllipse>[1]) => createEllipse(s, { ...p, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), width: Math.max(1, Math.round(p?.width ?? 1)), height: Math.max(1, Math.round(p?.height ?? 1)) });
const L = (s: Size, p: Parameters<typeof createLine>[1]) => createLine(s, { ...p, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), width: Math.max(1, Math.round(p?.width ?? 1)) });

/** A pill button: rounded rect plus centred label. */
function button(s: Size, x: number, y: number, label: string, size: number, colors: { bg: string; fg: string }, name = "Button"): BannerElement[] {
  const h = Math.round(size * 2.3);
  const width = Math.round(Math.max(size * 6, label.length * size * 0.6 + size * 2.4));
  return [
    R(s, { name, x, y, width, height: h, fill: colors.bg, radius: Math.round(h / 2) }),
    T(s, { name: `${name} label`, text: label, x, y: y + (h - size * 1.2) / 2, width, fontSize: size, fontWeight: 700, color: colors.fg, align: "center", lineHeight: 1.2 }),
  ];
}

function buttonWidth(label: string, size: number) {
  return Math.round(Math.max(size * 6, label.length * size * 0.6 + size * 2.4));
}

/** Row of tags, wrapping is avoided by dropping tags that don't fit. */
function tags(s: Size, items: string[], x: number, y: number, size: number, maxRight: number, colors: { bg: string; fg: string; border?: string }, center = false): BannerElement[] {
  const padX = size * 0.75;
  const h = Math.round(size * 2);
  const widths = items.map((t) => Math.round(t.length * size * 0.6 + padX * 2));
  const gap = size * 0.5;
  const fitted: number[] = [];
  let total = 0;
  for (const wdt of widths) {
    if (x + total + wdt > maxRight && !center) break;
    if (center && total + wdt > maxRight - x) break;
    fitted.push(wdt);
    total += wdt + gap;
  }
  total -= gap;
  let cx = center ? x + (maxRight - x - total) / 2 : x;
  return fitted.flatMap((wdt, i) => {
    const out = [
      R(s, { name: `Tag ${items[i]}`, x: cx, y, width: wdt, height: h, fill: colors.bg, radius: Math.round(h / 2), border: colors.border ? { color: colors.border, width: Math.max(1, Math.round(size * 0.08)) } : null }),
      T(s, { name: items[i]!, text: items[i]!, x: cx, y: y + (h - size * 1.2) / 2, width: wdt, fontSize: size, fontWeight: 600, color: colors.fg, align: "center", lineHeight: 1.2 }),
    ];
    cx += wdt + gap;
    return out;
  });
}

const firstOr = (list: string[], i: number, fallback: string) => list[i]?.trim() || fallback;

/* --------------------------------- Templates --------------------------------- */

export const CATALOG_TEMPLATES: BannerTemplate[] = [
  {
    id: "spotlight",
    name: "Personal Spotlight",
    description: "Light, editorial LinkedIn banner with a bold accent column.",
    category: "personal",
    presetId: "linkedin-profile",
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.2);
      const top = f.band.top + f.band.height * 0.26;
      return {
        background: { type: "solid", color: "#f8fafc" },
        elements: [
          R(s, { name: "Accent column", x: s.width * 0.92, y: 0, width: s.width * 0.08, height: s.height, fill: "#4f46e5" }),
          E(s, { name: "Ring", x: s.width * 0.8, y: -s.height * 0.35, width: s.height * 0.9, height: s.height * 0.9, fill: "#e0e7ff" }),
          R(s, { name: "Rule", x: f.cx(name * 1.5), y: top - name * 0.5, width: name * 1.5, height: Math.max(3, name * 0.07), fill: "#4f46e5" }),
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: name, fontWeight: 800, color: "#0f172a", align: f.region.align, fontId: "manrope", letterSpacing: -1 }),
          T(s, { name: "Title", text: c.title, x: f.region.x, y: top + name * 1.35, width: f.region.width, fontSize: Math.round(name * 0.42), fontWeight: 500, color: "#475569", align: f.region.align }),
          ...tags(s, c.skills.slice(0, 4), f.region.align === "center" ? f.region.x : f.region.x, top + name * 2.3, Math.round(name * 0.27), f.region.x + f.region.width, { bg: "#eef2ff", fg: "#3730a3" }, f.region.align === "center"),
        ],
      };
    },
  },
  {
    id: "company-cover",
    name: "Company Cover",
    description: "Brand gradient with wordmark and tagline for company pages.",
    category: "business",
    presetId: "linkedin-company",
    sample: { name: "Northwind Analytics", title: "Data infrastructure for growing teams", skills: [], url: "northwind.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "center");
      const name = f.fs(0.24);
      const y = f.band.top + (f.band.height - name * 2.1) / 2;
      return {
        background: { type: "linear", angle: 100, from: "#0c4a6e", to: "#0e7490" },
        elements: [
          E(s, { name: "Glow left", x: -s.height * 0.6, y: -s.height * 0.4, width: s.height * 1.6, height: s.height * 1.6, fill: "#38bdf8", opacity: 0.18 }),
          E(s, { name: "Glow right", x: s.width - s.height, y: s.height * 0.3, width: s.height * 1.4, height: s.height * 1.4, fill: "#2dd4bf", opacity: 0.16 }),
          T(s, { name: "Company", text: c.name, x: f.region.x, y, width: f.region.width, fontSize: name, fontWeight: 800, color: "#ffffff", align: "center", fontId: "space-grotesk", letterSpacing: -0.5 }),
          T(s, { name: "Tagline", text: [c.title, c.url].filter(Boolean).join("  ·  "), x: f.region.x, y: y + name * 1.3, width: f.region.width, fontSize: Math.round(name * 0.42), fontWeight: 500, color: "#cffafe", align: "center" }),
        ],
      };
    },
  },
  {
    id: "channel-art",
    name: "Channel Art",
    description: "Big condensed channel name and upload schedule on a vivid gradient.",
    category: "creator",
    presetId: "youtube-banner",
    sample: { name: "Build With Maya", title: "New videos every Tuesday", skills: ["Tutorials", "Live builds", "Q&A"], url: "", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "center");
      const name = f.fs(0.34);
      const y = f.band.top + f.band.height * 0.14;
      return {
        background: { type: "linear", angle: 120, from: "#1e1b4b", to: "#be185d" },
        elements: [
          E(s, { name: "Orb", x: s.width * 0.08, y: s.height * 0.15, width: s.height * 0.7, height: s.height * 0.7, fill: "#f472b6", opacity: 0.25 }),
          E(s, { name: "Orb 2", x: s.width * 0.72, y: s.height * 0.45, width: s.height * 0.6, height: s.height * 0.6, fill: "#818cf8", opacity: 0.25 }),
          T(s, { name: "Channel", text: c.name, x: f.region.x, y, width: f.region.width, fontSize: name, fontWeight: 400, color: "#ffffff", align: "center", fontId: "bebas", uppercase: true, letterSpacing: 3, lineHeight: 1 }),
          T(s, { name: "Schedule", text: c.title, x: f.region.x, y: y + name * 1.05, width: f.region.width, fontSize: Math.round(name * 0.22), fontWeight: 600, color: "#fde68a", align: "center", fontId: "space-grotesk" }),
          ...tags(s, c.skills.slice(0, 3), f.region.x, y + name * 1.55, Math.round(name * 0.13), f.region.x + f.region.width, { bg: "#ffffff22", fg: "#ffffff" }, true),
        ],
      };
    },
  },
  {
    id: "thumbnail-punch",
    name: "Thumbnail Punch",
    description: "High-contrast yellow and black thumbnail with a NEW badge.",
    category: "creator",
    presetId: "youtube-thumbnail",
    sample: { name: "I tried 30 days of TypeScript", title: "Here's what changed", skills: ["NEW"], url: "", contacts: [] },
    build: (s, c) => {
      const w = s.width;
      const h = s.height;
      const head = Math.round(Math.min(h * 0.15, w * 0.085));
      const badge = firstOr(c.skills, 0, "NEW").toUpperCase();
      return {
        background: { type: "solid", color: "#facc15" },
        elements: [
          R(s, { name: "Black panel", x: w * 0.58, y: 0, width: w * 0.42, height: h, fill: "#111111" }),
          E(s, { name: "Circle", x: w * 0.64, y: h * 0.2, width: h * 0.6, height: h * 0.6, fill: "#facc15", opacity: 0.9 }),
          T(s, { name: "Headline", text: c.name, x: w * 0.05, y: h * 0.16, width: w * 0.55, fontSize: head, fontWeight: 900, color: "#111111", fontId: "inter", uppercase: true, lineHeight: 1.02, letterSpacing: -1 }),
          T(s, { name: "Subline", text: c.title, x: w * 0.05, y: h * 0.72, width: w * 0.5, fontSize: Math.round(head * 0.45), fontWeight: 700, color: "#111111" }),
          R(s, { name: "Badge", x: w * 0.05, y: h * 0.05, width: badge.length * head * 0.45 + head * 0.8, height: head * 0.75, fill: "#dc2626", radius: Math.round(head * 0.12) }),
          T(s, { name: "Badge label", text: badge, x: w * 0.05, y: h * 0.05 + head * 0.12, width: badge.length * head * 0.45 + head * 0.8, fontSize: Math.round(head * 0.45), fontWeight: 900, color: "#ffffff", align: "center", lineHeight: 1.1 }),
        ],
      };
    },
  },
  {
    id: "dot-matrix",
    name: "Dot Matrix",
    description: "Dark header with a grid of dots and a quiet monospace signature.",
    category: "personal",
    presetId: "x-header",
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.17);
      const top = f.band.top + f.band.height * 0.28;
      const dots: BannerElement[] = [];
      const step = Math.round(s.height * 0.09);
      const r = Math.max(3, Math.round(step * 0.14));
      const startX = f.region.align === "left" && f.anchor !== "right" ? s.width * 0.72 : s.width * 0.04;
      for (let row = 0; row < 7; row++)
        for (let col = 0; col < 6; col++)
          dots.push(E(s, { name: "Dot", x: startX + col * step, y: s.height * 0.18 + row * step, width: r * 2, height: r * 2, fill: "#38bdf8", opacity: 0.15 + ((row + col) % 5) * 0.12 }));
      return {
        background: { type: "solid", color: "#0b1120" },
        elements: [
          ...dots,
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: name, fontWeight: 700, color: "#f1f5f9", align: f.region.align, fontId: "space-grotesk", letterSpacing: -1 }),
          T(s, { name: "Title", text: c.title, x: f.region.x, y: top + name * 1.3, width: f.region.width, fontSize: Math.round(name * 0.42), fontWeight: 500, color: "#7dd3fc", align: f.region.align, fontId: "jetbrains" }),
          T(s, { name: "URL", text: c.url || c.skills.slice(0, 3).join(" · "), x: f.region.x, y: top + name * 2.1, width: f.region.width, fontSize: Math.round(name * 0.3), fontWeight: 400, color: "#94a3b8", align: f.region.align, fontId: "jetbrains" }),
        ],
      };
    },
  },
  {
    id: "split-cover",
    name: "Split Cover",
    description: "A colour block beside clean type, made for Facebook and website covers.",
    category: "business",
    presetId: "facebook-cover",
    sample: { name: "Harbour Street Bakery", title: "Sourdough, pastries & coffee since 2012", skills: ["Open daily 7–3", "Order online"], url: "harbourbakery.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "left");
      const blockW = s.width * 0.42;
      const x = blockW + s.width * 0.05;
      const width = s.width - x - s.width * 0.08;
      const name = Math.round(Math.min(f.band.height * 0.15, width * 0.09));
      const top = f.band.top + f.band.height * 0.28;
      return {
        background: { type: "solid", color: "#fffbf5" },
        elements: [
          R(s, { name: "Colour block", x: 0, y: 0, width: blockW, height: s.height, fill: "#c2410c" }),
          E(s, { name: "Sun", x: blockW * 0.25, y: s.height * 0.22, width: blockW * 0.5, height: blockW * 0.5, fill: "#fdba74", opacity: 0.9 }),
          R(s, { name: "Horizon", x: 0, y: s.height * 0.62, width: blockW, height: s.height * 0.38, fill: "#9a3412" }),
          T(s, { name: "Headline", text: c.name, x, y: top, width, fontSize: name, fontWeight: 400, color: "#431407", fontId: "dm-serif", lineHeight: 1.05 }),
          T(s, { name: "Subline", text: c.title, x, y: top + name * 1.35, width, fontSize: Math.round(name * 0.4), fontWeight: 500, color: "#7c2d12" }),
          T(s, { name: "Details", text: [c.skills.slice(0, 3).join("  ·  "), c.url].filter(Boolean).join("\n"), x, y: top + name * 2.3, width, fontSize: Math.round(name * 0.3), fontWeight: 600, color: "#9a3412", lineHeight: 1.6 }),
        ],
      };
    },
  },
  {
    id: "quote-card",
    name: "Quote Card",
    description: "A big quotation for Instagram, with author and handle.",
    category: "creator",
    presetId: "instagram-post",
    sample: { name: "Simplicity is a feature, not a lack of one.", title: "— Ana López, Product Lead", skills: [], url: "@atlasworkspace", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "center");
      const u = Math.min(s.width, f.band.height);
      const quote = Math.round(u * 0.075);
      const x = s.width * 0.12;
      const width = s.width * 0.76;
      const top = f.band.top + f.band.height * 0.28;
      return {
        background: { type: "linear", angle: 160, from: "#ecfdf5", to: "#d1fae5" },
        elements: [
          T(s, { name: "Quote mark", text: "“", x, y: top - u * 0.22, width, fontSize: Math.round(u * 0.3), fontWeight: 400, color: "#10b981", fontId: "dm-serif", align: "center", lineHeight: 1 }),
          T(s, { name: "Quote", text: c.name, x, y: top, width, fontSize: quote, fontWeight: 400, color: "#064e3b", fontId: "dm-serif", align: "center", lineHeight: 1.2 }),
          L(s, { name: "Divider", x: s.width / 2 - u * 0.06, y: top + u * 0.42, width: u * 0.12, stroke: "#10b981", strokeWidth: Math.max(2, Math.round(u * 0.006)) }),
          T(s, { name: "Author", text: c.title, x, y: top + u * 0.47, width, fontSize: Math.round(u * 0.032), fontWeight: 600, color: "#065f46", align: "center" }),
          T(s, { name: "Handle", text: c.url, x, y: s.height - (s.height - f.band.top - f.band.height) - u * 0.1, width, fontSize: Math.round(u * 0.026), fontWeight: 500, color: "#047857", align: "center" }),
        ],
      };
    },
  },
  {
    id: "story-announce",
    name: "Story Announcement",
    description: "Vertical announcement with stacked type and a tap-ready button.",
    category: "marketing",
    presetId: "instagram-story",
    sample: { name: "Summer collection is live", title: "Lightweight layers, recycled fabrics and new colours.", skills: [], url: "Shop now", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "center");
      const u = Math.min(s.width, s.height * 0.6);
      const head = Math.round(u * 0.12);
      const x = s.width * 0.1;
      const width = s.width * 0.8;
      const top = f.band.top + f.band.height * 0.18;
      const btnSize = Math.round(u * 0.04);
      const label = c.url || "Learn more";
      const bw = buttonWidth(label, btnSize);
      return {
        background: { type: "linear", angle: 180, from: "#fef3c7", to: "#fb923c" },
        elements: [
          E(s, { name: "Sun", x: s.width * 0.55, y: f.band.top + f.band.height * 0.02, width: s.width * 0.55, height: s.width * 0.55, fill: "#fde047", opacity: 0.7 }),
          T(s, { name: "Headline", text: c.name, x, y: top, width, fontSize: head, fontWeight: 800, color: "#431407", fontId: "space-grotesk", lineHeight: 1.02, letterSpacing: -2 }),
          T(s, { name: "Body", text: c.title, x, y: top + head * 3.6, width: width * 0.9, fontSize: Math.round(u * 0.042), fontWeight: 500, color: "#7c2d12", lineHeight: 1.35 }),
          ...button(s, (s.width - bw) / 2, f.band.top + f.band.height - btnSize * 4.5, label, btnSize, { bg: "#431407", fg: "#ffffff" }),
        ],
      };
    },
  },
  {
    id: "portfolio-hero",
    name: "Portfolio Hero",
    description: "Website hero with availability pill and a call-to-action.",
    category: "personal",
    presetId: "website-hero",
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.16);
      const top = f.band.top + f.band.height * 0.24;
      const pill = Math.round(name * 0.24);
      const label = c.url || "View my work";
      return {
        background: { type: "radial", from: "#ffffff", to: "#eef2ff" },
        elements: [
          E(s, { name: "Blob", x: s.width * 0.66, y: s.height * 0.1, width: s.height * 0.8, height: s.height * 0.8, fill: "#c7d2fe", opacity: 0.7 }),
          E(s, { name: "Blob 2", x: s.width * 0.78, y: s.height * 0.35, width: s.height * 0.55, height: s.height * 0.55, fill: "#a5b4fc", opacity: 0.6 }),
          ...tags(s, ["● Available for new projects"], f.region.x, top - pill * 3.2, pill, f.region.x + f.region.width, { bg: "#dcfce7", fg: "#166534" }, f.region.align === "center"),
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: name, fontWeight: 400, color: "#1e1b4b", align: f.region.align, fontId: "instrument", lineHeight: 1.05 }),
          T(s, { name: "Title", text: c.title, x: f.region.x, y: top + name * 1.25, width: f.region.width, fontSize: Math.round(name * 0.32), fontWeight: 500, color: "#4338ca", align: f.region.align }),
          ...button(s, f.region.align === "center" ? (s.width - buttonWidth(label, pill * 1.1)) / 2 : f.region.x, top + name * 2.05, label, Math.round(pill * 1.1), { bg: "#4338ca", fg: "#ffffff" }),
        ],
      };
    },
  },
  {
    id: "code-window",
    name: "Code Window",
    description: "Developer banner with an editor window that shows off your stack.",
    category: "personal",
    presetId: "linkedin-profile",
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.15);
      const top = f.band.top + f.band.height * 0.24;
      const winW = Math.min(s.width * 0.32, s.height * 1.1);
      const winH = Math.min(s.height * 0.62, winW * 0.62);
      const textRight = f.anchor === "right";
      const winX = textRight ? s.width * 0.05 + (s.width * 0.3 - winW) / 2 + s.width * 0.02 : s.width - winW - s.width * 0.05;
      const winY = textRight ? s.height * 0.06 : (s.height - winH) / 2;
      const regionWidth = textRight ? f.region.width : Math.min(f.region.width, winX - f.region.x - s.width * 0.03);
      const code = Math.max(10, Math.round(winH * 0.075));
      const stack = c.skills.slice(0, 3).map((k) => `"${k}"`).join(", ") || '"TypeScript", "Go"';
      return {
        background: { type: "linear", angle: 135, from: "#0f172a", to: "#1e293b" },
        elements: [
          R(s, { name: "Window", x: winX, y: winY, width: winW, height: winH, fill: "#0b1220", radius: Math.round(winH * 0.05), border: { color: "#334155", width: 2 }, shadow: { color: "#00000080", blur: 30, offsetX: 0, offsetY: 12 } }),
          ...["#f87171", "#fbbf24", "#34d399"].map((fill, i) => E(s, { name: "Window dot", x: winX + winH * 0.06 + i * winH * 0.075, y: winY + winH * 0.06, width: winH * 0.045, height: winH * 0.045, fill })),
          T(s, { name: "Code", text: `const me = {\n  role: "${c.title.split("·")[0]!.trim()}",\n  stack: [${stack}],\n  openToWork: true,\n};`, x: winX + winH * 0.07, y: winY + winH * 0.2, width: winW - winH * 0.14, fontSize: code, fontWeight: 500, color: "#a5f3fc", fontId: "jetbrains", lineHeight: 1.5 }),
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: regionWidth, fontSize: name, fontWeight: 800, color: "#f8fafc", align: f.region.align, fontId: "manrope", letterSpacing: -1 }),
          T(s, { name: "Title", text: c.title, x: f.region.x, y: top + name * 1.3, width: regionWidth, fontSize: Math.round(name * 0.42), fontWeight: 500, color: "#94a3b8", align: f.region.align }),
          T(s, { name: "URL", text: c.url, x: f.region.x, y: top + name * 2.1, width: regionWidth, fontSize: Math.round(name * 0.32), fontWeight: 500, color: "#38bdf8", align: f.region.align, fontId: "jetbrains" }),
        ],
      };
    },
  },
  {
    id: "blueprint",
    name: "Blueprint",
    description: "Engineering grid lines and monospace type for software engineers.",
    category: "personal",
    presetId: "x-header",
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.16);
      const top = f.band.top + f.band.height * 0.3;
      const lines: BannerElement[] = [];
      const step = Math.round(s.height / 6);
      for (let x = step; x < s.width; x += step) lines.push(R(s, { name: "Grid line", x, y: 0, width: 1, height: s.height, fill: "#93c5fd", opacity: 0.18 }));
      for (let y = step; y < s.height; y += step) lines.push(R(s, { name: "Grid line", x: 0, y, width: s.width, height: 1, fill: "#93c5fd", opacity: 0.18 }));
      return {
        background: { type: "solid", color: "#1e3a8a" },
        elements: [
          ...lines,
          E(s, { name: "Compass", x: s.width * 0.8, y: s.height * 0.2, width: s.height * 0.5, height: s.height * 0.5, fill: "#1e3a8a", border: { color: "#bfdbfe", width: 2 } }),
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: name, fontWeight: 700, color: "#eff6ff", align: f.region.align, fontId: "jetbrains", letterSpacing: -1 }),
          T(s, { name: "Title", text: c.title, x: f.region.x, y: top + name * 1.3, width: f.region.width, fontSize: Math.round(name * 0.4), fontWeight: 500, color: "#bfdbfe", align: f.region.align, fontId: "plex-sans" }),
          T(s, { name: "Stack", text: c.skills.slice(0, 5).join("  /  "), x: f.region.x, y: top + name * 2.05, width: f.region.width, fontSize: Math.round(name * 0.3), fontWeight: 500, color: "#93c5fd", align: f.region.align, fontId: "jetbrains" }),
        ],
      };
    },
  },
  {
    id: "services",
    name: "Freelance Services",
    description: "List your services with check marks and a booking prompt.",
    category: "business",
    presetId: "linkedin-profile",
    sample: { name: "Priya Nair · Brand & Web Design", title: "Helping small businesses look as good as they are", skills: ["Brand identity", "Websites", "Social kits"], url: "Book a free call → priyanair.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.13);
      const top = f.band.top + f.band.height * 0.18;
      const item = Math.round(name * 0.42);
      const services = c.skills.slice(0, 3);
      return {
        background: { type: "solid", color: "#fdf4ff" },
        elements: [
          R(s, { name: "Accent", x: 0, y: s.height - s.height * 0.05, width: s.width, height: s.height * 0.05, fill: "#a21caf" }),
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: name, fontWeight: 800, color: "#4a044e", align: f.region.align, fontId: "manrope" }),
          T(s, { name: "Pitch", text: c.title, x: f.region.x, y: top + name * 1.3, width: f.region.width, fontSize: Math.round(name * 0.42), fontWeight: 500, color: "#86198f", align: f.region.align }),
          T(s, { name: "Services", text: services.map((x) => `✓  ${x}`).join("      "), x: f.region.x, y: top + name * 2.25, width: f.region.width, fontSize: item, fontWeight: 600, color: "#4a044e", align: f.region.align }),
          T(s, { name: "CTA", text: c.url, x: f.region.x, y: top + name * 3.05, width: f.region.width, fontSize: Math.round(item * 0.9), fontWeight: 700, color: "#a21caf", align: f.region.align }),
        ],
      };
    },
  },
  {
    id: "product-launch",
    name: "Product Launch",
    description: "“Introducing” headline, glowing orb and a Now Available pill.",
    category: "marketing",
    presetId: "og-image",
    sample: { name: "Introducing Orbit 2", title: "The calendar that schedules itself.", skills: ["Now available"], url: "orbit.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const head = f.fs(0.15);
      const top = f.band.top + f.band.height * 0.3;
      const pill = Math.round(head * 0.26);
      return {
        background: { type: "radial", from: "#312e81", to: "#020617" },
        elements: [
          E(s, { name: "Orb glow", x: s.width * 0.62, y: s.height * 0.08, width: s.height * 0.84, height: s.height * 0.84, fill: "#6366f1", opacity: 0.35 }),
          E(s, { name: "Orb", x: s.width * 0.67, y: s.height * 0.18, width: s.height * 0.64, height: s.height * 0.64, fill: "#a5b4fc", opacity: 0.9, shadow: { color: "#818cf8cc", blur: 80, offsetX: 0, offsetY: 0 } }),
          ...tags(s, [firstOr(c.skills, 0, "Now available")], f.region.x, top - pill * 3, pill, f.region.x + f.region.width, { bg: "#1e1b4b", fg: "#c7d2fe", border: "#6366f1" }),
          T(s, { name: "Headline", text: c.name, x: f.region.x, y: top, width: Math.min(f.region.width, s.width * 0.56), fontSize: head, fontWeight: 800, color: "#ffffff", fontId: "space-grotesk", letterSpacing: -1.5, lineHeight: 1.05 }),
          T(s, { name: "Subline", text: c.title, x: f.region.x, y: top + head * 2.35, width: Math.min(f.region.width, s.width * 0.56), fontSize: Math.round(head * 0.4), fontWeight: 500, color: "#c7d2fe" }),
          T(s, { name: "URL", text: c.url, x: f.region.x, y: s.height - head * 1.1, width: f.region.width, fontSize: Math.round(head * 0.28), fontWeight: 600, color: "#818cf8" }),
        ],
      };
    },
  },
  {
    id: "changelog",
    name: "SaaS Release",
    description: "Version announcement with a short changelog for SaaS updates.",
    category: "marketing",
    presetId: "og-image",
    sample: { name: "Version 3.0 is here", title: "What's new", skills: ["Offline mode", "Faster search", "Team spaces"], url: "Read the changelog", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const head = f.fs(0.13);
      const top = f.band.top + f.band.height * 0.2;
      const item = Math.round(head * 0.42);
      return {
        background: { type: "solid", color: "#ffffff" },
        elements: [
          R(s, { name: "Side panel", x: s.width * 0.62, y: 0, width: s.width * 0.38, height: s.height, fill: "#f0fdf4" }),
          R(s, { name: "Card", x: s.width * 0.67, y: s.height * 0.22, width: s.width * 0.28, height: s.height * 0.56, fill: "#ffffff", radius: Math.round(s.height * 0.03), shadow: { color: "#0000001f", blur: 40, offsetX: 0, offsetY: 16 } }),
          ...[0, 1, 2].map((i) => R(s, { name: "Card line", x: s.width * 0.7, y: s.height * (0.32 + i * 0.12), width: s.width * (0.2 - i * 0.04), height: s.height * 0.035, fill: i === 0 ? "#22c55e" : "#e2e8f0", radius: 6 })),
          T(s, { name: "Headline", text: c.name, x: f.region.x, y: top, width: Math.min(f.region.width, s.width * 0.55), fontSize: head, fontWeight: 800, color: "#052e16", fontId: "inter", letterSpacing: -1 }),
          T(s, { name: "Label", text: c.title, x: f.region.x, y: top + head * 1.5, width: s.width * 0.5, fontSize: Math.round(head * 0.3), fontWeight: 700, color: "#16a34a", uppercase: true, letterSpacing: 2 }),
          T(s, { name: "Changes", text: c.skills.slice(0, 4).map((x) => `+  ${x}`).join("\n"), x: f.region.x, y: top + head * 2.1, width: s.width * 0.5, fontSize: item, fontWeight: 500, color: "#14532d", lineHeight: 1.55 }),
          T(s, { name: "CTA", text: c.url, x: f.region.x, y: s.height - head * 1.2, width: s.width * 0.5, fontSize: Math.round(item * 0.9), fontWeight: 700, color: "#16a34a" }),
        ],
      };
    },
  },
  {
    id: "sale-burst",
    name: "Sale Burst",
    description: "Discount promo with a bold circular badge for business offers.",
    category: "marketing",
    presetId: "instagram-post",
    sample: { name: "Spring sale", title: "All plants and pots this week only", skills: ["-30%"], url: "greenroom.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "center");
      const u = Math.min(s.width, f.band.height);
      const disc = firstOr(c.skills, 0, "-30%");
      const badge = u * 0.42;
      const bx = (s.width - badge) / 2;
      const by = f.band.top + f.band.height * 0.36;
      return {
        background: { type: "solid", color: "#14532d" },
        elements: [
          E(s, { name: "Leaf", x: -u * 0.15, y: -u * 0.1, width: u * 0.5, height: u * 0.5, fill: "#166534" }),
          E(s, { name: "Leaf 2", x: s.width - u * 0.35, y: s.height - u * 0.35, width: u * 0.55, height: u * 0.55, fill: "#166534" }),
          T(s, { name: "Headline", text: c.name, x: s.width * 0.1, y: f.band.top + f.band.height * 0.12, width: s.width * 0.8, fontSize: Math.round(u * 0.1), fontWeight: 400, color: "#ecfccb", align: "center", fontId: "bebas", uppercase: true, letterSpacing: 4 }),
          E(s, { name: "Badge", x: bx, y: by, width: badge, height: badge, fill: "#facc15", shadow: { color: "#00000055", blur: 30, offsetX: 0, offsetY: 10 } }),
          T(s, { name: "Discount", text: disc, x: bx, y: by + badge * 0.24, width: badge, fontSize: Math.round(badge * 0.36), fontWeight: 900, color: "#14532d", align: "center", fontId: "space-grotesk", lineHeight: 1 }),
          T(s, { name: "Offer", text: c.title, x: s.width * 0.12, y: by + badge + u * 0.06, width: s.width * 0.76, fontSize: Math.round(u * 0.04), fontWeight: 600, color: "#ecfccb", align: "center" }),
          T(s, { name: "URL", text: c.url, x: s.width * 0.12, y: by + badge + u * 0.13, width: s.width * 0.76, fontSize: Math.round(u * 0.03), fontWeight: 500, color: "#bef264", align: "center" }),
        ],
      };
    },
  },
  {
    id: "lesson",
    name: "Lesson Card",
    description: "Numbered tips for educational posts and carousels.",
    category: "creator",
    presetId: "instagram-portrait",
    sample: { name: "3 habits for cleaner code", title: "Save this for your next review", skills: ["Name things for the reader", "Keep functions small", "Delete dead code"], url: "@cleancode.daily", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "left");
      const u = Math.min(s.width, f.band.height * 0.8);
      const x = s.width * 0.09;
      const width = s.width * 0.82;
      const head = Math.round(u * 0.085);
      const top = f.band.top + f.band.height * 0.1;
      const items = c.skills.slice(0, 4);
      const item = Math.round(u * 0.042);
      const els: BannerElement[] = [
        T(s, { name: "Headline", text: c.name, x, y: top, width, fontSize: head, fontWeight: 800, color: "#0f172a", fontId: "manrope", lineHeight: 1.1, letterSpacing: -1 }),
      ];
      items.forEach((t, i) => {
        const y = top + head * 3 + i * item * 3.4;
        els.push(E(s, { name: `Number ${i + 1} badge`, x, y, width: item * 2, height: item * 2, fill: "#0ea5e9" }));
        els.push(T(s, { name: `Number ${i + 1}`, text: String(i + 1), x, y: y + item * 0.4, width: item * 2, fontSize: item, fontWeight: 800, color: "#ffffff", align: "center", lineHeight: 1.2 }));
        els.push(T(s, { name: `Tip ${i + 1}`, text: t, x: x + item * 2.8, y: y + item * 0.35, width: width - item * 2.8, fontSize: item, fontWeight: 600, color: "#1e293b", lineHeight: 1.25 }));
      });
      els.push(T(s, { name: "Footer", text: [c.title, c.url].filter(Boolean).join("  ·  "), x, y: f.band.top + f.band.height - u * 0.1, width, fontSize: Math.round(u * 0.03), fontWeight: 500, color: "#0369a1" }));
      return { background: { type: "linear", angle: 180, from: "#f0f9ff", to: "#e0f2fe" }, elements: els };
    },
  },
  {
    id: "webinar",
    name: "Webinar",
    description: "Date block, speaker line and a register button for online events.",
    category: "event",
    presetId: "og-image",
    sample: { name: "Designing accessible forms", title: "Live webinar with Kenji Takahashi", skills: ["MAR", "14", "17:00 GMT · 45 min"], url: "Register free", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const head = f.fs(0.12);
      const top = f.band.top + f.band.height * 0.24;
      const block = Math.min(s.height * 0.5, s.width * 0.22);
      const bx = s.width - block - s.width * 0.07;
      const by = (s.height - block) / 2;
      const btn = Math.round(head * 0.34);
      const textW = Math.min(f.region.width, bx - f.region.x - s.width * 0.04);
      return {
        background: { type: "linear", angle: 115, from: "#042f2e", to: "#115e59" },
        elements: [
          R(s, { name: "Date block", x: bx, y: by, width: block, height: block, fill: "#f0fdfa", radius: Math.round(block * 0.08) }),
          R(s, { name: "Date header", x: bx, y: by, width: block, height: block * 0.28, fill: "#14b8a6", radius: Math.round(block * 0.08) }),
          T(s, { name: "Month", text: firstOr(c.skills, 0, "MAR"), x: bx, y: by + block * 0.05, width: block, fontSize: Math.round(block * 0.15), fontWeight: 800, color: "#ffffff", align: "center", lineHeight: 1.2 }),
          T(s, { name: "Day", text: firstOr(c.skills, 1, "14"), x: bx, y: by + block * 0.33, width: block, fontSize: Math.round(block * 0.42), fontWeight: 800, color: "#134e4a", align: "center", fontId: "space-grotesk", lineHeight: 1 }),
          T(s, { name: "Time", text: firstOr(c.skills, 2, "17:00 GMT"), x: bx, y: by + block * 0.8, width: block, fontSize: Math.round(block * 0.07), fontWeight: 600, color: "#0f766e", align: "center" }),
          T(s, { name: "Eyebrow", text: "LIVE WEBINAR", x: f.region.x, y: top - head * 0.8, width: textW, fontSize: Math.round(head * 0.26), fontWeight: 700, color: "#5eead4", letterSpacing: 3 }),
          T(s, { name: "Title", text: c.name, x: f.region.x, y: top, width: textW, fontSize: head, fontWeight: 800, color: "#ffffff", fontId: "manrope", lineHeight: 1.1, letterSpacing: -1 }),
          T(s, { name: "Speaker", text: c.title, x: f.region.x, y: top + head * 2.5, width: textW, fontSize: Math.round(head * 0.36), fontWeight: 500, color: "#ccfbf1" }),
          ...button(s, f.region.x, top + head * 3.4, c.url || "Register", btn, { bg: "#5eead4", fg: "#042f2e" }),
        ],
      };
    },
  },
  {
    id: "conference",
    name: "Conference",
    description: "Oversized dates and venue for meetups, conferences and festivals.",
    category: "event",
    presetId: "website-hero",
    sample: { name: "Frontend North 2027", title: "Two days of talks, workshops & community", skills: ["12–13 JUNE", "Leeds, UK"], url: "Get tickets", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const head = f.fs(0.15);
      const top = f.band.top + f.band.height * 0.18;
      const big = Math.round(f.band.height * 0.42);
      return {
        background: { type: "solid", color: "#18181b" },
        elements: [
          R(s, { name: "Stripe 1", x: s.width * 0.62, y: 0, width: s.width * 0.06, height: s.height, fill: "#f43f5e" }),
          R(s, { name: "Stripe 2", x: s.width * 0.7, y: 0, width: s.width * 0.06, height: s.height, fill: "#f59e0b" }),
          R(s, { name: "Stripe 3", x: s.width * 0.78, y: 0, width: s.width * 0.06, height: s.height, fill: "#10b981" }),
          T(s, { name: "Dates", text: firstOr(c.skills, 0, "12–13 JUNE"), x: s.width * 0.58, y: f.band.top + (f.band.height - big) / 2, width: s.width * 0.4, fontSize: Math.round(big * 0.5), fontWeight: 400, color: "#ffffff", align: "center", fontId: "bebas", lineHeight: 1, uppercase: true, opacity: 0.95 }),
          T(s, { name: "Event", text: c.name, x: f.region.x, y: top, width: s.width * 0.5 - f.region.x, fontSize: head, fontWeight: 800, color: "#fafafa", fontId: "space-grotesk", lineHeight: 1.05, letterSpacing: -1.5 }),
          T(s, { name: "Tagline", text: c.title, x: f.region.x, y: top + head * 2.3, width: s.width * 0.5 - f.region.x, fontSize: Math.round(head * 0.34), fontWeight: 500, color: "#a1a1aa" }),
          T(s, { name: "Venue", text: firstOr(c.skills, 1, ""), x: f.region.x, y: top + head * 2.9, width: s.width * 0.48, fontSize: Math.round(head * 0.3), fontWeight: 700, color: "#f43f5e" }),
          ...button(s, f.region.x, top + head * 3.6, c.url || "Get tickets", Math.round(head * 0.28), { bg: "#fafafa", fg: "#18181b" }),
        ],
      };
    },
  },
  {
    id: "campaign-stripes",
    name: "Campaign Stripes",
    description: "Layered colour bands for bold marketing campaigns.",
    category: "marketing",
    presetId: "facebook-cover",
    sample: { name: "Move more, together", title: "Join 10,000 steps a day this month", skills: [], url: "#StepTogether", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "center");
      // Keep the headline on one line inside the panel (≈0.55em per character).
      const head = Math.min(f.fs(0.16), Math.round((s.width * 0.56) / Math.max(8, c.name.length * 0.56)));
      const bands = ["#fde68a", "#fca5a5", "#c4b5fd", "#93c5fd"];
      const bandH = s.height / bands.length;
      return {
        background: { type: "solid", color: "#fef3c7" },
        elements: [
          ...bands.map((fill, i) => R(s, { name: `Band ${i + 1}`, x: 0, y: i * bandH, width: s.width, height: bandH + 1, fill })),
          R(s, { name: "Panel", x: s.width * 0.18, y: f.band.top + f.band.height * 0.2, width: s.width * 0.64, height: f.band.height * 0.6, fill: "#ffffff", radius: Math.round(s.height * 0.04), shadow: { color: "#00000026", blur: 40, offsetX: 0, offsetY: 14 } }),
          T(s, { name: "Headline", text: c.name, x: s.width * 0.2, y: f.band.top + f.band.height * 0.3, width: s.width * 0.6, fontSize: head, fontWeight: 800, color: "#1e1b4b", align: "center", fontId: "manrope", letterSpacing: -1 }),
          T(s, { name: "Subline", text: c.title, x: s.width * 0.2, y: f.band.top + f.band.height * 0.3 + head * 1.35, width: s.width * 0.6, fontSize: Math.round(head * 0.38), fontWeight: 500, color: "#4338ca", align: "center" }),
          T(s, { name: "Hashtag", text: c.url, x: s.width * 0.2, y: f.band.top + f.band.height * 0.3 + head * 2.1, width: s.width * 0.6, fontSize: Math.round(head * 0.32), fontWeight: 800, color: "#db2777", align: "center" }),
        ],
      };
    },
  },
  {
    id: "agency-mark",
    name: "Agency Wordmark",
    description: "Monochrome wordmark with a corner accent for studios and agencies.",
    category: "business",
    presetId: "linkedin-company",
    sample: { name: "STUDIO/NORTH", title: "Brand · Product · Motion", skills: [], url: "studionorth.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p, "left");
      const word = Math.round(Math.min(f.band.height * 0.36, s.width * 0.07));
      const y = f.band.top + (f.band.height - word * 1.8) / 2;
      return {
        background: { type: "solid", color: "#fafaf9" },
        elements: [
          R(s, { name: "Corner", x: s.width - s.height * 0.5, y: 0, width: s.height * 0.5, height: s.height * 0.5, fill: "#ea580c" }),
          T(s, { name: "Wordmark", text: c.name, x: f.pad, y, width: s.width * 0.7, fontSize: word, fontWeight: 900, color: "#0c0a09", fontId: "inter", letterSpacing: -2, uppercase: true }),
          T(s, { name: "Services", text: c.title, x: f.pad, y: y + word * 1.15, width: s.width * 0.6, fontSize: Math.round(word * 0.3), fontWeight: 500, color: "#57534e", letterSpacing: 1 }),
          T(s, { name: "URL", text: c.url, x: s.width * 0.5, y: s.height - word * 0.75, width: s.width * 0.5 - f.pad, fontSize: Math.round(word * 0.24), fontWeight: 600, color: "#0c0a09", align: "right" }),
        ],
      };
    },
  },
  {
    id: "hiring",
    name: "We're Hiring",
    description: "Startup hiring announcement with open roles as tags.",
    category: "business",
    presetId: "linkedin-profile",
    sample: { name: "We're hiring", title: "Join a small team building calm software", skills: ["Frontend", "Design", "Support"], url: "careers.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const head = f.fs(0.2);
      const top = f.band.top + f.band.height * 0.2;
      return {
        background: { type: "linear", angle: 135, from: "#fff7ed", to: "#ffedd5" },
        elements: [
          E(s, { name: "Circle", x: s.width * 0.04, y: s.height * 0.08, width: s.height * 0.4, height: s.height * 0.4, fill: "#fb923c", opacity: 0.25 }),
          T(s, { name: "Headline", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: head, fontWeight: 900, color: "#7c2d12", align: f.region.align, fontId: "space-grotesk", letterSpacing: -2 }),
          T(s, { name: "Pitch", text: c.title, x: f.region.x, y: top + head * 1.2, width: f.region.width, fontSize: Math.round(head * 0.34), fontWeight: 500, color: "#9a3412", align: f.region.align }),
          ...tags(s, c.skills.slice(0, 4), f.region.x, top + head * 1.85, Math.round(head * 0.24), f.region.x + f.region.width, { bg: "#ffffff", fg: "#9a3412", border: "#fdba74" }, f.region.align === "center"),
          T(s, { name: "URL", text: c.url, x: f.region.x, y: top + head * 2.6, width: f.region.width, fontSize: Math.round(head * 0.24), fontWeight: 700, color: "#ea580c", align: f.region.align }),
        ],
      };
    },
  },
  {
    id: "type-only",
    name: "Pure Type",
    description: "One oversized word and a small caption. Nothing else.",
    category: "minimal",
    presetId: "og-image",
    sample: { name: "Focus.", title: "Notes from a year of doing less, better.", skills: [], url: "", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const word = Math.round(Math.min(f.band.height * 0.45, (s.width * 0.9) / Math.max(3, c.name.length * 0.55)));
      const y = f.band.top + (f.band.height - word * 1.4) / 2;
      return {
        background: { type: "solid", color: "#f5f5f4" },
        elements: [
          T(s, { name: "Word", text: c.name, x: f.pad, y, width: s.width - f.pad * 2, fontSize: word, fontWeight: 400, color: "#1c1917", fontId: "instrument", lineHeight: 1 }),
          L(s, { name: "Rule", x: f.pad, y: y + word * 1.12, width: s.width * 0.12, stroke: "#1c1917", strokeWidth: Math.max(2, Math.round(word * 0.02)) }),
          T(s, { name: "Caption", text: c.title, x: f.pad, y: y + word * 1.22, width: s.width * 0.6, fontSize: Math.round(word * 0.12), fontWeight: 500, color: "#57534e" }),
        ],
      };
    },
  },
  {
    id: "abstract-orbs",
    name: "Abstract Orbs",
    description: "Overlapping translucent circles with a modest title.",
    category: "minimal",
    presetId: "linkedin-profile",
    build: (s, c, p) => {
      const f = frame(s, p);
      const name = f.fs(0.15);
      const top = f.band.top + f.band.height * 0.32;
      const u = Math.min(s.width, s.height);
      const orbs: Array<[number, number, number, string]> = [
        [0.05, -0.2, 0.9, "#f472b6"],
        [0.18, 0.25, 0.75, "#60a5fa"],
        [0.32, -0.1, 0.7, "#fbbf24"],
        [0.75, 0.4, 0.8, "#34d399"],
        [0.85, -0.3, 0.7, "#a78bfa"],
      ];
      return {
        background: { type: "solid", color: "#fffdf8" },
        elements: [
          ...orbs.map(([x, y, d, fill], i) => E(s, { name: `Orb ${i + 1}`, x: s.width * x, y: s.height * y, width: u * d, height: u * d, fill, opacity: 0.35 })),
          T(s, { name: "Name", text: c.name, x: f.region.x, y: top, width: f.region.width, fontSize: name, fontWeight: 700, color: "#111827", align: f.region.align, fontId: "manrope", letterSpacing: -1 }),
          T(s, { name: "Title", text: c.title, x: f.region.x, y: top + name * 1.3, width: f.region.width, fontSize: Math.round(name * 0.4), fontWeight: 500, color: "#374151", align: f.region.align }),
        ],
      };
    },
  },
  {
    id: "trust-service",
    name: "Professional Service",
    description: "Calm, trustworthy ad for consultants, clinics and accountants.",
    category: "business",
    presetId: "facebook-cover",
    sample: { name: "Clear Ledger Accounting", title: "Tax returns, payroll and bookkeeping for small businesses", skills: ["Certified advisers", "Fixed monthly fees", "Free first consultation"], url: "+44 20 7946 0000 · clearledger.example", contacts: [] },
    build: (s, c, p) => {
      const f = frame(s, p);
      const head = f.fs(0.13);
      const top = f.band.top + f.band.height * 0.22;
      const item = Math.round(head * 0.36);
      const shield = Math.min(s.height * 0.36, s.width * 0.16);
      return {
        background: { type: "solid", color: "#f8fafc" },
        elements: [
          R(s, { name: "Header bar", x: 0, y: 0, width: s.width, height: s.height * 0.04, fill: "#1d4ed8" }),
          R(s, { name: "Shield", x: s.width * 0.95 - shield, y: s.height * 0.28, width: shield, height: shield * 1.22, fill: "#dbeafe", radius: Math.round(shield * 0.22) }),
          T(s, { name: "Shield check", text: "✓", x: s.width * 0.95 - shield, y: s.height * 0.28 + shield * 0.2, width: shield, fontSize: Math.round(shield * 0.55), fontWeight: 700, color: "#1d4ed8", align: "center", lineHeight: 1.2 }),
          T(s, { name: "Business", text: c.name, x: f.region.x, y: top, width: Math.min(f.region.width, s.width * 0.6), fontSize: head, fontWeight: 800, color: "#0f172a", fontId: "inter", letterSpacing: -0.5 }),
          T(s, { name: "Services", text: c.title, x: f.region.x, y: top + head * 1.35, width: Math.min(f.region.width, s.width * 0.6), fontSize: Math.round(head * 0.4), fontWeight: 500, color: "#334155" }),
          T(s, { name: "Points", text: c.skills.slice(0, 3).map((x) => `•  ${x}`).join("     "), x: f.region.x, y: top + head * 2.4, width: Math.min(f.region.width, s.width * 0.65), fontSize: item, fontWeight: 600, color: "#1d4ed8" }),
          T(s, { name: "Contact", text: c.url, x: f.region.x, y: top + head * 3.1, width: Math.min(f.region.width, s.width * 0.65), fontSize: item, fontWeight: 600, color: "#0f172a" }),
        ],
      };
    },
  },
];
