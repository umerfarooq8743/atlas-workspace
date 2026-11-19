import type { FontId } from "@/config/fonts";
import type { BannerBackground, BannerElement } from "@/features/banners/schemas/banner";
import { formatEventDate, type CertificateContent } from "../domain/content";
import type { OrnamentSpec } from "../domain/ornaments";
import { countLines, E, L, R, T, type BuildAssets, type CardTemplate, type Size } from "./engine";
import { curatedPairs } from "./palettes";

/*
 * Certificate family: 10 professional layouts × 8 palettes, curated to 48.
 * Generic styles only — every organisation adds its own name and logo; no
 * third-party brands are imitated. Each certificate has a logo slot, two
 * signatures, a date, a certificate ID and a verification QR.
 */

interface CertPalette {
  id: string;
  name: string;
  paper: BannerBackground;
  deep: BannerBackground;
  ink: string;
  inkOnDark: string;
  accent: string;
  muted: string;
  metal: string;
  panel: string;
  ribbon: string;
  swatch: [string, string];
}

const lin = (from: string, to: string, angle = 135): BannerBackground => ({ type: "linear", angle, from, to });

const PALETTES: CertPalette[] = [
  { id: "navy-gold", name: "Navy Gold", paper: lin("#fffdf7", "#f6efe0"), deep: lin("#14254a", "#0a1530"), ink: "#14254a", inkOnDark: "#f8f3e6", accent: "#b8862f", muted: "#5b6478", metal: "#c9a35a", panel: "#14254a", ribbon: "#14254a", swatch: ["#14254a", "#c9a35a"] },
  { id: "emerald-gold", name: "Emerald Gold", paper: lin("#fffdf6", "#f1f5ec"), deep: lin("#0e5c48", "#03231b"), ink: "#0b3d30", inkOnDark: "#f7f1de", accent: "#a8842f", muted: "#55705f", metal: "#c9a35a", panel: "#0b4a3a", ribbon: "#0b4a3a", swatch: ["#0b4a3a", "#c9a35a"] },
  { id: "burgundy", name: "Burgundy", paper: lin("#fffaf6", "#f7ece6"), deep: lin("#5c0f1f", "#2d0710"), ink: "#4c0d1a", inkOnDark: "#fbf1e6", accent: "#a8842f", muted: "#7a5a60", metal: "#c9a35a", panel: "#6b1022", ribbon: "#7f1d2d", swatch: ["#6b1022", "#c9a35a"] },
  { id: "classic-black", name: "Classic Black", paper: lin("#ffffff", "#f4f4f2"), deep: lin("#1c1c1c", "#050505"), ink: "#111111", inkOnDark: "#f5f5f5", accent: "#8a6d2f", muted: "#5f5f5f", metal: "#b8975a", panel: "#111111", ribbon: "#111111", swatch: ["#111111", "#b8975a"] },
  { id: "royal-blue", name: "Royal Blue", paper: lin("#ffffff", "#eef3ff"), deep: lin("#1e3a8a", "#0b1d4f"), ink: "#132a63", inkOnDark: "#eef3ff", accent: "#1d4ed8", muted: "#4b5a7a", metal: "#9aa6c4", panel: "#1d4ed8", ribbon: "#1d4ed8", swatch: ["#1d4ed8", "#e0e7ff"] },
  { id: "teal-modern", name: "Teal Modern", paper: lin("#ffffff", "#ecfbf8"), deep: lin("#0f766e", "#053b37"), ink: "#0b3b37", inkOnDark: "#ecfdf5", accent: "#0d9488", muted: "#4b6b67", metal: "#5eead4", panel: "#0f766e", ribbon: "#0f766e", swatch: ["#0f766e", "#99f6e4"] },
  { id: "purple-tech", name: "Purple Tech", paper: lin("#ffffff", "#f5f1ff"), deep: lin("#3b0764", "#140226"), ink: "#2e1065", inkOnDark: "#f5f3ff", accent: "#7c3aed", muted: "#5b4b7a", metal: "#c4b5fd", panel: "#6d28d9", ribbon: "#6d28d9", swatch: ["#6d28d9", "#ddd6fe"] },
  { id: "charcoal-orange", name: "Charcoal Orange", paper: lin("#ffffff", "#fff7ed"), deep: lin("#27272a", "#09090b"), ink: "#18181b", inkOnDark: "#fafafa", accent: "#ea580c", muted: "#57534e", metal: "#fb923c", panel: "#27272a", ribbon: "#ea580c", swatch: ["#27272a", "#ea580c"] },
];

type Align = "center" | "left";

interface CertLayout {
  id: string;
  name: string;
  dark: boolean;
  align: Align;
  /** Text column (fractions of width) and stack area (fractions of height). */
  column: { x: number; w: number };
  stack: { top: number; bottom: number };
  title: "serif-caps" | "sans-caps" | "label" | "ribbon";
  serif: FontId;
  sans: FontId;
  recipientFont: FontId;
  logo: { x: number; y: number; size: number } | null;
  qr: { x: number; y: number; size: number };
  signatures: { y: number; xs: [number, number]; w: number };
  ornaments: (p: CertPalette, seed: number) => OrnamentSpec[];
  /** Coloured side panel (course style), as a fraction of width from the right. */
  panel?: number;
  /** Baseline of the date · issuer · ID line; framed layouts keep it inside the border. */
  detailsY?: number;
}

const FULL = { x: 0, y: 0, w: 1, h: 1 };

const LAYOUTS: CertLayout[] = [
  {
    id: "guilloche",
    detailsY: 0.872,
    name: "Heritage",
    dark: false,
    align: "center",
    column: { x: 0.14, w: 0.72 },
    stack: { top: 0.15, bottom: 0.66 },
    title: "serif-caps",
    serif: "cormorant",
    sans: "inter",
    recipientFont: "great-vibes",
    logo: { x: 0.46, y: 0.085, size: 0.08 },
    qr: { x: 0.85, y: 0.715, size: 0.075 },
    signatures: { y: 0.725, xs: [0.17, 0.62], w: 0.21 },
    ornaments: (p) => [
      { kind: "guilloche", color: p.metal, color2: p.accent, ...FULL, name: "Guilloché border" },
      { kind: "seal", color: p.metal, color2: p.ribbon, x: 0.45, y: 0.66, w: 0.1, h: 0.19, name: "Seal" },
    ],
  },
  {
    id: "laurel",
    detailsY: 0.872,
    name: "Laurel Honour",
    dark: false,
    align: "center",
    column: { x: 0.15, w: 0.7 },
    stack: { top: 0.14, bottom: 0.64 },
    title: "serif-caps",
    serif: "playfair",
    sans: "inter",
    recipientFont: "great-vibes",
    logo: null,
    qr: { x: 0.855, y: 0.72, size: 0.07 },
    signatures: { y: 0.725, xs: [0.16, 0.63], w: 0.21 },
    ornaments: (p) => [
      { kind: "ornate", color: p.metal, ...FULL, name: "Ornate frame" },
      { kind: "laurel", color: p.metal, x: 0.41, y: 0.62, w: 0.18, h: 0.25, name: "Laurel" },
      { kind: "seal", color: p.metal, color2: p.ribbon, x: 0.46, y: 0.655, w: 0.08, h: 0.16, name: "Seal" },
    ],
  },
  {
    id: "bands",
    name: "Corporate Bands",
    dark: false,
    align: "left",
    column: { x: 0.27, w: 0.52 },
    stack: { top: 0.13, bottom: 0.72 },
    title: "sans-caps",
    serif: "playfair",
    sans: "manrope",
    recipientFont: "playfair",
    logo: { x: 0.82, y: 0.08, size: 0.1 },
    qr: { x: 0.85, y: 0.78, size: 0.08 },
    signatures: { y: 0.8, xs: [0.27, 0.53], w: 0.2 },
    ornaments: (p) => [
      { kind: "techBands", color: p.panel, color2: p.accent, ...FULL, name: "Colour bands" },
      { kind: "badge", color: p.accent, color2: "#ffffff", x: 0.8, y: 0.34, w: 0.14, h: 0.2, name: "Badge" },
    ],
  },
  {
    id: "circuit",
    name: "Tech Certification",
    dark: true,
    align: "left",
    column: { x: 0.08, w: 0.56 },
    stack: { top: 0.13, bottom: 0.72 },
    title: "label",
    serif: "space-grotesk",
    sans: "space-grotesk",
    recipientFont: "space-grotesk",
    logo: { x: 0.08, y: 0.07, size: 0.07 },
    qr: { x: 0.86, y: 0.78, size: 0.08 },
    signatures: { y: 0.8, xs: [0.08, 0.34], w: 0.2 },
    ornaments: (p, seed) => [
      { kind: "circuit", color: p.metal, ...FULL, seed, opacity: 0.8, name: "Circuit traces" },
      { kind: "badge", color: p.accent, color2: "#ffffff", x: 0.7, y: 0.2, w: 0.2, h: 0.32, name: "Badge" },
    ],
  },
  {
    id: "minimal",
    name: "Minimal",
    dark: false,
    align: "center",
    column: { x: 0.15, w: 0.7 },
    stack: { top: 0.14, bottom: 0.7 },
    title: "sans-caps",
    serif: "instrument",
    sans: "inter",
    recipientFont: "instrument",
    logo: { x: 0.465, y: 0.06, size: 0.07 },
    qr: { x: 0.87, y: 0.8, size: 0.065 },
    signatures: { y: 0.78, xs: [0.17, 0.62], w: 0.21 },
    ornaments: (p) => [
      { kind: "dotGrid", color: p.muted, ...FULL, opacity: 0.12, name: "Dot texture" },
      { kind: "frame", color: p.ink, ...FULL, opacity: 0.8, name: "Thin frame" },
    ],
  },
  {
    id: "academic",
    detailsY: 0.872,
    name: "Academic",
    dark: false,
    align: "center",
    column: { x: 0.16, w: 0.68 },
    stack: { top: 0.15, bottom: 0.66 },
    title: "serif-caps",
    serif: "source-serif",
    sans: "source-serif",
    recipientFont: "cormorant",
    logo: { x: 0.46, y: 0.08, size: 0.08 },
    qr: { x: 0.855, y: 0.72, size: 0.07 },
    signatures: { y: 0.725, xs: [0.36, 0.62], w: 0.2 },
    ornaments: (p) => [
      { kind: "guilloche", color: p.accent, color2: p.metal, ...FULL, opacity: 0.85, name: "Guilloché border" },
      { kind: "seal", color: p.metal, color2: p.ribbon, x: 0.13, y: 0.64, w: 0.11, h: 0.21, name: "Seal" },
    ],
  },
  {
    id: "gold-award",
    detailsY: 0.872,
    name: "Gold Award",
    dark: true,
    align: "center",
    column: { x: 0.15, w: 0.7 },
    stack: { top: 0.21, bottom: 0.66 },
    title: "serif-caps",
    serif: "cormorant",
    sans: "inter",
    recipientFont: "great-vibes",
    logo: null,
    qr: { x: 0.855, y: 0.72, size: 0.07 },
    signatures: { y: 0.725, xs: [0.16, 0.63], w: 0.21 },
    ornaments: (p) => [
      { kind: "ornate", color: p.metal, ...FULL, name: "Gold frame" },
      { kind: "laurel", color: p.metal, x: 0.43, y: 0.05, w: 0.14, h: 0.17, name: "Laurel crest" },
      { kind: "seal", color: p.metal, color2: p.ribbon, x: 0.46, y: 0.665, w: 0.08, h: 0.16, name: "Seal" },
    ],
  },
  {
    id: "geo",
    name: "Geometric",
    dark: false,
    align: "center",
    column: { x: 0.15, w: 0.7 },
    stack: { top: 0.14, bottom: 0.7 },
    title: "sans-caps",
    serif: "dm-serif",
    sans: "manrope",
    recipientFont: "dm-serif",
    logo: { x: 0.465, y: 0.06, size: 0.07 },
    qr: { x: 0.85, y: 0.72, size: 0.075 },
    signatures: { y: 0.78, xs: [0.17, 0.62], w: 0.21 },
    ornaments: (p) => [{ kind: "cornerGeo", color: p.panel, color2: p.accent, ...FULL, name: "Corner shapes" }],
  },
  {
    id: "ribbon",
    detailsY: 0.872,
    name: "Ribbon Banner",
    dark: false,
    align: "center",
    column: { x: 0.15, w: 0.7 },
    stack: { top: 0.26, bottom: 0.66 },
    title: "ribbon",
    serif: "playfair",
    sans: "inter",
    recipientFont: "great-vibes",
    logo: { x: 0.465, y: 0.04, size: 0.065 },
    qr: { x: 0.855, y: 0.72, size: 0.07 },
    signatures: { y: 0.725, xs: [0.16, 0.63], w: 0.21 },
    ornaments: (p) => [
      { kind: "frame", color: p.metal, ...FULL, name: "Frame" },
      { kind: "ribbon", color: p.ribbon, color2: "#000000", x: 0.22, y: 0.12, w: 0.56, h: 0.12, name: "Title ribbon" },
      { kind: "seal", color: p.metal, color2: p.ribbon, x: 0.46, y: 0.665, w: 0.08, h: 0.16, name: "Seal" },
    ],
  },
  {
    id: "course",
    name: "Course Completion",
    dark: false,
    align: "left",
    column: { x: 0.07, w: 0.56 },
    stack: { top: 0.15, bottom: 0.7 },
    title: "label",
    serif: "manrope",
    sans: "manrope",
    recipientFont: "manrope",
    logo: { x: 0.785, y: 0.12, size: 0.1 },
    qr: { x: 0.79, y: 0.72, size: 0.09 },
    signatures: { y: 0.79, xs: [0.07, 0.33], w: 0.21 },
    panel: 0.3,
    ornaments: (p) => [{ kind: "badge", color: "#ffffff", color2: p.panel, x: 0.76, y: 0.34, w: 0.18, h: 0.28, name: "Badge" }],
  },
];

interface Occasion {
  id: string;
  label: string;
  prefill: Partial<CertificateContent>;
}

const OCCASIONS: Occasion[] = [
  { id: "completion", label: "Course Completion", prefill: { title: "Certificate", subtitle: "of Completion", reason: "for successfully completing the course" } },
  { id: "achievement", label: "Achievement", prefill: { title: "Certificate", subtitle: "of Achievement", reason: "in recognition of outstanding achievement in", achievement: "Quarterly Sales Leadership", description: "Exceeding targets by 140% and mentoring three new team members." } },
  { id: "appreciation", label: "Appreciation", prefill: { title: "Certificate", subtitle: "of Appreciation", preamble: "With sincere gratitude, this is presented to", reason: "for dedicated service and contribution to", achievement: "Community Health Drive 2026", description: "Your time and care made a lasting difference." } },
  { id: "training", label: "Professional Training", prefill: { title: "Certificate", subtitle: "of Training", reason: "has completed the professional training programme", achievement: "Cloud Infrastructure Fundamentals", description: "24 hours of instructor-led training with hands-on labs and a final assessment." } },
  { id: "excellence", label: "Excellence Award", prefill: { title: "Award", subtitle: "of Excellence", preamble: "This award is presented to", reason: "for excellence in", achievement: "Customer Experience", description: "Recognised by peers and leadership for exceptional service." } },
  { id: "internship", label: "Internship", prefill: { title: "Certificate", subtitle: "of Internship", reason: "has successfully completed an internship in", achievement: "Software Engineering (June – August 2026)", description: "Contributed to production features, code reviews and testing." } },
  { id: "employee", label: "Employee of the Month", prefill: { title: "Employee", subtitle: "of the Month", preamble: "Congratulations to", reason: "for outstanding performance in", achievement: "November 2026", description: "Thank you for raising the bar every single day." } },
  { id: "workshop", label: "Workshop", prefill: { title: "Certificate", subtitle: "of Participation", reason: "for participating in the workshop", achievement: "Design Thinking for Product Teams", description: "A one-day hands-on workshop held in Karachi." } },
  { id: "participation", label: "Participation", prefill: { title: "Certificate", subtitle: "of Participation", reason: "for taking part in", achievement: "National Coding Olympiad 2026", description: "" } },
];

/* ---------------------------------- Builder ---------------------------------- */

function buildCertificate(layout: CertLayout, p: CertPalette) {
  return (s: Size, content: { certificate: CertificateContent; qr: boolean }, assets: BuildAssets): { background: BannerBackground; elements: BannerElement[] } => {
    const c = content.certificate;
    const { width: W, height: H } = s;
    const u = W / 100;
    const ink = layout.dark ? p.inkOnDark : p.ink;
    const muted = layout.dark ? `${p.inkOnDark}b3` : p.muted;
    const els: BannerElement[] = [];
    if (layout.panel) els.push(R(s, { name: "Side panel", x: W * (1 - layout.panel), y: 0, width: W * layout.panel, height: H, fill: p.panel }));
    for (let i = 0; i < assets.ornamentCount; i++) {
      const o = assets.ornament(i);
      if (o) els.push(o);
    }
    if (layout.logo) {
      const sz = W * layout.logo.size;
      const logo = assets.photo(W * layout.logo.x, H * layout.logo.y, sz, sz, 0, "contain");
      if (logo) els.push(logo);
    }

    const col = { x: W * layout.column.x, w: W * layout.column.w };
    const align = layout.align;
    type Block = { h: number; make: (y: number) => BannerElement[] };
    const blocks: Block[] = [];
    const text = (value: string, p2: Partial<Parameters<typeof T>[1]>, gap: number, charW = 0.52) => {
      if (!value.trim()) return;
      const fs = p2.fontSize ?? 2 * u;
      const lh = p2.lineHeight ?? 1.3;
      const rows = countLines(assets, value, { fontId: p2.fontId ?? layout.sans, fontSize: fs, fontWeight: p2.fontWeight ?? 500, italic: p2.italic, uppercase: p2.uppercase, letterSpacing: p2.letterSpacing }, col.w, p2.uppercase ? 0.68 : charW);
      blocks.push({ h: rows * fs * lh + gap, make: (y) => [T(s, { text: value, x: col.x, y, width: col.w, align, fontId: layout.sans, color: ink, fontWeight: 500, lineHeight: lh, ...p2 })] });
    };

    // Title.
    if (layout.title === "ribbon") {
      els.push(T(s, { name: "Title", text: `${c.title} ${c.subtitle}`.trim(), x: W * 0.26, y: H * 0.145, width: W * 0.48, align: "center", fontId: layout.serif, fontSize: 2.6 * u, fontWeight: 700, color: "#ffffff", uppercase: true, letterSpacing: 0.4 * u }));
    } else if (layout.title === "label") {
      text(`${c.title} ${c.subtitle}`.trim(), { name: "Title", fontSize: 1.6 * u, fontWeight: 700, uppercase: true, letterSpacing: 0.35 * u, color: p.accent }, 2.2 * u);
    } else {
      text(c.title, { name: "Title", fontId: layout.title === "serif-caps" ? layout.serif : layout.sans, fontSize: 5.2 * u, fontWeight: layout.title === "serif-caps" ? 600 : 800, uppercase: true, letterSpacing: 0.55 * u, color: ink, lineHeight: 1.05 }, 0.6 * u);
      text(c.subtitle, { name: "Subtitle", fontSize: 1.7 * u, fontWeight: 600, uppercase: true, letterSpacing: 0.5 * u, color: p.accent }, 2.2 * u);
    }
    text(c.preamble, { name: "Preamble", fontId: layout.serif, fontSize: 1.6 * u, italic: layout.align === "center", color: muted }, 0.9 * u);
    // Recipient, with a rule under it.
    const rSize = layout.recipientFont === "great-vibes" ? 6.2 * u : 4.4 * u;
    if (c.recipient.trim()) {
      blocks.push({
        h: rSize * 1.2 + 1.8 * u,
        make: (y) => {
          const rule = align === "center" ? { x: W / 2 - col.w * 0.32, w: col.w * 0.64 } : { x: col.x, w: col.w * 0.7 };
          return [
            T(s, { name: "Recipient", text: c.recipient, x: col.x, y, width: col.w, align, fontId: layout.recipientFont, fontSize: rSize, fontWeight: layout.recipientFont === "great-vibes" ? 400 : 700, color: layout.dark ? p.metal : p.ink, lineHeight: 1.15 }),
            L(s, { name: "Recipient rule", x: rule.x, y: y + rSize * 1.2 + 0.4 * u, width: rule.w, stroke: p.metal, strokeWidth: Math.max(2, 0.12 * u) }),
          ];
        },
      });
    }
    text(c.reason, { name: "Reason", fontId: layout.serif, fontSize: 1.6 * u, color: muted }, 0.5 * u);
    text(c.achievement, { name: "Achievement", fontId: layout.serif === "cormorant" ? "cormorant" : layout.sans, fontSize: 2.6 * u, fontWeight: 700, color: ink }, 0.8 * u);
    text(c.description, { name: "Description", fontSize: 1.25 * u, color: muted, lineHeight: 1.5 }, 0);

    const top = H * layout.stack.top;
    const avail = H * (layout.stack.bottom - layout.stack.top);
    const total = blocks.reduce((a, b) => a + b.h, 0);
    const squeeze = total > avail ? avail / total : 1;
    let y = top + Math.max(0, (avail - total) / 2);
    for (const b of blocks) {
      const made = b.make(y);
      if (squeeze < 1)
        for (const el of made) {
          el.y = Math.round(y + (el.y - y) * squeeze);
          if (el.type === "text") el.fontSize = Math.max(10, Math.round(el.fontSize * squeeze));
        }
      els.push(...made);
      y += b.h * squeeze;
    }

    // Signatures: a script autograph over a line, printed name and title beneath.
    const sigs: Array<[string, string]> = [
      [c.signer1, c.signer1Title],
      [c.signer2, c.signer2Title],
    ];
    sigs.forEach(([name, role], i) => {
      if (!name.trim()) return;
      const x = W * layout.signatures.xs[i]!;
      const w = W * layout.signatures.w;
      const sy = H * layout.signatures.y;
      els.push(T(s, { name: `Signature ${i + 1}`, text: name, x, y: sy, width: w, align: "center", fontId: "great-vibes", fontSize: 3 * u, color: layout.dark ? p.inkOnDark : p.ink, opacity: 0.9, lineHeight: 1.1, fontWeight: 400 }));
      els.push(L(s, { name: `Signature line ${i + 1}`, x, y: sy + 3.7 * u, width: w, stroke: layout.dark ? p.metal : p.ink, strokeWidth: Math.max(2, 0.1 * u) }));
      els.push(T(s, { name: `Signer ${i + 1}`, text: name, x, y: sy + 4.3 * u, width: w, align: "center", fontId: layout.sans, fontSize: 1.25 * u, fontWeight: 700, color: ink }));
      els.push(T(s, { name: `Signer title ${i + 1}`, text: role, x, y: sy + 6 * u, width: w, align: "center", fontId: layout.sans, fontSize: 1.05 * u, fontWeight: 500, color: muted }));
    });

    // Date · issuer · certificate ID, and the verification QR.
    const meta = [formatEventDate(c.date).replace(/^\w+, /, ""), c.issuer, c.certificateId ? `ID ${c.certificateId}` : ""].filter((v) => v.trim()).join("   ·   ");
    els.push(T(s, { name: "Details", text: meta, x: layout.align === "center" ? W * 0.15 : col.x, y: H * (layout.detailsY ?? 0.925), width: layout.align === "center" ? W * 0.7 : col.w + W * 0.1, align: layout.align, fontId: layout.sans, fontSize: 1.05 * u, fontWeight: 600, color: muted, letterSpacing: 0.08 * u }));
    if (content.qr) {
      const qs = W * layout.qr.size;
      const q = assets.qr(W * layout.qr.x, H * layout.qr.y, qs);
      if (q) {
        if (layout.dark || layout.panel) els.push(R(s, { name: "QR panel", x: q.x - 0.6 * u, y: q.y - 0.6 * u, width: qs + 1.2 * u, height: qs + 1.2 * u, fill: "#ffffff", radius: 0.6 * u }));
        els.push(q);
        els.push(T(s, { name: "Verify label", text: "Scan to verify", x: q.x - 2 * u, y: q.y + qs + 0.9 * u, width: qs + 4 * u, align: "center", fontId: layout.sans, fontSize: 0.95 * u, fontWeight: 600, color: layout.panel ? "#ffffff" : muted }));
      }
    }
    if (layout.panel) els.push(E(s, { name: "Panel glow", x: W * (1 - layout.panel) - 6 * u, y: -8 * u, width: 22 * u, height: 22 * u, fill: "#ffffff", opacity: 0.06 }));
    return { background: layout.dark ? p.deep : p.paper, elements: els };
  };
}

export const CERTIFICATE_TEMPLATES: CardTemplate[] = curatedPairs(LAYOUTS.length, PALETTES.length, 48).map(([l, pi], i) => {
  const layout = LAYOUTS[l]!;
  const palette = PALETTES[pi]!;
  const occasion = OCCASIONS[i % OCCASIONS.length]!;
  const build = buildCertificate(layout, palette);
  return {
    id: `cert-${layout.id}-${palette.id}-${occasion.id}`,
    name: `${palette.name} ${layout.name}`,
    description: `${occasion.label} · ${layout.name.toLowerCase()} layout`,
    category: "certificate",
    subcategory: occasion.label,
    kind: "certificate",
    presetId: "card-cert-a4",
    sizes: ["card-cert-a4", "card-cert-letter"],
    swatch: palette.swatch,
    ornaments: layout.ornaments(palette, i * 5 + 2),
    photoSlot: layout.logo ? "logo" : undefined,
    prefill: { certificate: occasion.prefill },
    build: (s, c, a) => build(s, c, a),
  } satisfies CardTemplate;
});
