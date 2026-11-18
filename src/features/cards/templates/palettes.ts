import type { FontId } from "@/config/fonts";
import type { BannerBackground } from "@/features/banners/schemas/banner";

/*
 * Curated colour stories for Card Studio families. Each palette is tuned
 * for contrast (ink on background) and for the floral art (light petal,
 * deep petal, leaf, filler blossoms) so every generated card is legible
 * and harmonious.
 */

export interface EventPalette {
  id: string;
  name: string;
  background: BannerBackground;
  ink: string;
  accent: string;
  muted: string;
  /** Gold / silver / ink used for arches, frames and chandeliers. */
  metal: string;
  /** Drape fabric. */
  fabric: string;
  floral: [string, string, string, string];
  dark: boolean;
  swatch: [string, string];
}

const lin = (from: string, to: string, angle = 180): BannerBackground => ({ type: "linear", angle, from, to });
const rad = (from: string, to: string): BannerBackground => ({ type: "radial", from, to });

export const WEDDING_PALETTES: EventPalette[] = [
  { id: "ivory-gold", name: "Ivory Gold", background: lin("#fffaf0", "#f3e7d3"), ink: "#3b2f1e", accent: "#a8834a", muted: "#7a6a55", metal: "#c9a35a", fabric: "#fbf5ea", floral: ["#f7d9d4", "#c9897f", "#8a9e7b", "#ffffff"], dark: false, swatch: ["#f3e7d3", "#c9a35a"] },
  { id: "maroon-gold", name: "Maroon Velvet", background: rad("#8e1426", "#3a0610"), ink: "#fdf3dc", accent: "#f0cf72", muted: "#f2d6c9", metal: "#d4af37", fabric: "#6b0f1c", floral: ["#e45b6f", "#7a0f1f", "#3f6b4a", "#f8e7c4"], dark: true, swatch: ["#7a0f1f", "#d4af37"] },
  { id: "blush-rose", name: "Blush Rose", background: lin("#fff6f8", "#fbe3ea"), ink: "#4a2730", accent: "#9d4b5c", muted: "#8a6a72", metal: "#c9a35a", fabric: "#fff1f4", floral: ["#f8c9d4", "#c45a74", "#7c9a7e", "#ffffff"], dark: false, swatch: ["#fbe3ea", "#9d4b5c"] },
  { id: "emerald-gold", name: "Emerald Gold", background: rad("#0e5c48", "#03231b"), ink: "#f7f1de", accent: "#d4af37", muted: "#cfe3d8", metal: "#d4af37", fabric: "#0b4a3a", floral: ["#f4f1e6", "#c9a35a", "#2f6b55", "#fff7e0"], dark: true, swatch: ["#0b4a3a", "#d4af37"] },
  { id: "lilac-silver", name: "Lilac Silver", background: lin("#faf7ff", "#ebe4f8"), ink: "#3b2d57", accent: "#7c5cae", muted: "#77699a", metal: "#a8a9b4", fabric: "#f6f1ff", floral: ["#d9c8f2", "#8b6cc4", "#8fa79a", "#ffffff"], dark: false, swatch: ["#ebe4f8", "#7c5cae"] },
  { id: "sage-cream", name: "Sage Cream", background: lin("#f9f8f1", "#eaeee0"), ink: "#2f3a2c", accent: "#5f7350", muted: "#6f7767", metal: "#b8a06a", fabric: "#f7f5ec", floral: ["#f6efe2", "#c9b48f", "#6b7d5c", "#ffffff"], dark: false, swatch: ["#eaeee0", "#6b7d5c"] },
  { id: "navy-gold", name: "Midnight Navy", background: lin("#13254a", "#0a1530"), ink: "#f5efe0", accent: "#d6b46a", muted: "#b9c3d8", metal: "#d6b46a", fabric: "#1b2f5c", floral: ["#f2e3c6", "#c9a35a", "#5d7a8c", "#fff8e8"], dark: true, swatch: ["#13254a", "#d6b46a"] },
  { id: "champagne", name: "Champagne", background: lin("#fdf8f1", "#efe1cb"), ink: "#4a3b2a", accent: "#9c7442", muted: "#8a7660", metal: "#c9a35a", fabric: "#fbf3e8", floral: ["#f3dcc4", "#c08f68", "#9aa58b", "#ffffff"], dark: false, swatch: ["#efe1cb", "#9c7442"] },
  { id: "burgundy-rose", name: "Burgundy Rose", background: lin("#fdf5f4", "#f4dedb"), ink: "#4c1420", accent: "#8c1c2f", muted: "#7d5560", metal: "#b8975a", fabric: "#fff4f2", floral: ["#c43a50", "#7a1023", "#556b4f", "#fde8e8"], dark: false, swatch: ["#f4dedb", "#8c1c2f"] },
  { id: "peach-terracotta", name: "Peach Terracotta", background: lin("#fff7f0", "#fae2d2"), ink: "#4a2a1c", accent: "#b85a32", muted: "#8a6a58", metal: "#c99560", fabric: "#fff3ea", floral: ["#f9c9ae", "#d9774f", "#8c9c74", "#fffaf3"], dark: false, swatch: ["#fae2d2", "#b85a32"] },
  { id: "mint-gold", name: "Mint Gold", background: lin("#f4fbf8", "#dff1e8"), ink: "#1f3d35", accent: "#2f7a63", muted: "#5f7d74", metal: "#c9a35a", fabric: "#f2faf6", floral: ["#fbe3e8", "#d88ca0", "#5f9e86", "#ffffff"], dark: false, swatch: ["#dff1e8", "#2f7a63"] },
  { id: "midnight-plum", name: "Midnight Plum", background: rad("#3b1e4f", "#160a22"), ink: "#f6eefc", accent: "#e4c27a", muted: "#cdb8de", metal: "#e4c27a", fabric: "#2a1338", floral: ["#f2c9e0", "#a2457c", "#4f6b5c", "#fff4fb"], dark: true, swatch: ["#3b1e4f", "#e4c27a"] },
];

export const ISLAMIC_PALETTES: EventPalette[] = [
  { id: "midnight-gold", name: "Midnight Gold", background: lin("#312e81", "#0f0b2e", 160), ink: "#fef3c7", accent: "#fbbf24", muted: "#c7d2fe", metal: "#fbbf24", fabric: "#1e1b4b", floral: ["#fde68a", "#f59e0b", "#4f6b5c", "#fff7d6"], dark: true, swatch: ["#1e1b4b", "#fbbf24"] },
  { id: "teal-gold", name: "Teal Night", background: rad("#115e59", "#042f2e"), ink: "#f0fdfa", accent: "#fcd34d", muted: "#99f6e4", metal: "#fcd34d", fabric: "#134e4a", floral: ["#fef3c7", "#fcd34d", "#2f6b55", "#ffffff"], dark: true, swatch: ["#134e4a", "#fcd34d"] },
  { id: "royal-purple", name: "Royal Purple", background: rad("#4c1d95", "#1e0b3b"), ink: "#faf5ff", accent: "#f5d07a", muted: "#ddd6fe", metal: "#f5d07a", fabric: "#3b0f6b", floral: ["#e9d5ff", "#a855f7", "#4f6b5c", "#ffffff"], dark: true, swatch: ["#4c1d95", "#f5d07a"] },
  { id: "emerald", name: "Emerald Masjid", background: rad("#0e5c48", "#03231b"), ink: "#f7f1de", accent: "#d4af37", muted: "#cfe3d8", metal: "#d4af37", fabric: "#0b4a3a", floral: ["#f4f1e6", "#c9a35a", "#2f6b55", "#fff7e0"], dark: true, swatch: ["#0b4a3a", "#d4af37"] },
  { id: "ivory-gold", name: "Ivory Arabesque", background: lin("#fffaf0", "#f1e5cf"), ink: "#3b2f1e", accent: "#a8834a", muted: "#7a6a55", metal: "#c9a35a", fabric: "#fbf5ea", floral: ["#f7d9d4", "#c9897f", "#8a9e7b", "#ffffff"], dark: false, swatch: ["#f1e5cf", "#c9a35a"] },
  { id: "navy-silver", name: "Navy Silver", background: lin("#1e293b", "#0b1220"), ink: "#f1f5f9", accent: "#e2e8f0", muted: "#94a3b8", metal: "#cbd5e1", fabric: "#1e293b", floral: ["#e2e8f0", "#94a3b8", "#4f6b5c", "#ffffff"], dark: true, swatch: ["#1e293b", "#cbd5e1"] },
  { id: "maroon-gold", name: "Maroon Gold", background: rad("#7f1d1d", "#2d0909"), ink: "#fef3c7", accent: "#fbbf24", muted: "#fecaca", metal: "#fbbf24", fabric: "#7f1d1d", floral: ["#fecaca", "#dc2626", "#4f6b5c", "#fff7ed"], dark: true, swatch: ["#7f1d1d", "#fbbf24"] },
  { id: "desert-sand", name: "Desert Sand", background: lin("#fdf6e9", "#f2dfbf"), ink: "#4a3313", accent: "#b45309", muted: "#8a6a3a", metal: "#c48a35", fabric: "#fbf1de", floral: ["#fde4c3", "#d9884a", "#8c9c74", "#ffffff"], dark: false, swatch: ["#f2dfbf", "#b45309"] },
];

export const PARTY_PALETTES: EventPalette[] = [
  { id: "candy-pink", name: "Candy Pink", background: lin("#fff1f6", "#ffe1ec"), ink: "#4a1230", accent: "#db2777", muted: "#8a5070", metal: "#f59e0b", fabric: "#fff1f6", floral: ["#ec4899", "#f59e0b", "#a78bfa", "#06b6d4"], dark: false, swatch: ["#ffe1ec", "#db2777"] },
  { id: "ocean-blue", name: "Ocean Blue", background: lin("#eff8ff", "#d6ecff"), ink: "#0c2a4a", accent: "#2563eb", muted: "#4b6584", metal: "#38bdf8", fabric: "#eff8ff", floral: ["#2563eb", "#38bdf8", "#f59e0b", "#10b981"], dark: false, swatch: ["#d6ecff", "#2563eb"] },
  { id: "gold-noir", name: "Gold Noir", background: rad("#27272a", "#09090b"), ink: "#fafafa", accent: "#e8c36b", muted: "#d4d4d8", metal: "#e8c36b", fabric: "#18181b", floral: ["#e8c36b", "#ffffff", "#a1a1aa", "#fde68a"], dark: true, swatch: ["#09090b", "#e8c36b"] },
  { id: "rainbow", name: "Rainbow Pop", background: { type: "solid", color: "#fffdf7" }, ink: "#1f2937", accent: "#7c3aed", muted: "#6b7280", metal: "#f59e0b", fabric: "#fffdf7", floral: ["#ef4444", "#f59e0b", "#10b981", "#3b82f6"], dark: false, swatch: ["#fffdf7", "#7c3aed"] },
  { id: "lavender", name: "Lavender Dream", background: lin("#faf5ff", "#ede4fb"), ink: "#3b2463", accent: "#7c3aed", muted: "#7a6a9a", metal: "#c4b5fd", fabric: "#faf5ff", floral: ["#c084fc", "#f0abfc", "#93c5fd", "#fde68a"], dark: false, swatch: ["#ede4fb", "#7c3aed"] },
  { id: "mint-fresh", name: "Mint Fresh", background: lin("#f0fdf9", "#d5f5ea"), ink: "#134e4a", accent: "#0d9488", muted: "#4b7a72", metal: "#f59e0b", fabric: "#f0fdf9", floral: ["#2dd4bf", "#f472b6", "#facc15", "#60a5fa"], dark: false, swatch: ["#d5f5ea", "#0d9488"] },
  { id: "sunset", name: "Sunset Glow", background: lin("#ff7e5f", "#feb47b", 160), ink: "#ffffff", accent: "#fff3c4", muted: "#ffe7d6", metal: "#ffffff", fabric: "#ff9a6a", floral: ["#ffffff", "#fde68a", "#fb7185", "#fef3c7"], dark: true, swatch: ["#ff7e5f", "#feb47b"] },
  { id: "kids-primary", name: "Primary Play", background: { type: "solid", color: "#fffbeb" }, ink: "#1e3a8a", accent: "#dc2626", muted: "#475569", metal: "#2563eb", fabric: "#fffbeb", floral: ["#dc2626", "#2563eb", "#facc15", "#16a34a"], dark: false, swatch: ["#fffbeb", "#dc2626"] },
  { id: "rose-gold", name: "Rose Gold", background: lin("#fdf2f0", "#f4d4cc"), ink: "#4a2c2a", accent: "#b76e79", muted: "#8a6a66", metal: "#c58b7b", fabric: "#fdf2f0", floral: ["#f4c2c2", "#b76e79", "#a3b18a", "#ffffff"], dark: false, swatch: ["#f4d4cc", "#b76e79"] },
  { id: "royal-navy", name: "Royal Navy", background: lin("#1e3a8a", "#0f1d4a"), ink: "#f8fafc", accent: "#fbbf24", muted: "#c7d2fe", metal: "#fbbf24", fabric: "#1e3a8a", floral: ["#fbbf24", "#ffffff", "#60a5fa", "#f472b6"], dark: true, swatch: ["#1e3a8a", "#fbbf24"] },
];

export const PASTEL_PALETTES: EventPalette[] = [
  { id: "powder-blue", name: "Powder Blue", background: lin("#f0f9ff", "#dcefff"), ink: "#0c4a6e", accent: "#0284c7", muted: "#64748b", metal: "#7dd3fc", fabric: "#f0f9ff", floral: ["#bae6fd", "#38bdf8", "#86efac", "#fef9c3"], dark: false, swatch: ["#dcefff", "#0284c7"] },
  { id: "petal-pink", name: "Petal Pink", background: lin("#fff5f7", "#fde2e8"), ink: "#5b2333", accent: "#be4b6b", muted: "#8a6670", metal: "#e7b4a0", fabric: "#fff5f7", floral: ["#fbcfe8", "#ec4899", "#a7c4a0", "#ffffff"], dark: false, swatch: ["#fde2e8", "#be4b6b"] },
  { id: "lemon", name: "Lemon Sorbet", background: lin("#fffdf0", "#fef6c7"), ink: "#4a3b0a", accent: "#ca8a04", muted: "#7c6f3a", metal: "#eab308", fabric: "#fffdf0", floral: ["#fde047", "#f59e0b", "#86efac", "#ffffff"], dark: false, swatch: ["#fef6c7", "#ca8a04"] },
  { id: "sage", name: "Soft Sage", background: lin("#f7faf5", "#e6eee0"), ink: "#2f3a2c", accent: "#5f7350", muted: "#6f7767", metal: "#b8a06a", fabric: "#f7faf5", floral: ["#f6efe2", "#c9b48f", "#6b7d5c", "#ffffff"], dark: false, swatch: ["#e6eee0", "#5f7350"] },
  { id: "lilac", name: "Soft Lilac", background: lin("#fbf8ff", "#ece4fa"), ink: "#3b2d57", accent: "#7c5cae", muted: "#77699a", metal: "#c4b5fd", fabric: "#fbf8ff", floral: ["#ddd6fe", "#a78bfa", "#a7c4a0", "#ffffff"], dark: false, swatch: ["#ece4fa", "#7c5cae"] },
  { id: "classic-ink", name: "Classic Ink", background: { type: "solid", color: "#ffffff" }, ink: "#111111", accent: "#111111", muted: "#6b6b6b", metal: "#111111", fabric: "#ffffff", floral: ["#e5e5e5", "#525252", "#737373", "#ffffff"], dark: false, swatch: ["#ffffff", "#111111"] },
  { id: "terracotta", name: "Terracotta", background: lin("#fbf3ea", "#f3dccb"), ink: "#3d2418", accent: "#b4532a", muted: "#8a6a58", metal: "#c99560", fabric: "#fbf3ea", floral: ["#f9c9ae", "#d9774f", "#8c9c74", "#fffaf3"], dark: false, swatch: ["#f3dccb", "#b4532a"] },
  { id: "forest", name: "Forest Gold", background: lin("#1f3b2d", "#0f2219"), ink: "#f3efe0", accent: "#d6b46a", muted: "#c3d3c4", metal: "#d6b46a", fabric: "#1f3b2d", floral: ["#f3efe0", "#d6b46a", "#6b8f71", "#ffffff"], dark: true, swatch: ["#1f3b2d", "#d6b46a"] },
];

export interface BusinessPalette {
  id: string;
  name: string;
  background: BannerBackground;
  /** Solid colour that best represents the background (for contrast maths). */
  base: string;
  ink: string;
  accent: string;
  muted: string;
  panel: string;
  font: FontId;
  display: FontId;
}

export const BUSINESS_PALETTES: BusinessPalette[] = [
  { id: "noir-gold", name: "Noir Gold", background: { type: "solid", color: "#0b0b0c" }, base: "#0b0b0c", ink: "#f5f5f4", accent: "#c9a35a", muted: "#a8a29e", panel: "#1c1917", font: "inter", display: "cormorant" },
  { id: "corporate-blue", name: "Corporate Blue", background: { type: "solid", color: "#ffffff" }, base: "#ffffff", ink: "#0f172a", accent: "#1d4ed8", muted: "#475569", panel: "#1d4ed8", font: "plex-sans", display: "plex-sans" },
  { id: "paper-ink", name: "Paper & Ink", background: { type: "solid", color: "#f5f2ea" }, base: "#f5f2ea", ink: "#111827", accent: "#111827", muted: "#57534e", panel: "#111827", font: "inter", display: "instrument" },
  { id: "neon-violet", name: "Neon Violet", background: lin("#4f46e5", "#db2777", 120), base: "#7c3aed", ink: "#ffffff", accent: "#fde68a", muted: "#fce7f3", panel: "#ffffff", font: "space-grotesk", display: "space-grotesk" },
  { id: "emerald-mint", name: "Emerald Mint", background: lin("#064e3b", "#022c22", 135), base: "#064e3b", ink: "#ecfdf5", accent: "#6ee7b7", muted: "#a7f3d0", panel: "#ecfdf5", font: "manrope", display: "manrope" },
  { id: "slate-orange", name: "Slate Orange", background: { type: "solid", color: "#1e293b" }, base: "#1e293b", ink: "#f8fafc", accent: "#fb923c", muted: "#94a3b8", panel: "#fb923c", font: "space-grotesk", display: "space-grotesk" },
  { id: "burgundy-cream", name: "Burgundy Cream", background: { type: "solid", color: "#fdf8f1" }, base: "#fdf8f1", ink: "#4c0519", accent: "#881337", muted: "#78716c", panel: "#881337", font: "lora", display: "playfair" },
  { id: "teal-coral", name: "Teal Coral", background: { type: "solid", color: "#ffffff" }, base: "#ffffff", ink: "#134e4a", accent: "#f97362", muted: "#5f7d7a", panel: "#0f766e", font: "manrope", display: "dm-serif" },
  { id: "charcoal-lime", name: "Charcoal Lime", background: { type: "solid", color: "#18181b" }, base: "#18181b", ink: "#fafafa", accent: "#a3e635", muted: "#a1a1aa", panel: "#a3e635", font: "jetbrains", display: "space-grotesk" },
  { id: "navy-silver", name: "Navy Silver", background: { type: "solid", color: "#0f1e3d" }, base: "#0f1e3d", ink: "#f1f5f9", accent: "#cbd5e1", muted: "#94a3b8", panel: "#cbd5e1", font: "plex-sans", display: "cormorant" },
  { id: "rose-gold", name: "Rose Gold", background: lin("#fdf2f0", "#f6d9d2", 135), base: "#f9e4df", ink: "#4a2c2a", accent: "#b76e79", muted: "#8a6a66", panel: "#b76e79", font: "manrope", display: "cormorant" },
  { id: "sky-fresh", name: "Sky Fresh", background: { type: "solid", color: "#f0f9ff" }, base: "#f0f9ff", ink: "#0c4a6e", accent: "#0284c7", muted: "#64748b", panel: "#0284c7", font: "inter", display: "space-grotesk" },
];

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const v = Number.parseInt(hex.slice(1, 7), 16);
  const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Near-black or white, whichever reads better on `bg`. */
export function readableOn(bg: string): string {
  return contrastRatio(bg, "#ffffff") >= contrastRatio(bg, "#111827") ? "#ffffff" : "#111827";
}

/**
 * Curated combination order: walks layouts and palettes with coprime steps
 * so neighbouring templates never share both a layout and a palette, and
 * every palette appears with many layouts.
 */
export function curatedPairs(layouts: number, palettes: number, count: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < count && i < layouts * palettes * 4; i++) {
    const l = i % layouts;
    const p = (i * 5 + Math.floor(i / layouts) * 3) % palettes;
    const key = `${l}:${p}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([l, p]);
  }
  // The walk can cycle for some sizes; fill any remaining slots in order.
  for (let p = 0; out.length < count && p < palettes; p++) {
    for (let l = 0; out.length < count && l < layouts; l++) {
      const key = `${l}:${p}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push([l, p]);
      }
    }
  }
  return out;
}
