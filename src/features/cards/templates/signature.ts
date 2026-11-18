import type { BannerElement } from "@/features/banners/schemas/banner";
import { initials, type CardContent } from "../domain/content";
import { BISMILLAH, E, invitation, L, push, R, T, type CardTemplate } from "./engine";

/*
 * Signature templates: the original hand-built designs. The large
 * generated families live in their own modules (business, wedding, …).
 */

/* ------------------------------ Business cards ------------------------------- */

function contactLines(c: CardContent["business"]): string[] {
  return [c.phone, c.email, c.website, c.address].map((v) => v.trim()).filter(Boolean);
}

export const signatureBusiness: CardTemplate[] = [
  {
    id: "biz-luxe-noir",
    name: "Luxe Noir",
    description: "Black and gold, serif name, QR",
    category: "business",
    kind: "business",
    presetId: "card-business-us",
    swatch: ["#0b0b0c", "#c9a35a"],
    ornaments: [],
    build: (s, c, a) => {
      const b = c.business;
      const u = s.height / 100;
      const gold = "#c9a35a";
      const els: BannerElement[] = [R(s, { name: "Gold edge", x: 0, y: 0, width: 1.2 * u, height: s.height, fill: gold })];
      els.push(T(s, { name: "Name", text: b.name, x: 9 * u, y: 16 * u, width: s.width * 0.55, fontId: "cormorant", fontSize: 13 * u, fontWeight: 600, color: gold }));
      els.push(T(s, { name: "Title", text: [b.title, b.company].filter(Boolean).join(" · "), x: 9 * u, y: 32 * u, width: s.width * 0.6, fontId: "inter", fontSize: 4.3 * u, fontWeight: 500, color: "#e7e5e4", uppercase: true, letterSpacing: 0.5 * u }));
      els.push(L(s, { name: "Rule", x: 9 * u, y: 45 * u, width: 22 * u, stroke: gold, strokeWidth: Math.max(2, 0.5 * u) }));
      els.push(T(s, { name: "Contact", text: contactLines(b).join("\n"), x: 9 * u, y: 54 * u, width: s.width * 0.6, fontId: "inter", fontSize: 4.6 * u, fontWeight: 400, color: "#d6d3d1", lineHeight: 1.55 }));
      const q = c.qr ? a.qr(s.width - 37 * u, s.height - 42 * u, 28 * u) : null;
      if (q) {
        els.push(R(s, { name: "QR frame", x: q.x - 2 * u, y: q.y - 2 * u, width: q.width + 4 * u, height: q.height + 4 * u, fill: "#ffffff", radius: 1.5 * u }));
        els.push(q);
        els.push(T(s, { name: "QR label", text: "SCAN TO SAVE", x: q.x - 6 * u, y: q.y + q.height + 3.5 * u, width: q.width + 12 * u, align: "center", fontId: "inter", fontSize: 2.8 * u, fontWeight: 600, color: gold, letterSpacing: 0.4 * u }));
      }
      return { background: { type: "solid", color: "#0b0b0c" }, elements: els };
    },
  },
  {
    id: "biz-corporate",
    name: "Corporate",
    description: "Colour panel with initials",
    category: "business",
    kind: "business",
    presetId: "card-business-us",
    swatch: ["#1d4ed8", "#ffffff"],
    ornaments: [],
    build: (s, c, a) => {
      const b = c.business;
      const u = s.height / 100;
      const blue = "#1d4ed8";
      const panel = s.width * 0.34;
      const els: BannerElement[] = [R(s, { name: "Panel", x: 0, y: 0, width: panel, height: s.height, fill: blue }), E(s, { name: "Initials circle", x: panel / 2 - 17 * u, y: 20 * u, width: 34 * u, height: 34 * u, fill: "#ffffff" })];
      els.push(T(s, { name: "Initials", text: initials(b.name), x: panel / 2 - 17 * u, y: 27.5 * u, width: 34 * u, align: "center", fontId: "plex-sans", fontSize: 15 * u, fontWeight: 700, color: blue }));
      els.push(T(s, { name: "Company", text: b.company, x: 4 * u, y: 64 * u, width: panel - 8 * u, align: "center", fontId: "plex-sans", fontSize: 4.6 * u, fontWeight: 600, color: "#ffffff", uppercase: true, letterSpacing: 0.3 * u }));
      els.push(T(s, { name: "Tagline", text: b.tagline, x: 4 * u, y: 74 * u, width: panel - 8 * u, align: "center", fontId: "plex-sans", fontSize: 3.4 * u, fontWeight: 400, color: "#dbeafe" }));
      const x = panel + 8 * u;
      els.push(T(s, { name: "Name", text: b.name, x, y: 14 * u, width: s.width - x - 6 * u, fontId: "plex-sans", fontSize: 10 * u, fontWeight: 700, color: "#0f172a" }));
      els.push(T(s, { name: "Title", text: b.title, x, y: 28 * u, width: s.width - x - 6 * u, fontId: "plex-sans", fontSize: 4.8 * u, fontWeight: 500, color: blue }));
      els.push(R(s, { name: "Accent bar", x, y: 40 * u, width: 12 * u, height: 1 * u, fill: blue }));
      const q = c.qr ? a.qr(s.width - 30 * u, s.height - 33 * u, 24 * u) : null;
      els.push(T(s, { name: "Contact", text: contactLines(b).join("\n"), x, y: 50 * u, width: s.width - x - (q ? 34 * u : 6 * u), fontId: "plex-sans", fontSize: 4.4 * u, fontWeight: 400, color: "#334155", lineHeight: 1.6 }));
      push(els, q);
      return { background: { type: "solid", color: "#ffffff" }, elements: els };
    },
  },
  {
    id: "biz-minimal",
    name: "Paper Minimal",
    description: "Off-white, big name, quiet details",
    category: "business",
    kind: "business",
    presetId: "card-business-eu",
    swatch: ["#f5f2ea", "#111827"],
    ornaments: [],
    build: (s, c, a) => {
      const b = c.business;
      const u = s.height / 100;
      const els: BannerElement[] = [];
      els.push(T(s, { name: "Company", text: b.company, x: 8 * u, y: 10 * u, width: s.width * 0.5, fontId: "inter", fontSize: 3.6 * u, fontWeight: 600, color: "#111827", uppercase: true, letterSpacing: 0.5 * u }));
      const q = c.qr ? a.qr(s.width - 28 * u, 8 * u, 20 * u) : null;
      push(els, q);
      els.push(T(s, { name: "Name", text: b.name, x: 8 * u, y: 52 * u, width: s.width * 0.8, fontId: "instrument", fontSize: 15 * u, fontWeight: 400, color: "#111827", lineHeight: 1 }));
      els.push(T(s, { name: "Title", text: b.title, x: 8 * u, y: 70 * u, width: s.width * 0.6, fontId: "inter", fontSize: 4 * u, fontWeight: 400, color: "#57534e" }));
      els.push(L(s, { name: "Rule", x: 8 * u, y: 80 * u, width: s.width - 16 * u, stroke: "#111827", strokeWidth: Math.max(1, 0.25 * u) }));
      els.push(T(s, { name: "Contact", text: contactLines(b).slice(0, 3).join("   ·   "), x: 8 * u, y: 85 * u, width: s.width - 16 * u, fontId: "inter", fontSize: 3.2 * u, fontWeight: 400, color: "#44403c" }));
      return { background: { type: "solid", color: "#f5f2ea" }, elements: els };
    },
  },
  {
    id: "biz-gradient",
    name: "Neon Gradient",
    description: "Vivid gradient, centred and bold",
    category: "business",
    kind: "business",
    presetId: "card-business-us",
    swatch: ["#4f46e5", "#db2777"],
    ornaments: [],
    build: (s, c) => {
      const b = c.business;
      const u = s.height / 100;
      const els: BannerElement[] = [E(s, { name: "Glow", x: s.width * 0.62, y: -30 * u, width: 70 * u, height: 70 * u, fill: "#ffffff", opacity: 0.12 }), E(s, { name: "Glow 2", x: -20 * u, y: 70 * u, width: 50 * u, height: 50 * u, fill: "#ffffff", opacity: 0.08 })];
      els.push(T(s, { name: "Name", text: b.name, x: 6 * u, y: 22 * u, width: s.width - 12 * u, align: "center", fontId: "space-grotesk", fontSize: 12 * u, fontWeight: 700, color: "#ffffff" }));
      els.push(T(s, { name: "Title", text: [b.title, b.company].filter(Boolean).join(" @ "), x: 6 * u, y: 40 * u, width: s.width - 12 * u, align: "center", fontId: "space-grotesk", fontSize: 4.8 * u, fontWeight: 500, color: "#fce7f3" }));
      els.push(R(s, { name: "Pill", x: s.width / 2 - 34 * u, y: 56 * u, width: 68 * u, height: 9 * u, fill: "#ffffff", radius: 4.5 * u, opacity: 0.16 }));
      els.push(T(s, { name: "Tagline", text: b.tagline, x: s.width / 2 - 34 * u, y: 58.2 * u, width: 68 * u, align: "center", fontId: "space-grotesk", fontSize: 3.6 * u, fontWeight: 600, color: "#ffffff" }));
      els.push(T(s, { name: "Contact", text: contactLines(b).slice(0, 3).join("  ·  "), x: 6 * u, y: 80 * u, width: s.width - 12 * u, align: "center", fontId: "space-grotesk", fontSize: 3.6 * u, fontWeight: 500, color: "#ffffff" }));
      return { background: { type: "linear", angle: 120, from: "#4f46e5", to: "#db2777" }, elements: els };
    },
  },
  {
    id: "biz-emerald",
    name: "Emerald QR",
    description: "Deep green with a large scan panel",
    category: "business",
    kind: "business",
    presetId: "card-business-us",
    swatch: ["#064e3b", "#a7f3d0"],
    ornaments: [],
    build: (s, c, a) => {
      const b = c.business;
      const u = s.height / 100;
      const els: BannerElement[] = [];
      els.push(T(s, { name: "Name", text: b.name, x: 8 * u, y: 15 * u, width: s.width * 0.56, fontId: "manrope", fontSize: 10 * u, fontWeight: 800, color: "#ecfdf5" }));
      els.push(T(s, { name: "Title", text: [b.title, b.company].filter(Boolean).join("\n"), x: 8 * u, y: 30 * u, width: s.width * 0.56, fontId: "manrope", fontSize: 4.6 * u, fontWeight: 500, color: "#6ee7b7", lineHeight: 1.35 }));
      els.push(T(s, { name: "Contact", text: contactLines(b).join("\n"), x: 8 * u, y: 55 * u, width: s.width * 0.56, fontId: "manrope", fontSize: 4.2 * u, fontWeight: 500, color: "#d1fae5", lineHeight: 1.6 }));
      const panelX = s.width * 0.66;
      els.push(R(s, { name: "Scan panel", x: panelX, y: 12 * u, width: s.width - panelX - 8 * u, height: 76 * u, fill: "#ecfdf5", radius: 4 * u }));
      const size = Math.min(s.width - panelX - 18 * u, 50 * u);
      const q = c.qr ? a.qr(panelX + (s.width - panelX - 8 * u - size) / 2, 20 * u, size) : null;
      if (q) push(els, q);
      els.push(T(s, { name: "Scan label", text: c.qr ? "Scan to save my contact" : b.tagline, x: panelX + 3 * u, y: 74 * u, width: s.width - panelX - 14 * u, align: "center", fontId: "manrope", fontSize: 3.4 * u, fontWeight: 700, color: "#065f46" }));
      return { background: { type: "linear", angle: 135, from: "#064e3b", to: "#022c22" }, elements: els };
    },
  },
  {
    id: "biz-vertical",
    name: "Vertical Mono",
    description: "Portrait card, monogram on top",
    category: "business",
    kind: "business",
    presetId: "card-business-vertical",
    swatch: ["#ffffff", "#111827"],
    ornaments: [],
    build: (s, c, a) => {
      const b = c.business;
      const u = s.width / 100;
      const els: BannerElement[] = [R(s, { name: "Top block", x: 0, y: 0, width: s.width, height: s.height * 0.42, fill: "#111827" })];
      els.push(T(s, { name: "Monogram", text: initials(b.name), x: 0, y: 16 * u, width: s.width, align: "center", fontId: "dm-serif", fontSize: 30 * u, fontWeight: 400, color: "#ffffff" }));
      els.push(T(s, { name: "Company", text: b.company, x: 6 * u, y: 52 * u, width: s.width - 12 * u, align: "center", fontId: "inter", fontSize: 4.6 * u, fontWeight: 600, color: "#e5e7eb", uppercase: true, letterSpacing: 0.6 * u }));
      els.push(T(s, { name: "Name", text: b.name, x: 6 * u, y: s.height * 0.47, width: s.width - 12 * u, align: "center", fontId: "dm-serif", fontSize: 9 * u, fontWeight: 400, color: "#111827" }));
      els.push(T(s, { name: "Title", text: b.title, x: 6 * u, y: s.height * 0.47 + 13 * u, width: s.width - 12 * u, align: "center", fontId: "inter", fontSize: 4.4 * u, fontWeight: 500, color: "#6b7280" }));
      els.push(T(s, { name: "Contact", text: contactLines(b).join("\n"), x: 6 * u, y: s.height * 0.62, width: s.width - 12 * u, align: "center", fontId: "inter", fontSize: 4.2 * u, fontWeight: 400, color: "#374151", lineHeight: 1.6 }));
      push(els, c.qr ? a.qr(s.width / 2 - 13 * u, s.height - 33 * u, 26 * u) : null);
      return { background: { type: "solid", color: "#ffffff" }, elements: els };
    },
  },
];

/* -------------------------------- Invitations -------------------------------- */

const FULL = { x: 0, y: 0, w: 1, h: 1 };
const GOLD = "#d4af37";

export const signatureEvents: CardTemplate[] = [
  {
    id: "nikkah-emerald",
    name: "Nikkah Emerald",
    description: "Bismillah, gold mihrab arch and star lattice",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#0b4a3a", GOLD],
    ornaments: [
      { kind: "stars", color: GOLD, ...FULL, opacity: 0.08, name: "Star lattice" },
      { kind: "arch", color: GOLD, x: 0.07, y: 0.045, w: 0.86, h: 0.91, name: "Mihrab arch" },
    ],
    build: invitation({ background: { type: "radial", from: "#0e5c48", to: "#03231b" }, ink: "#f7f1de", accent: GOLD, muted: "#cfe3d8", serif: "cormorant", script: "great-vibes", top: { text: BISMILLAH, font: "amiri" }, names: "script", headline: "caps", box: { x: 0.16, y: 0.2, w: 0.68, h: 0.72 }, qrPanel: true }),
  },
  {
    id: "nikkah-ivory",
    name: "Nikkah Ivory",
    description: "Urdu دعوتِ نکاح, maroon and gold",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#fbf7ef", "#7f1d1d"],
    ornaments: [
      { kind: "stars", color: "#7f1d1d", ...FULL, opacity: 0.06, name: "Star lattice" },
      { kind: "arch", color: "#7f1d1d", x: 0.07, y: 0.045, w: 0.86, h: 0.91, name: "Mihrab arch" },
    ],
    build: invitation({ background: { type: "solid", color: "#fbf7ef" }, ink: "#3b0d0d", accent: "#7f1d1d", muted: "#7c5a4a", serif: "cormorant", script: "great-vibes", top: { text: "دعوتِ نکاح", font: "nastaliq", scale: 1.15 }, names: "serif", headline: "caps", box: { x: 0.16, y: 0.19, w: 0.68, h: 0.74 } }),
  },
  {
    id: "royal-shaadi",
    name: "Royal Shaadi",
    description: "Maroon velvet, gold frame and mandala",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#7a0f1f", GOLD],
    defaults: { headline: "Wedding Invitation", intro: "With the blessings of the Almighty" },
    ornaments: [
      { kind: "frame", color: GOLD, ...FULL, name: "Royal frame" },
      { kind: "mandala", color: GOLD, color2: "#f3d98b", x: 0.36, y: 0.045, w: 0.28, h: 0.2, opacity: 0.9, name: "Mandala" },
    ],
    build: invitation({ background: { type: "radial", from: "#8e1426", to: "#3a0610" }, ink: "#fdf3dc", accent: "#f0cf72", muted: "#f2d6c9", serif: "cormorant", script: "great-vibes", names: "script", headline: "caps", box: { x: 0.13, y: 0.25, w: 0.74, h: 0.68 }, qrPanel: true }),
  },
  {
    id: "floral-blush",
    name: "Floral Blush",
    description: "Soft pink, botanical corners, script names",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#fce7ec", "#9d4b5c"],
    defaults: { headline: "Wedding Celebration" },
    ornaments: [{ kind: "florals", color: "#7c9a7e", color2: "#e8a3b4", ...FULL, name: "Floral corners" }],
    build: invitation({ background: { type: "linear", angle: 180, from: "#fff6f8", to: "#fbe3ea" }, ink: "#4a2730", accent: "#9d4b5c", muted: "#8a6a72", serif: "cormorant", script: "great-vibes", names: "script", headline: "caps", box: { x: 0.14, y: 0.16, w: 0.72, h: 0.7 } }),
  },
  {
    id: "mehndi-marigold",
    name: "Mehndi Marigold",
    description: "Marigold and henna green with a mandala",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#fde68a", "#166534"],
    defaults: { headline: "Mehndi Night", intro: "Join us for an evening of colour and dholki", time: "8:00 PM onwards" },
    ornaments: [
      { kind: "mandala", color: "#15803d", color2: "#f59e0b", x: 0.2, y: -0.08, w: 0.6, h: 0.43, opacity: 0.28, name: "Mandala" },
      { kind: "florals", color: "#15803d", color2: "#f97316", ...FULL, name: "Marigold corners" },
    ],
    build: invitation({ background: { type: "linear", angle: 160, from: "#fff7d6", to: "#fde68a" }, ink: "#14532d", accent: "#c2410c", muted: "#3f6212", serif: "cormorant", script: "great-vibes", headline: "script", names: "serif", box: { x: 0.14, y: 0.17, w: 0.72, h: 0.7 } }),
  },
  {
    id: "walima-navy",
    name: "Walima Navy",
    description: "Midnight navy, gold divider, refined serif",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#0f1e3d", GOLD],
    defaults: { headline: "Walima Reception", intro: "The families request the pleasure of your company" },
    ornaments: [{ kind: "frame", color: "#b8975a", ...FULL, opacity: 0.85, name: "Frame" }],
    build: invitation({ background: { type: "linear", angle: 180, from: "#13254a", to: "#0a1530" }, ink: "#f5efe0", accent: "#d6b46a", muted: "#b9c3d8", serif: "cormorant", script: "great-vibes", top: { text: BISMILLAH, font: "amiri", scale: 0.85 }, names: "script", headline: "caps", box: { x: 0.14, y: 0.11, w: 0.72, h: 0.8 }, qrPanel: true }),
  },
  {
    id: "modern-minimal-wedding",
    name: "Modern Minimal",
    description: "White space, black serif, hairlines",
    category: "wedding",
    kind: "event",
    presetId: "card-invite-a5",
    swatch: ["#ffffff", "#111111"],
    defaults: { headline: "Are getting married" },
    ornaments: [],
    build: invitation({ background: { type: "solid", color: "#ffffff" }, ink: "#111111", accent: "#111111", muted: "#6b6b6b", serif: "cormorant", script: "cormorant", names: "serif", headline: "caps", box: { x: 0.12, y: 0.1, w: 0.76, h: 0.8 } }),
  },
  {
    id: "save-the-date",
    name: "Save the Date",
    description: "Big date, terracotta script",
    category: "wedding",
    kind: "event",
    presetId: "card-4x6",
    swatch: ["#fbf3ea", "#b4532a"],
    defaults: { headline: "Save the Date", intro: "", familyA: "", familyB: "", message: "Formal invitation to follow", rsvp: "" },
    ornaments: [],
    build: invitation({ background: { type: "solid", color: "#fbf3ea" }, ink: "#3d2418", accent: "#b4532a", muted: "#8a6a58", serif: "cormorant", script: "great-vibes", headline: "script", names: "serif", box: { x: 0.1, y: 0.07, w: 0.8, h: 0.86 }, bigDate: true, divider: false }),
  },
  {
    id: "nikkah-digital",
    name: "Nikkah for WhatsApp",
    description: "Phone-sized digital invite, emerald and gold",
    category: "wedding",
    kind: "event",
    presetId: "card-digital",
    swatch: ["#064e3b", GOLD],
    ornaments: [
      { kind: "stars", color: GOLD, ...FULL, opacity: 0.07, name: "Star lattice" },
      { kind: "arch", color: GOLD, x: 0.06, y: 0.05, w: 0.88, h: 0.9, name: "Mihrab arch" },
    ],
    build: invitation({ background: { type: "linear", angle: 180, from: "#0b5a45", to: "#032a20" }, ink: "#f7f1de", accent: GOLD, muted: "#cfe3d8", serif: "cormorant", script: "great-vibes", top: { text: BISMILLAH, font: "amiri" }, names: "script", headline: "caps", box: { x: 0.14, y: 0.2, w: 0.72, h: 0.72 }, qrPanel: true }),
  },
  {
    id: "eid-mubarak",
    name: "Eid Mubarak",
    description: "Crescent, hanging lanterns, عيد مبارك",
    category: "islamic",
    kind: "event",
    presetId: "card-invite-square",
    swatch: ["#1e1b4b", "#fbbf24"],
    defaults: { headline: "Eid Mubarak", intro: "", hostA: "The Siddiqui Family", hostB: "", familyA: "", familyB: "", date: "", time: "", venue: "", address: "", rsvp: "", message: "May this Eid bring peace, happiness and countless blessings to you and your loved ones." },
    ornaments: [
      { kind: "lanterns", color: "#fbbf24", color2: "#fde68a", x: 0.05, y: 0, w: 0.9, h: 0.38, name: "Lanterns" },
      { kind: "crescent", color: "#fbbf24", x: 0.74, y: 0.06, w: 0.2, h: 0.2, name: "Crescent" },
      { kind: "stars", color: "#fbbf24", ...FULL, opacity: 0.05, name: "Star lattice" },
    ],
    build: invitation({ background: { type: "linear", angle: 160, from: "#312e81", to: "#0f0b2e" }, ink: "#fef3c7", accent: "#fbbf24", muted: "#c7d2fe", serif: "cormorant", script: "great-vibes", top: { text: "عيد مبارك", font: "amiri", scale: 1.4 }, headline: "script", names: "serif", box: { x: 0.12, y: 0.3, w: 0.76, h: 0.64 } }),
  },
  {
    id: "ramadan-iftar",
    name: "Iftar Invitation",
    description: "Teal night, lanterns and crescent",
    category: "islamic",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#134e4a", "#fcd34d"],
    defaults: { headline: "Iftar Dinner", intro: "You are warmly invited to break your fast with us", hostA: "The Malik Family", hostB: "", familyA: "", familyB: "", time: "At Maghrib", message: "Ramadan Kareem" },
    ornaments: [
      { kind: "lanterns", color: "#fcd34d", color2: "#fef3c7", x: 0.1, y: 0, w: 0.8, h: 0.3, name: "Lanterns" },
      { kind: "crescent", color: "#fcd34d", x: 0.06, y: 0.05, w: 0.16, h: 0.12, name: "Crescent" },
    ],
    build: invitation({ background: { type: "radial", from: "#115e59", to: "#042f2e" }, ink: "#f0fdfa", accent: "#fcd34d", muted: "#99f6e4", serif: "cormorant", script: "great-vibes", top: { text: "رمضان كريم", font: "amiri", scale: 1.1 }, headline: "script", names: "serif", box: { x: 0.12, y: 0.28, w: 0.76, h: 0.66 }, qrPanel: true }),
  },
  {
    id: "birthday-confetti",
    name: "Birthday Confetti",
    description: "Playful confetti, big friendly type",
    category: "birthday",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#fff7ed", "#ec4899"],
    defaults: { headline: "Birthday Party", intro: "You're invited to celebrate", hostA: "Ayesha turns 30", hostB: "", familyA: "", familyB: "", time: "7:00 PM", message: "Food, music and lots of cake!", rsvp: "RSVP · +92 300 1234567" },
    ornaments: [{ kind: "confetti", color: "#ec4899", palette: ["#ec4899", "#f59e0b", "#10b981", "#6366f1", "#06b6d4"], ...FULL, name: "Confetti" }],
    build: invitation({ background: { type: "solid", color: "#fff7ed" }, ink: "#1f2937", accent: "#db2777", muted: "#6b7280", serif: "space-grotesk", script: "great-vibes", headline: "script", names: "serif", box: { x: 0.12, y: 0.12, w: 0.76, h: 0.78 } }),
  },
  {
    id: "baby-shower",
    name: "Baby Shower",
    description: "Powder blue and lemon, soft florals",
    category: "celebration",
    kind: "event",
    presetId: "card-invite-5x7",
    swatch: ["#e0f2fe", "#f59e0b"],
    defaults: { headline: "Baby Shower", intro: "Oh baby! Join us to celebrate", hostA: "Sara & Ali", hostB: "", familyA: "", familyB: "", time: "4:00 PM", message: "Little feet, big love." },
    ornaments: [{ kind: "florals", color: "#7dd3fc", color2: "#fde047", ...FULL, name: "Soft florals" }],
    build: invitation({ background: { type: "linear", angle: 180, from: "#f0f9ff", to: "#e0f2fe" }, ink: "#0c4a6e", accent: "#0284c7", muted: "#64748b", serif: "manrope", script: "great-vibes", headline: "script", names: "serif", box: { x: 0.14, y: 0.15, w: 0.72, h: 0.72 } }),
  },
  {
    id: "thank-you",
    name: "Thank You",
    description: "Elegant script note with botanicals",
    category: "celebration",
    kind: "event",
    presetId: "card-invite-square",
    swatch: ["#f7f3ee", "#6b7d5c"],
    defaults: { headline: "Thank You", intro: "", hostA: "Ayesha & Hamza", hostB: "", familyA: "", familyB: "", date: "", time: "", venue: "", address: "", rsvp: "", message: "for celebrating with us and making our day unforgettable." },
    ornaments: [{ kind: "florals", color: "#6b7d5c", color2: "#d6b8a8", ...FULL, name: "Botanicals" }],
    build: invitation({ background: { type: "solid", color: "#f7f3ee" }, ink: "#3f3a33", accent: "#6b7d5c", muted: "#7c7368", serif: "cormorant", script: "great-vibes", headline: "script", names: "serif", box: { x: 0.14, y: 0.14, w: 0.72, h: 0.72 } }),
  },
];
