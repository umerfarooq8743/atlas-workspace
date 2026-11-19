import type { FontId } from "@/config/fonts";
import type { BannerBackground, BannerElement } from "@/features/banners/schemas/banner";
import { dateParts, formatEventDate, type PromoContent } from "../domain/content";
import type { OrnamentSpec } from "../domain/ornaments";
import { countLines, R, T, type BuildAssets, type CardCategory, type CardTemplate, type Size } from "./engine";
import { curatedPairs, readableOn } from "./palettes";

/*
 * Marketing posts and posters share one promo engine: 8 layouts × 8
 * palettes, pre-filled with realistic campaigns (sales, openings, events,
 * hiring…). Layout is computed from the canvas shape, so one design works
 * as a square post, portrait post, story, A4 flyer or large poster.
 */

interface PromoPalette {
  id: string;
  name: string;
  background: BannerBackground;
  ink: string;
  accent: string;
  muted: string;
  /** Sticker / button colour and a secondary for shapes. */
  pop: string;
  shape: string;
  dark: boolean;
  swatch: [string, string];
}

const lin = (from: string, to: string, angle = 150): BannerBackground => ({ type: "linear", angle, from, to });

const PALETTES: PromoPalette[] = [
  { id: "electric", name: "Electric", background: lin("#4f46e5", "#db2777"), ink: "#ffffff", accent: "#fde68a", muted: "#fbe7f3", pop: "#facc15", shape: "#f472b6", dark: true, swatch: ["#4f46e5", "#db2777"] },
  { id: "sunshine", name: "Sunshine", background: { type: "solid", color: "#ffd60a" }, ink: "#111111", accent: "#111111", muted: "#3f3a1a", pop: "#111111", shape: "#ffffff", dark: false, swatch: ["#ffd60a", "#111111"] },
  { id: "mint", name: "Fresh Mint", background: lin("#ecfdf5", "#d1fae5"), ink: "#064e3b", accent: "#059669", muted: "#3f6b5c", pop: "#f97316", shape: "#6ee7b7", dark: false, swatch: ["#d1fae5", "#059669"] },
  { id: "neon", name: "Midnight Neon", background: lin("#0b1120", "#1e1b4b"), ink: "#f8fafc", accent: "#22d3ee", muted: "#a5b4fc", pop: "#22d3ee", shape: "#6366f1", dark: true, swatch: ["#0b1120", "#22d3ee"] },
  { id: "coral", name: "Coral Pop", background: lin("#fff1ee", "#ffd9cf"), ink: "#3b0d0c", accent: "#e8513d", muted: "#7a4a43", pop: "#e8513d", shape: "#ffb4a2", dark: false, swatch: ["#ffd9cf", "#e8513d"] },
  { id: "mono", name: "Mono", background: { type: "solid", color: "#f4f4f0" }, ink: "#0a0a0a", accent: "#0a0a0a", muted: "#525252", pop: "#0a0a0a", shape: "#d4d4d4", dark: false, swatch: ["#f4f4f0", "#0a0a0a"] },
  { id: "royal", name: "Royal Purple", background: lin("#3b0764", "#6d28d9"), ink: "#faf5ff", accent: "#fcd34d", muted: "#ddd6fe", pop: "#fcd34d", shape: "#a78bfa", dark: true, swatch: ["#3b0764", "#fcd34d"] },
  { id: "forest", name: "Forest Gold", background: lin("#14352a", "#0a1f18"), ink: "#f3efe0", accent: "#d6b46a", muted: "#c3d3c4", pop: "#d6b46a", shape: "#2f6b55", dark: true, swatch: ["#14352a", "#d6b46a"] },
];

interface PromoLayout {
  id: string;
  name: string;
  display: FontId;
  body: FontId;
  align: "center" | "left";
  /** Burst sticker with the offer (fractions of the canvas). */
  burst?: { x: number; y: number; size: number };
  /** Photo slot: side-by-side on wide/square canvases, stacked on tall ones. */
  photo?: "split" | "circle";
  /** Big date block (events). */
  dateBlock?: boolean;
  ornaments: (p: PromoPalette, seed: number) => OrnamentSpec[];
}

const FULL = { x: 0, y: 0, w: 1, h: 1 };

const LAYOUTS: PromoLayout[] = [
  { id: "bold-offer", name: "Bold Offer", display: "bebas", body: "manrope", align: "left", burst: { x: 0.64, y: 0.08, size: 0.3 }, ornaments: (p, seed) => [{ kind: "blobs", color: p.shape, palette: [p.shape, p.accent, p.pop], ...FULL, opacity: 0.35, seed, name: "Shapes" }] },
  { id: "split", name: "Split Photo", display: "space-grotesk", body: "inter", align: "left", photo: "split", ornaments: () => [] },
  { id: "minimal", name: "Minimal Type", display: "instrument", body: "inter", align: "left", ornaments: (p) => [{ kind: "frame", color: p.ink, ...FULL, opacity: 0.35, name: "Thin frame" }] },
  { id: "pop", name: "Pop Halftone", display: "bebas", body: "space-grotesk", align: "left", burst: { x: 0.66, y: 0.07, size: 0.27 }, ornaments: (p) => [{ kind: "halftone", color: p.shape, x: 0, y: 0, w: 0.7, h: 0.5, opacity: 0.55, name: "Halftone" }, { kind: "stripes", color: p.accent, x: 0, y: 0.95, w: 1, h: 0.05, name: "Stripes" }] },
  { id: "glow", name: "Gradient Glow", display: "manrope", body: "manrope", align: "center", ornaments: (p, seed) => [{ kind: "wash", color: p.accent, palette: [p.shape, p.accent, p.pop], ...FULL, opacity: 0.6, seed, name: "Glow" }, { kind: "sparkles", color: p.ink, ...FULL, opacity: 0.6, seed: seed + 1, name: "Sparkles" }] },
  { id: "event", name: "Event Date", display: "dm-serif", body: "manrope", align: "center", dateBlock: true, ornaments: (p) => [{ kind: "ornate", color: p.accent, ...FULL, opacity: 0.8, name: "Frame" }] },
  { id: "spotlight", name: "Product Spotlight", display: "space-grotesk", body: "inter", align: "center", photo: "circle", burst: { x: 0.66, y: 0.3, size: 0.2 }, ornaments: (p, seed) => [{ kind: "bokeh", color: p.accent, palette: [p.accent, p.shape], ...FULL, opacity: 0.6, seed, name: "Bokeh" }] },
  { id: "announce", name: "Announcement", display: "playfair", body: "inter", align: "left", ornaments: (p) => [{ kind: "cornerGeo", color: p.shape, color2: p.accent, ...FULL, opacity: 0.9, name: "Corner shapes" }] },
];

const CAMPAIGNS: Array<{ id: string; label: string; promo: Partial<PromoContent> }> = [
  { id: "sale", label: "Sale", promo: {} },
  { id: "opening", label: "Grand Opening", promo: { eyebrow: "You're invited", headline: "Grand Opening", subheadline: "Our new flagship store opens its doors.", offer: "20% OFF", details: "Free gifts for the first 100 customers. Live music and refreshments.", cta: "Visit us", date: "2026-12-12" } },
  { id: "new-arrival", label: "New Arrival", promo: { eyebrow: "Just landed", headline: "New Collection", subheadline: "Winter '26 is here.", offer: "NEW", details: "Hand-finished knitwear, outerwear and accessories.", cta: "Explore now" } },
  { id: "food", label: "Restaurant Deal", promo: { brand: "Charcoal Street", eyebrow: "Weekend deal", headline: "BBQ Family Platter", subheadline: "Tikka, malai boti, kebabs, naan and raita.", offer: "Rs 2,999", details: "Serves 4. Dine-in and delivery, Friday to Sunday.", cta: "Order now", website: "charcoalstreet.pk" } },
  { id: "event", label: "Event", promo: { brand: "Karachi Live", eyebrow: "Live in concert", headline: "Sufi Night", subheadline: "An evening of qawwali under the stars.", offer: "LIVE", details: "Gates open 7 pm · Beach Luxury Lawn", cta: "Get tickets", date: "2026-12-20", website: "karachilive.pk" } },
  { id: "webinar", label: "Webinar", promo: { brand: "Northwind Academy", eyebrow: "Free webinar", headline: "AI for Small Business", subheadline: "Practical tools you can use on Monday.", offer: "FREE", details: "60 minutes · Live Q&A · Certificate of attendance", cta: "Register free", date: "2026-12-05", website: "northwind.academy" } },
  { id: "hiring", label: "Hiring", promo: { eyebrow: "Join our team", headline: "We're Hiring", subheadline: "Frontend Engineer · Product Designer", offer: "REMOTE", details: "Competitive pay, flexible hours and a team that ships.", cta: "Apply today", website: "northwind.studio/careers" } },
  { id: "eid", label: "Eid Sale", promo: { eyebrow: "Eid Mubarak", headline: "Eid Festive Sale", subheadline: "Celebrate in style.", offer: "40% OFF", details: "Kurtas, shalwar kameez, shoes and more.", cta: "Shop the edit" } },
  { id: "black-friday", label: "Black Friday", promo: { eyebrow: "One weekend only", headline: "Black Friday", subheadline: "Our biggest prices drop of the year.", offer: "70% OFF", details: "Electronics, home and fashion. While stocks last.", cta: "Shop the deals", date: "2026-11-27" } },
  { id: "course", label: "Course Launch", promo: { brand: "Northwind Academy", eyebrow: "Enrolment open", headline: "Full-Stack Bootcamp", subheadline: "12 weeks from beginner to job-ready.", offer: "EARLY BIRD", details: "Weekend classes · Mentors · Career support", cta: "Enrol now", date: "2027-01-10", website: "northwind.academy" } },
];

/* ---------------------------------- Builder ---------------------------------- */

function buildPromo(layout: PromoLayout, p: PromoPalette) {
  return (s: Size, content: { promo: PromoContent; qr: boolean }, assets: BuildAssets): { background: BannerBackground; elements: BannerElement[] } => {
    const c = content.promo;
    const { width: W, height: H } = s;
    const u = Math.min(W, H) / 100;
    const tall = H / W > 1.25;
    const els: BannerElement[] = [];
    for (let i = 0; i < assets.ornamentCount; i++) {
      const o = assets.ornament(i);
      if (o) els.push(o);
    }

    // Text area, shaped around a photo when the layout has one.
    let area = { x: W * 0.08, y: H * 0.08, w: W * 0.84, h: H * 0.84 };
    if (layout.photo === "split") {
      const photo = tall ? assets.photo(0, 0, W, H * 0.45, 0) : assets.photo(W * 0.5, 0, W * 0.5, H, 0);
      if (photo) {
        els.push(photo);
        area = tall ? { x: W * 0.08, y: H * 0.5, w: W * 0.84, h: H * 0.44 } : { x: W * 0.06, y: H * 0.1, w: W * 0.4, h: H * 0.8 };
      } else {
        const ph = tall ? { x: 0, y: 0, w: W, h: H * 0.45 } : { x: W * 0.5, y: 0, w: W * 0.5, h: H };
        els.push(R(s, { name: "Photo placeholder", x: ph.x, y: ph.y, width: ph.w, height: ph.h, fill: p.shape, opacity: 0.45 }));
        els.push(T(s, { name: "Photo hint", text: "Add your product photo", x: ph.x + ph.w * 0.1, y: ph.y + ph.h / 2 - 1.6 * u, width: ph.w * 0.8, align: "center", fontId: layout.body, fontSize: 2.4 * u, fontWeight: 600, color: p.muted, opacity: 0.8 }));
        area = tall ? { x: W * 0.08, y: H * 0.5, w: W * 0.84, h: H * 0.44 } : { x: W * 0.06, y: H * 0.1, w: W * 0.4, h: H * 0.8 };
      }
    } else if (layout.photo === "circle") {
      const d = Math.min(W, H) * (tall ? 0.5 : 0.42);
      const photo = assets.photo(W / 2 - d / 2, H * 0.08, d, d, d / 2);
      if (photo) els.push(photo);
      else els.push(R(s, { name: "Photo placeholder", x: W / 2 - d / 2, y: H * 0.08, width: d, height: d, radius: d / 2, fill: p.shape, opacity: 0.4 }));
      area = { x: W * 0.08, y: H * 0.08 + d + 2 * u, w: W * 0.84, h: H * 0.84 - d - 2 * u };
    }

    // Keep text clear of the offer sticker (top-right) and the QR (bottom-right).
    const qrSize = content.qr && c.website.trim() ? Math.min(W, H) * 0.12 : 0;
    if (layout.burst && c.offer.trim() && !layout.photo) area = { ...area, w: Math.min(area.w, W * layout.burst.x - area.x - 2 * u) };
    if (qrSize) area = { ...area, h: Math.min(area.h, H - area.y - qrSize - 5 * u) };
    const align = layout.align;
    type Block = { h: number; make: (y: number) => BannerElement[] };
    // All sizes scale with k; lines are measured at that exact scale, so wrapping matches.
    const makeBlocks = (k: number): Block[] => {
      const uk = u * k;
      const blocks: Block[] = [];
      const text = (value: string, p2: Partial<Parameters<typeof T>[1]>, gap: number, charW = 0.52) => {
        if (!value.trim()) return;
        const fs = p2.fontSize ?? 3 * uk;
        const lh = p2.lineHeight ?? 1.25;
        const rows = countLines(assets, value, { fontId: p2.fontId ?? layout.body, fontSize: fs, fontWeight: p2.fontWeight ?? 500, italic: p2.italic, uppercase: p2.uppercase, letterSpacing: p2.letterSpacing }, area.w, p2.uppercase ? 0.62 : charW);
        blocks.push({ h: rows * fs * lh + gap, make: (y) => [T(s, { text: value, x: area.x, y, width: area.w, align, fontId: layout.body, color: p.ink, fontWeight: 500, lineHeight: lh, ...p2 })] });
      };

      text(c.brand, { name: "Brand", fontSize: 2.6 * uk, fontWeight: 800, uppercase: true, letterSpacing: 0.3 * uk, color: p.ink }, 2 * uk);
      if (c.eyebrow.trim()) {
        const ew = Math.min(area.w, c.eyebrow.length * 1.9 * uk + 5 * uk);
        blocks.push({
          h: 5.2 * uk,
          make: (y) => {
            const x = align === "center" ? area.x + (area.w - ew) / 2 : area.x;
            return [R(s, { name: "Eyebrow pill", x, y, width: ew, height: 4.2 * uk, fill: p.accent, radius: 2.1 * uk }), T(s, { name: "Eyebrow", text: c.eyebrow, x, y: y + 0.85 * uk, width: ew, align: "center", fontId: layout.body, fontSize: 2.2 * uk, fontWeight: 800, uppercase: true, letterSpacing: 0.15 * uk, color: readableOn(p.accent) })];
          },
        });
      }
      const big = layout.display === "bebas" ? 16 : layout.display === "instrument" || layout.display === "playfair" || layout.display === "dm-serif" ? 11 : 10;
      text(c.headline, { name: "Headline", fontId: layout.display, fontSize: big * uk, fontWeight: layout.display === "bebas" || layout.display === "instrument" || layout.display === "dm-serif" ? 400 : 800, color: p.ink, lineHeight: layout.display === "bebas" ? 0.95 : 1.05, letterSpacing: layout.display === "bebas" ? 0.2 * uk : -0.1 * uk }, 1.6 * uk, layout.display === "bebas" ? 0.42 : 0.55);
      text(c.subheadline, { name: "Subheadline", fontSize: 3.6 * uk, color: p.muted, fontWeight: 600 }, 2 * uk);
      if (layout.dateBlock) {
        const d = dateParts(c.date);
        if (d) {
          blocks.push({
            h: 15 * uk,
            make: (y) => [
              T(s, { name: "Event day", text: String(Number(d.day)), x: area.x, y, width: area.w, align, fontId: layout.display, fontSize: 10 * uk, color: p.accent, lineHeight: 1, fontWeight: 400 }),
              T(s, { name: "Event month", text: `${d.month} ${d.year} · ${d.weekday}`, x: area.x, y: y + 10.5 * uk, width: area.w, align, fontId: layout.body, fontSize: 2.4 * uk, color: p.ink, fontWeight: 700, letterSpacing: 0.3 * uk }),
            ],
          });
        }
      } else if (!layout.burst && c.offer.trim()) {
        text(c.offer, { name: "Offer", fontId: layout.display, fontSize: 8 * uk, fontWeight: 800, color: p.accent, lineHeight: 1 }, 1.6 * uk, 0.6);
      }
      text(c.details, { name: "Details", fontSize: 2.8 * uk, color: p.ink, lineHeight: 1.4, fontWeight: 500 }, 2.6 * uk);
      if (c.cta.trim()) {
        const bw = Math.min(area.w, c.cta.length * 2.1 * uk + 9 * uk);
        blocks.push({
          h: 8.6 * uk,
          make: (y) => {
            const x = align === "center" ? area.x + (area.w - bw) / 2 : area.x;
            return [R(s, { name: "CTA button", x, y, width: bw, height: 7 * uk, fill: p.pop, radius: 3.5 * uk }), T(s, { name: "CTA", text: c.cta, x, y: y + 1.9 * uk, width: bw, align: "center", fontId: layout.body, fontSize: 2.8 * uk, fontWeight: 800, color: readableOn(p.pop) })];
          },
        });
      }
      const date = layout.dateBlock ? "" : formatEventDate(c.date).replace(/^\w+, /, "");
      text([date, c.contact, c.website].filter((v) => v.trim()).join("   ·   "), { name: "Footer", fontSize: 2.2 * uk, color: p.muted, fontWeight: 600 }, 0);

      return blocks;
    };
    const height = (bs: Block[]) => bs.reduce((a, b) => a + b.h, 0);
    let blocks = makeBlocks(1);
    for (let i = 0, k = 1; i < 16 && height(blocks) > area.h; i++) {
      k *= 0.93;
      blocks = makeBlocks(k);
    }
    const total = height(blocks);
    let y = area.y + Math.max(0, (area.h - total) / 2);
    for (const b of blocks) {
      els.push(...b.make(y));
      y += b.h;
    }

    // Offer sticker (drawn above the text so it reads as a badge).
    if (layout.burst && c.offer.trim()) {
      const size = Math.min(W, H) * layout.burst.size;
      const bx = W * layout.burst.x;
      const by = H * layout.burst.y;
      els.push(R(s, { name: "Offer badge", x: bx, y: by, width: size, height: size, radius: size / 2, fill: p.pop, border: { color: readableOn(p.pop), width: Math.max(2, size * 0.02) } }));
      const fs = size / Math.max(3.2, c.offer.length * 0.5);
      els.push(T(s, { name: "Offer", text: c.offer, x: bx + size * 0.08, y: by + size / 2 - fs * 0.62, width: size * 0.84, align: "center", fontId: layout.display === "bebas" ? "bebas" : "space-grotesk", fontSize: fs, fontWeight: 800, color: readableOn(p.pop), lineHeight: 1.1 }));
    }
    if (content.qr) {
      const qs = Math.min(W, H) * 0.12;
      const q = assets.qr(W - qs - 3 * u, H - qs - 3 * u, qs);
      if (q) els.push(R(s, { name: "QR panel", x: q.x - 0.8 * u, y: q.y - 0.8 * u, width: qs + 1.6 * u, height: qs + 1.6 * u, fill: "#ffffff", radius: u }), q);
    }
    return { background: p.background, elements: els };
  };
}

function family(category: CardCategory, prefix: string, presetId: string, sizes: string[], pairs: Array<[number, number]>, campaignOffset: number): CardTemplate[] {
  return pairs.map(([l, pi], i) => {
    const layout = LAYOUTS[l]!;
    const palette = PALETTES[pi]!;
    const campaign = CAMPAIGNS[(i + campaignOffset) % CAMPAIGNS.length]!;
    const build = buildPromo(layout, palette);
    return {
      id: `${prefix}-${layout.id}-${palette.id}-${campaign.id}`,
      name: `${palette.name} ${layout.name}`,
      description: `${campaign.label} · ${layout.name.toLowerCase()} layout`,
      category,
      subcategory: campaign.label,
      kind: "promo",
      presetId,
      sizes,
      swatch: palette.swatch,
      ornaments: layout.ornaments(palette, i * 7 + 5),
      photoSlot: layout.photo ? "photo" : undefined,
      prefill: { promo: campaign.promo },
      build: (s, c, a) => build(s, c, a),
    } satisfies CardTemplate;
  });
}

const ALL_PAIRS = curatedPairs(LAYOUTS.length, PALETTES.length, LAYOUTS.length * PALETTES.length);

export const POST_TEMPLATES = family("post", "post", "instagram-post", ["instagram-post", "instagram-portrait", "instagram-story"], ALL_PAIRS.slice(0, 40), 0);
export const POSTER_TEMPLATES = family("poster", "poster", "card-poster-a4", ["card-poster-a4", "card-poster-18x24", "instagram-story"], [...ALL_PAIRS.slice(24), ...ALL_PAIRS.slice(0, 16)].slice(0, 40), 3);
