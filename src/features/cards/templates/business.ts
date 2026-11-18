import type { BannerElement } from "@/features/banners/schemas/banner";
import { initials, type CardContent } from "../domain/content";
import { E, L, push, R, T, type BuildAssets, type CardTemplate, type Size } from "./engine";
import { BUSINESS_PALETTES, curatedPairs, readableOn, type BusinessPalette } from "./palettes";

/*
 * Business card family: 12 professional layouts × 12 brand palettes,
 * curated to 60 designs. Every layout supports the scan-to-save vCard QR
 * and an optional company logo (falls back to a monogram).
 */

type Build = (s: Size, c: CardContent, a: BuildAssets, p: BusinessPalette) => BannerElement[];

const contact = (c: CardContent) => [c.business.phone, c.business.email, c.business.website, c.business.address].map((v) => v.trim()).filter(Boolean);
const role = (c: CardContent, sep = " · ") => [c.business.title, c.business.company].filter((v) => v.trim()).join(sep);

/** Logo if uploaded, otherwise a monogram disc. */
function mark(s: Size, c: CardContent, a: BuildAssets, x: number, y: number, size: number, fill: string, ink: string, font: BusinessPalette["display"]): BannerElement[] {
  const logo = a.photo(x, y, size, size, 0, "contain");
  if (logo) return [logo];
  return [E(s, { name: "Monogram disc", x, y, width: size, height: size, fill }), T(s, { name: "Monogram", text: initials(c.business.name), x, y: y + size * 0.27, width: size, align: "center", fontId: font, fontSize: size * 0.42, fontWeight: 700, color: ink })];
}

function qrWithLabel(s: Size, a: BuildAssets, c: CardContent, x: number, y: number, size: number, label: string, labelColor: string, font: BusinessPalette["font"], framed: boolean): BannerElement[] {
  if (!c.qr) return [];
  const q = a.qr(x, y, size);
  if (!q) return [];
  const u = s.height / 100;
  const out: BannerElement[] = [];
  if (framed) out.push(R(s, { name: "QR frame", x: x - 1.8 * u, y: y - 1.8 * u, width: size + 3.6 * u, height: size + 3.6 * u, fill: "#ffffff", radius: 1.6 * u }));
  out.push(q);
  out.push(T(s, { name: "QR label", text: label, x: x - 8 * u, y: y + size + 3.2 * u, width: size + 16 * u, align: "center", fontId: font, fontSize: 2.6 * u, fontWeight: 600, color: labelColor, letterSpacing: 0.35 * u, uppercase: true }));
  return out;
}

const LAYOUTS: Array<{ id: string; name: string; preset?: string; build: Build }> = [
  {
    id: "edge",
    name: "Edge",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [R(s, { name: "Accent edge", x: 0, y: 0, width: 1.4 * u, height: s.height, fill: p.accent })];
      els.push(T(s, { name: "Name", text: c.business.name, x: 9 * u, y: 15 * u, width: s.width * 0.56, fontId: p.display, fontSize: 12 * u, fontWeight: 600, color: p.ink }));
      els.push(T(s, { name: "Role", text: role(c), x: 9 * u, y: 31 * u, width: s.width * 0.6, fontId: p.font, fontSize: 4.2 * u, fontWeight: 500, color: p.accent, uppercase: true, letterSpacing: 0.45 * u }));
      els.push(L(s, { name: "Rule", x: 9 * u, y: 44 * u, width: 20 * u, stroke: p.accent, strokeWidth: Math.max(2, 0.5 * u) }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 9 * u, y: 53 * u, width: s.width * 0.6, fontId: p.font, fontSize: 4.4 * u, color: p.muted, lineHeight: 1.55, fontWeight: 400 }));
      els.push(...qrWithLabel(s, a, c, s.width - 36 * u, s.height - 44 * u, 27 * u, "Scan to save", p.accent, p.font, true));
      return els;
    },
  },
  {
    id: "panel",
    name: "Side Panel",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const pw = s.width * 0.34;
      const on = readableOn(p.panel);
      const els: BannerElement[] = [R(s, { name: "Panel", x: 0, y: 0, width: pw, height: s.height, fill: p.panel })];
      els.push(...mark(s, c, a, pw / 2 - 16 * u, 18 * u, 32 * u, on, p.panel, p.display));
      els.push(T(s, { name: "Company", text: c.business.company, x: 4 * u, y: 60 * u, width: pw - 8 * u, align: "center", fontId: p.font, fontSize: 4.4 * u, fontWeight: 700, color: on, uppercase: true, letterSpacing: 0.3 * u }));
      els.push(T(s, { name: "Tagline", text: c.business.tagline, x: 4 * u, y: 70 * u, width: pw - 8 * u, align: "center", fontId: p.font, fontSize: 3.3 * u, color: on, opacity: 0.8 }));
      const x = pw + 8 * u;
      const hasQr = c.qr;
      els.push(T(s, { name: "Name", text: c.business.name, x, y: 14 * u, width: s.width - x - 6 * u, fontId: p.display, fontSize: 9.5 * u, fontWeight: 700, color: p.ink }));
      els.push(T(s, { name: "Title", text: c.business.title, x, y: 28 * u, width: s.width - x - 6 * u, fontId: p.font, fontSize: 4.6 * u, fontWeight: 500, color: p.accent }));
      els.push(R(s, { name: "Accent bar", x, y: 40 * u, width: 12 * u, height: 1 * u, fill: p.accent }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x, y: 50 * u, width: s.width - x - (hasQr ? 34 * u : 6 * u), fontId: p.font, fontSize: 4.2 * u, color: p.muted, lineHeight: 1.6, fontWeight: 400 }));
      push(els, hasQr ? a.qr(s.width - 30 * u, s.height - 33 * u, 24 * u) : null);
      return els;
    },
  },
  {
    id: "paper",
    name: "Editorial",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [];
      const logo = a.photo(8 * u, 8 * u, 14 * u, 14 * u, 0, "contain");
      push(els, logo);
      els.push(T(s, { name: "Company", text: c.business.company, x: logo ? 25 * u : 8 * u, y: 11 * u, width: s.width * 0.5, fontId: p.font, fontSize: 3.6 * u, fontWeight: 700, color: p.ink, uppercase: true, letterSpacing: 0.5 * u }));
      push(els, c.qr ? a.qr(s.width - 28 * u, 8 * u, 20 * u) : null);
      els.push(T(s, { name: "Name", text: c.business.name, x: 8 * u, y: 50 * u, width: s.width * 0.82, fontId: p.display, fontSize: 14 * u, color: p.ink, lineHeight: 1, fontWeight: 500 }));
      els.push(T(s, { name: "Title", text: c.business.title, x: 8 * u, y: 68 * u, width: s.width * 0.6, fontId: p.font, fontSize: 4 * u, color: p.muted, fontWeight: 400 }));
      els.push(L(s, { name: "Rule", x: 8 * u, y: 79 * u, width: s.width - 16 * u, stroke: p.accent, strokeWidth: Math.max(1, 0.3 * u) }));
      els.push(T(s, { name: "Contact", text: contact(c).slice(0, 3).join("   ·   "), x: 8 * u, y: 84 * u, width: s.width - 16 * u, fontId: p.font, fontSize: 3.2 * u, color: p.muted, fontWeight: 400 }));
      return els;
    },
  },
  {
    id: "centre",
    name: "Centre Stage",
    build: (s, c, _a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [E(s, { name: "Glow", x: s.width * 0.62, y: -30 * u, width: 70 * u, height: 70 * u, fill: p.accent, opacity: 0.12 }), E(s, { name: "Glow 2", x: -20 * u, y: 70 * u, width: 50 * u, height: 50 * u, fill: p.accent, opacity: 0.08 })];
      els.push(T(s, { name: "Name", text: c.business.name, x: 6 * u, y: 22 * u, width: s.width - 12 * u, align: "center", fontId: p.display, fontSize: 12 * u, fontWeight: 700, color: p.ink }));
      els.push(T(s, { name: "Role", text: role(c, " @ "), x: 6 * u, y: 40 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 4.6 * u, fontWeight: 500, color: p.muted }));
      if (c.business.tagline.trim()) {
        els.push(R(s, { name: "Pill", x: s.width / 2 - 34 * u, y: 56 * u, width: 68 * u, height: 9 * u, fill: p.accent, radius: 4.5 * u, opacity: 0.18 }));
        els.push(T(s, { name: "Tagline", text: c.business.tagline, x: s.width / 2 - 34 * u, y: 58.2 * u, width: 68 * u, align: "center", fontId: p.font, fontSize: 3.6 * u, fontWeight: 600, color: p.ink }));
      }
      els.push(T(s, { name: "Contact", text: contact(c).slice(0, 3).join("  ·  "), x: 6 * u, y: 80 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 3.5 * u, fontWeight: 500, color: p.ink }));
      return els;
    },
  },
  {
    id: "scan",
    name: "Scan Panel",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [];
      els.push(T(s, { name: "Name", text: c.business.name, x: 8 * u, y: 15 * u, width: s.width * 0.56, fontId: p.display, fontSize: 10 * u, fontWeight: 800, color: p.ink }));
      els.push(T(s, { name: "Role", text: [c.business.title, c.business.company].filter(Boolean).join("\n"), x: 8 * u, y: 30 * u, width: s.width * 0.56, fontId: p.font, fontSize: 4.5 * u, fontWeight: 500, color: p.accent, lineHeight: 1.35 }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 8 * u, y: 55 * u, width: s.width * 0.56, fontId: p.font, fontSize: 4.1 * u, fontWeight: 500, color: p.muted, lineHeight: 1.6 }));
      const px = s.width * 0.66;
      const panelW = s.width - px - 8 * u;
      els.push(R(s, { name: "Scan panel", x: px, y: 12 * u, width: panelW, height: 76 * u, fill: "#ffffff", radius: 4 * u }));
      const size = Math.min(panelW - 10 * u, 50 * u);
      const q = c.qr ? a.qr(px + (panelW - size) / 2, 19 * u, size) : null;
      if (q) els.push(q);
      else els.push(...mark(s, c, a, px + (panelW - size) / 2, 19 * u, size, p.accent, readableOn(p.accent), p.display));
      els.push(T(s, { name: "Scan label", text: q ? "Scan to save my contact" : c.business.tagline || c.business.company, x: px + 3 * u, y: 74 * u, width: panelW - 6 * u, align: "center", fontId: p.font, fontSize: 3.3 * u, fontWeight: 700, color: "#111827" }));
      return els;
    },
  },
  {
    id: "logo",
    name: "Logo Centre",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [...mark(s, c, a, s.width / 2 - 13 * u, 11 * u, 26 * u, p.accent, readableOn(p.accent), p.display)];
      els.push(T(s, { name: "Company", text: c.business.company, x: 6 * u, y: 41 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 4.4 * u, fontWeight: 700, color: p.accent, uppercase: true, letterSpacing: 0.6 * u }));
      els.push(T(s, { name: "Name", text: c.business.name, x: 6 * u, y: 51 * u, width: s.width - 12 * u, align: "center", fontId: p.display, fontSize: 8.5 * u, fontWeight: 600, color: p.ink }));
      els.push(T(s, { name: "Title", text: c.business.title, x: 6 * u, y: 63 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 3.8 * u, color: p.muted, fontWeight: 400 }));
      els.push(L(s, { name: "Rule", x: s.width / 2 - 20 * u, y: 74 * u, width: 40 * u, stroke: p.accent, strokeWidth: Math.max(1, 0.3 * u) }));
      els.push(T(s, { name: "Contact", text: contact(c).slice(0, 3).join("  ·  "), x: 6 * u, y: 80 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 3.3 * u, color: p.muted, fontWeight: 500 }));
      return els;
    },
  },
  {
    id: "stripe",
    name: "Footer Stripe",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const on = readableOn(p.panel);
      const els: BannerElement[] = [R(s, { name: "Footer stripe", x: 0, y: s.height * 0.7, width: s.width, height: s.height * 0.3, fill: p.panel })];
      els.push(...mark(s, c, a, 8 * u, 13 * u, 22 * u, p.accent, readableOn(p.accent), p.display));
      els.push(T(s, { name: "Name", text: c.business.name, x: 36 * u, y: 13 * u, width: s.width - 44 * u, fontId: p.display, fontSize: 9.5 * u, fontWeight: 700, color: p.ink }));
      els.push(T(s, { name: "Role", text: role(c), x: 36 * u, y: 27 * u, width: s.width - 44 * u, fontId: p.font, fontSize: 4.2 * u, color: p.accent, fontWeight: 500 }));
      els.push(T(s, { name: "Tagline", text: c.business.tagline, x: 36 * u, y: 40 * u, width: s.width - 70 * u, fontId: p.font, fontSize: 3.6 * u, color: p.muted, italic: true, fontWeight: 400 }));
      els.push(T(s, { name: "Contact", text: contact(c).slice(0, 2).join("\n"), x: 8 * u, y: s.height * 0.75, width: s.width * 0.6, fontId: p.font, fontSize: 3.7 * u, color: on, lineHeight: 1.5, fontWeight: 500 }));
      const q = c.qr ? a.qr(s.width - 30 * u, 36 * u, 22 * u) : null;
      if (q) els.push(R(s, { name: "QR frame", x: q.x - 1.5 * u, y: q.y - 1.5 * u, width: q.width + 3 * u, height: q.height + 3 * u, fill: "#ffffff", radius: 1.5 * u }), q);
      return els;
    },
  },
  {
    id: "orb",
    name: "Orb",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const d = s.height * 1.15;
      const els: BannerElement[] = [E(s, { name: "Orb", x: s.width - d * 0.52, y: (s.height - d) / 2, width: d, height: d, fill: p.panel })];
      const logo = a.photo(s.width - d * 0.36, s.height / 2 - 14 * u, 28 * u, 28 * u, 0, "contain");
      if (logo) els.push(logo);
      else els.push(T(s, { name: "Initials", text: initials(c.business.name), x: s.width - d * 0.42, y: s.height / 2 - 11 * u, width: d * 0.36, align: "center", fontId: p.display, fontSize: 20 * u, fontWeight: 700, color: readableOn(p.panel) }));
      els.push(T(s, { name: "Name", text: c.business.name, x: 8 * u, y: 15 * u, width: s.width * 0.5, fontId: p.display, fontSize: 10 * u, fontWeight: 700, color: p.ink }));
      els.push(T(s, { name: "Role", text: role(c, "\n"), x: 8 * u, y: 30 * u, width: s.width * 0.5, fontId: p.font, fontSize: 4.2 * u, color: p.accent, lineHeight: 1.35, fontWeight: 500 }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 8 * u, y: 56 * u, width: s.width * 0.5, fontId: p.font, fontSize: 3.9 * u, color: p.muted, lineHeight: 1.55, fontWeight: 400 }));
      return els;
    },
  },
  {
    id: "grid",
    name: "Tech Grid",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [];
      for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) els.push(E(s, { name: "Dot", x: s.width * 0.6 + k * 7 * u, y: 12 * u + r * 7 * u, width: 1.4 * u, height: 1.4 * u, fill: p.accent, opacity: 0.25 + ((r + k) % 3) * 0.2 }));
      els.push(T(s, { name: "Prompt", text: `> ${c.business.company || "hello"}_`, x: 8 * u, y: 12 * u, width: s.width * 0.5, fontId: "jetbrains", fontSize: 3.6 * u, color: p.accent, fontWeight: 500 }));
      els.push(T(s, { name: "Name", text: c.business.name, x: 8 * u, y: 24 * u, width: s.width * 0.55, fontId: p.display, fontSize: 10 * u, fontWeight: 700, color: p.ink }));
      els.push(T(s, { name: "Title", text: c.business.title, x: 8 * u, y: 38 * u, width: s.width * 0.55, fontId: "jetbrains", fontSize: 3.8 * u, color: p.muted, fontWeight: 400 }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 8 * u, y: 56 * u, width: s.width * 0.56, fontId: "jetbrains", fontSize: 3.6 * u, color: p.ink, lineHeight: 1.6, fontWeight: 400 }));
      els.push(...qrWithLabel(s, a, c, s.width - 32 * u, s.height - 42 * u, 24 * u, "vCard", p.accent, "jetbrains", true));
      return els;
    },
  },
  {
    id: "classic",
    name: "Classic Border",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const els: BannerElement[] = [R(s, { name: "Border", x: 4 * u, y: 4 * u, width: s.width - 8 * u, height: s.height - 8 * u, fill: p.base, radius: 1 * u, border: { color: p.accent, width: Math.max(2, 0.4 * u) } }), R(s, { name: "Inner border", x: 6 * u, y: 6 * u, width: s.width - 12 * u, height: s.height - 12 * u, fill: p.base, border: { color: p.accent, width: Math.max(1, 0.15 * u) } })];
      els.push(...mark(s, c, a, s.width / 2 - 8 * u, 11 * u, 16 * u, p.accent, readableOn(p.accent), p.display));
      els.push(T(s, { name: "Name", text: c.business.name, x: 8 * u, y: 32 * u, width: s.width - 16 * u, align: "center", fontId: p.display, fontSize: 9 * u, fontWeight: 600, color: p.ink }));
      els.push(T(s, { name: "Role", text: role(c), x: 8 * u, y: 45 * u, width: s.width - 16 * u, align: "center", fontId: p.font, fontSize: 3.6 * u, color: p.accent, uppercase: true, letterSpacing: 0.4 * u, fontWeight: 600 }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 8 * u, y: 58 * u, width: s.width - 16 * u, align: "center", fontId: p.font, fontSize: 3.5 * u, color: p.muted, lineHeight: 1.5, fontWeight: 400 }));
      return els;
    },
  },
  {
    id: "split",
    name: "Split Block",
    build: (s, c, a, p) => {
      const u = s.height / 100;
      const on = readableOn(p.panel);
      const els: BannerElement[] = [R(s, { name: "Top block", x: 0, y: 0, width: s.width, height: s.height * 0.5, fill: p.panel })];
      els.push(T(s, { name: "Name", text: c.business.name, x: 8 * u, y: 14 * u, width: s.width * 0.7, fontId: p.display, fontSize: 10 * u, fontWeight: 700, color: on }));
      els.push(T(s, { name: "Role", text: role(c), x: 8 * u, y: 31 * u, width: s.width * 0.7, fontId: p.font, fontSize: 4 * u, color: on, opacity: 0.85, fontWeight: 500 }));
      els.push(...mark(s, c, a, s.width - 26 * u, 12 * u, 18 * u, on, p.panel, p.display));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 8 * u, y: 58 * u, width: s.width * 0.6, fontId: p.font, fontSize: 3.8 * u, color: p.muted, lineHeight: 1.55, fontWeight: 400 }));
      push(els, c.qr ? a.qr(s.width - 30 * u, 58 * u, 24 * u) : null);
      return els;
    },
  },
  {
    id: "vertical",
    name: "Vertical",
    preset: "card-business-vertical",
    build: (s, c, a, p) => {
      const u = s.width / 100;
      const on = readableOn(p.panel);
      const els: BannerElement[] = [R(s, { name: "Top block", x: 0, y: 0, width: s.width, height: s.height * 0.42, fill: p.panel })];
      const logo = a.photo(s.width / 2 - 20 * u, 12 * u, 40 * u, 40 * u, 0, "contain");
      if (logo) els.push(logo);
      else els.push(T(s, { name: "Monogram", text: initials(c.business.name), x: 0, y: 16 * u, width: s.width, align: "center", fontId: p.display, fontSize: 30 * u, color: on, fontWeight: 600 }));
      els.push(T(s, { name: "Company", text: c.business.company, x: 6 * u, y: 54 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 4.6 * u, fontWeight: 600, color: on, uppercase: true, letterSpacing: 0.6 * u }));
      els.push(T(s, { name: "Name", text: c.business.name, x: 6 * u, y: s.height * 0.47, width: s.width - 12 * u, align: "center", fontId: p.display, fontSize: 9 * u, color: p.ink, fontWeight: 600 }));
      els.push(T(s, { name: "Title", text: c.business.title, x: 6 * u, y: s.height * 0.47 + 13 * u, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 4.4 * u, color: p.accent, fontWeight: 500 }));
      els.push(T(s, { name: "Contact", text: contact(c).join("\n"), x: 6 * u, y: s.height * 0.62, width: s.width - 12 * u, align: "center", fontId: p.font, fontSize: 4.1 * u, color: p.muted, lineHeight: 1.6, fontWeight: 400 }));
      push(els, c.qr ? a.qr(s.width / 2 - 13 * u, s.height - 33 * u, 26 * u) : null);
      return els;
    },
  },
];

export const BUSINESS_TEMPLATES: CardTemplate[] = curatedPairs(LAYOUTS.length, BUSINESS_PALETTES.length, 60).map(([l, pi]) => {
  const layout = LAYOUTS[l]!;
  const p = BUSINESS_PALETTES[pi]!;
  return {
    id: `biz-${layout.id}-${p.id}`,
    name: `${p.name} ${layout.name}`,
    description: `${layout.name} layout · ${p.name}`,
    category: "business",
    subcategory: layout.preset ? "Vertical" : "Landscape",
    kind: "business",
    presetId: layout.preset ?? (l % 3 === 2 ? "card-business-eu" : "card-business-us"),
    swatch: [p.base, p.accent],
    ornaments: [],
    photoSlot: "logo",
    build: (s, c, a) => ({ background: p.background, elements: layout.build(s, c, a, p) }),
  } satisfies CardTemplate;
});
