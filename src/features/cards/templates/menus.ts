import type { FontId } from "@/config/fonts";
import type { BannerBackground, BannerElement } from "@/features/banners/schemas/banner";
import type { MenuContent, MenuSection } from "../domain/content";
import type { OrnamentSpec } from "../domain/ornaments";
import { countLines, L, R, T, type BuildAssets, type CardTemplate, type Size } from "./engine";
import { curatedPairs } from "./palettes";

/*
 * Restaurant menus: 6 layouts × 6 palettes, curated to 36, each pre-filled
 * with a realistic sample menu (Desi, café, pizza, BBQ, Chinese, desserts).
 * The layout engine balances any number of sections across columns,
 * right-aligns prices, and scales everything down evenly when a menu is long.
 * Columns adapt to the size: one on tall DL menus, three on TV menu boards.
 */

interface MenuPalette {
  id: string;
  name: string;
  background: BannerBackground;
  ink: string;
  accent: string;
  muted: string;
  rule: string;
  dark: boolean;
  swatch: [string, string];
}

const lin = (from: string, to: string, angle = 180): BannerBackground => ({ type: "linear", angle, from, to });

const PALETTES: MenuPalette[] = [
  { id: "saffron", name: "Saffron", background: lin("#fffaf0", "#fbefd9"), ink: "#3b2410", accent: "#c2410c", muted: "#7a5a3a", rule: "#e3b778", dark: false, swatch: ["#fbefd9", "#c2410c"] },
  { id: "noir", name: "Noir Gold", background: lin("#151515", "#050505"), ink: "#f5efe0", accent: "#d4af37", muted: "#bfb6a3", rule: "#8a7340", dark: true, swatch: ["#111111", "#d4af37"] },
  { id: "chalk", name: "Chalkboard", background: lin("#2b3330", "#1b2120"), ink: "#f4f1e8", accent: "#f6c453", muted: "#c9cfc9", rule: "#6b7570", dark: true, swatch: ["#2b3330", "#f6c453"] },
  { id: "olive", name: "Olive Garden", background: lin("#f8f8f0", "#eef0e2"), ink: "#2f3a2c", accent: "#5f7350", muted: "#6f7767", rule: "#b9c3a5", dark: false, swatch: ["#eef0e2", "#5f7350"] },
  { id: "coastal", name: "Coastal", background: lin("#f6fbff", "#e3f0fa"), ink: "#0c2a4a", accent: "#1d6fb8", muted: "#4b6584", rule: "#a9c7e3", dark: false, swatch: ["#e3f0fa", "#1d6fb8"] },
  { id: "cherry", name: "Cherry", background: lin("#fffdfb", "#fdf0ee"), ink: "#3a0d10", accent: "#b91c1c", muted: "#7a4b4d", rule: "#e9b4b0", dark: false, swatch: ["#fdf0ee", "#b91c1c"] },
];

interface MenuLayout {
  id: string;
  name: string;
  columns: number;
  display: FontId;
  body: FontId;
  headerAlign: "center" | "left";
  /** Section title style. */
  sectionStyle: "rule" | "pill" | "caps";
  logo: boolean;
  ornaments: (p: MenuPalette, seed: number) => OrnamentSpec[];
}

const FULL = { x: 0, y: 0, w: 1, h: 1 };

const LAYOUTS: MenuLayout[] = [
  { id: "classic", name: "Classic", columns: 2, display: "playfair", body: "lora", headerAlign: "center", sectionStyle: "rule", logo: true, ornaments: (p) => [{ kind: "frame", color: p.accent, ...FULL, opacity: 0.85, name: "Frame" }, { kind: "divider", color: p.accent, x: 0.36, y: 0.165, w: 0.28, h: 0.016, name: "Divider" }] },
  { id: "chalk", name: "Chalk Board", columns: 2, display: "bebas", body: "manrope", headerAlign: "center", sectionStyle: "caps", logo: false, ornaments: (p, seed) => [{ kind: "chalk", color: p.ink, ...FULL, seed, name: "Chalk texture" }, { kind: "frame", color: p.rule, ...FULL, opacity: 0.6, name: "Frame" }] },
  { id: "modern", name: "Modern Blocks", columns: 2, display: "space-grotesk", body: "inter", headerAlign: "left", sectionStyle: "pill", logo: true, ornaments: (p) => [{ kind: "dotGrid", color: p.muted, x: 0.6, y: 0, w: 0.4, h: 0.16, opacity: 0.25, name: "Dot texture" }] },
  { id: "botanical", name: "Botanical", columns: 1, display: "cormorant", body: "lora", headerAlign: "center", sectionStyle: "rule", logo: true, ornaments: (p) => [{ kind: "leaves", color: p.accent, palette: [p.rule, p.accent, p.accent, "#ffffff"], ...FULL, name: "Leaves" }] },
  { id: "bistro", name: "Bistro", columns: 2, display: "dm-serif", body: "manrope", headerAlign: "center", sectionStyle: "caps", logo: true, ornaments: (p) => [{ kind: "frame", color: p.accent, ...FULL, name: "Frame" }, { kind: "divider", color: p.accent, x: 0.35, y: 0.165, w: 0.3, h: 0.018, name: "Divider" }] },
  { id: "street", name: "Street Food", columns: 2, display: "bebas", body: "space-grotesk", headerAlign: "left", sectionStyle: "pill", logo: true, ornaments: (p) => [{ kind: "halftone", color: p.accent, x: 0.55, y: 0, w: 0.45, h: 0.22, opacity: 0.35, name: "Halftone" }, { kind: "stripes", color: p.accent, x: 0, y: 0.965, w: 1, h: 0.035, opacity: 0.9, name: "Stripes" }] },
];

/* -------------------------------- Sample menus ------------------------------- */

const item = (name: string, price: string, description = "") => ({ name, price, description });

const CUISINES: Array<{ id: string; label: string; menu: Partial<MenuContent> }> = [
  { id: "desi", label: "Desi", menu: {} },
  {
    id: "cafe",
    label: "Café",
    menu: {
      restaurant: "Brew & Bloom",
      tagline: "Specialty coffee · Fresh bakes",
      sections: [
        { title: "Coffee", items: [item("Espresso", "350"), item("Flat White", "550", "Double shot, silky milk"), item("Spanish Latte", "650", "Condensed milk, cinnamon"), item("Cold Brew", "600", "Steeped 18 hours")] },
        { title: "Not Coffee", items: [item("Matcha Latte", "690", "Ceremonial grade"), item("Hot Chocolate", "590", "70% dark chocolate")] },
        { title: "Bakes", items: [item("Butter Croissant", "450"), item("Banana Bread", "420", "Walnuts, brown butter"), item("Cinnamon Roll", "520", "Cream cheese glaze")] },
        { title: "Breakfast", items: [item("Avocado Toast", "990", "Sourdough, chilli, poached egg"), item("Shakshuka", "1,090", "Baked eggs, tomato, feta")] },
      ],
      footer: "Street 11, F-7/3, Islamabad · Open 8 am – 11 pm",
      note: "Oat or almond milk +120",
      website: "https://brewandbloom.pk/menu",
    },
  },
  {
    id: "pizza",
    label: "Pizza",
    menu: {
      restaurant: "Forno Napoli",
      tagline: "Wood-fired since 2015",
      sections: [
        { title: "Classic Pizzas", items: [item("Margherita", "1,290", "San Marzano, fior di latte, basil"), item("Pepperoni", "1,590", "Beef pepperoni, mozzarella"), item("Quattro Formaggi", "1,790", "Four cheeses, honey")] },
        { title: "Signature", items: [item("Tikka Fiamma", "1,690", "Chicken tikka, jalapeño, onion"), item("Truffle Funghi", "1,990", "Wild mushrooms, truffle oil")] },
        { title: "Sides", items: [item("Garlic Knots", "590"), item("Caesar Salad", "890", "Parmesan, croutons")] },
        { title: "Drinks", items: [item("Lemonade", "390"), item("Soft Drinks", "250")] },
      ],
      footer: "DHA Phase 6, Karachi · 021 111 222 333",
      note: "All pizzas 12 inch. Gluten-free base +300",
      website: "https://forno.pk/order",
    },
  },
  {
    id: "bbq",
    label: "BBQ & Grill",
    menu: {
      restaurant: "Charcoal Street",
      tagline: "BBQ · Tikka · Karahi",
      sections: [
        { title: "From the Grill", items: [item("Chicken Tikka", "690", "Leg or breast quarter"), item("Malai Boti", "890", "Cream, cardamom"), item("Beef Behari Kebab", "990", "Papaya-tenderised"), item("Mutton Chops", "1,890", "Four pieces")] },
        { title: "Karahi", items: [item("Chicken Karahi (half)", "1,350"), item("Mutton Karahi (half)", "2,450")] },
        { title: "Sides", items: [item("Raita", "150"), item("Salad", "150"), item("Tandoori Naan", "60")] },
      ],
      footer: "Food Street, Gawalmandi, Lahore · Open till 2 am",
      note: "Family hall available",
      website: "https://charcoalstreet.pk",
    },
  },
  {
    id: "chinese",
    label: "Chinese",
    menu: {
      restaurant: "Jade Dragon",
      tagline: "Pakistani-Chinese favourites",
      sections: [
        { title: "Soups", items: [item("Hot & Sour Soup", "690"), item("Chicken Corn Soup", "650")] },
        { title: "Starters", items: [item("Dynamite Prawns", "1,490", "Spicy mayo"), item("Chicken Wontons", "890", "Six pieces")] },
        { title: "Mains", items: [item("Kung Pao Chicken", "1,390", "Peanuts, dried chilli"), item("Beef Chilli Dry", "1,590"), item("Chicken Chowmein", "1,190"), item("Egg Fried Rice", "890")] },
      ],
      footer: "Gulberg III, Lahore · 042 3577 1234",
      note: "Ask about our family platters",
      website: "https://jadedragon.pk",
    },
  },
  {
    id: "dessert",
    label: "Desserts",
    menu: {
      restaurant: "Sugar & Spice",
      tagline: "Dessert parlour",
      sections: [
        { title: "Sundaes", items: [item("Lotus Biscoff Sundae", "890"), item("Brownie Fudge", "790", "Warm brownie, vanilla, fudge")] },
        { title: "Cakes", items: [item("Molten Lava Cake", "750"), item("Pistachio Kunafa", "1,190", "Crisp, cheesy, syrupy"), item("Tres Leches", "690")] },
        { title: "Shakes", items: [item("Oreo Shake", "690"), item("Mango Shake", "590", "Seasonal")] },
      ],
      footer: "Clifton Block 4, Karachi · Open 2 pm – 2 am",
      note: "",
      website: "https://sugarandspice.pk",
    },
  },
];

/* ---------------------------------- Builder ---------------------------------- */

/*
 * Average glyph widths (as a fraction of font size) used to predict wrapping.
 * Body text is estimated on the wide side so a full page never runs into the
 * footer; display titles are narrower than body text.
 */
const NAME_CW = 0.56;
const DESC_CW = 0.57;
const TITLE_CW = 0.46;

/** Section title size and the height it really takes (long titles wrap). */
function titleMetrics(layout: MenuLayout, title: string, colW: number, k: number, u: number, assets: Pick<BuildAssets, "lines">): { fs: number; rows: number; h: number } {
  if (layout.sectionStyle === "pill") return { fs: 2.1 * u * k, rows: 1, h: 3.6 * u * k + 2 * u * k };
  const fs = (layout.display === "bebas" ? 4.2 : 3.2) * u * k;
  const caps = layout.sectionStyle === "caps";
  const style = { fontId: layout.display, fontSize: fs, fontWeight: layout.display === "space-grotesk" ? 700 : 400, uppercase: caps, letterSpacing: caps ? 0.3 * u * k : 0 };
  const rows = Math.max(1, countLines(assets, title, style, colW, layout.display === "bebas" ? 0.42 : caps ? 0.66 : TITLE_CW));
  return { fs, rows, h: rows * fs * 1.15 + 2 * u * k };
}

const nameStyle = (layout: MenuLayout, fs: number) => ({ fontId: layout.body, fontSize: fs, fontWeight: 700 });
const descStyle = (layout: MenuLayout, fs: number) => ({ fontId: layout.body, fontSize: fs, fontWeight: 400, italic: layout.body === "lora" });

function sectionHeight(layout: MenuLayout, sec: MenuSection, colW: number, k: number, u: number, assets: Pick<BuildAssets, "lines">): number {
  return (
    titleMetrics(layout, sec.title, colW, k, u, assets).h +
    sec.items.reduce((sum, it) => {
      const nameRows = Math.max(1, countLines(assets, it.name, nameStyle(layout, 2.05 * u * k), colW * 0.74, NAME_CW));
      const descRows = countLines(assets, it.description, descStyle(layout, 1.5 * u * k), colW * 0.86, DESC_CW);
      return sum + nameRows * 2.05 * u * k * 1.25 + descRows * 1.5 * u * k * 1.35 + 1.5 * u * k;
    }, 0) +
    2.4 * u * k
  );
}

/**
 * Splits sections into columns in reading order (column 1 top to bottom,
 * then column 2…) so that the tallest column is as short as possible.
 * Exhaustive over split points, which is instant for real menus
 * (≤ 10 sections, ≤ 3 columns). Ties prefer earlier, fuller left columns.
 */
export function balanceColumns(heights: number[], columns: number): number[][] {
  const n = heights.length;
  const cols = Math.max(1, Math.min(columns, Math.max(1, n)));
  const prefix = [0];
  for (const h of heights) prefix.push(prefix[prefix.length - 1]! + h);
  const span = (a: number, b: number) => prefix[b]! - prefix[a]!;
  let best: { cost: number; cuts: number[] } = { cost: Infinity, cuts: [] };
  const search = (start: number, left: number, cuts: number[], worst: number) => {
    if (worst >= best.cost) return;
    if (left === 1) {
      const cost = Math.max(worst, span(start, n));
      if (cost < best.cost) best = { cost, cuts: [...cuts, n] };
      return;
    }
    for (let end = n - (left - 1); end >= start; end--) search(end, left - 1, [...cuts, end], Math.max(worst, span(start, end)));
  };
  search(0, cols, [], 0);
  const out: number[][] = [];
  let from = 0;
  for (const to of best.cuts) {
    out.push(Array.from({ length: to - from }, (_, i) => from + i));
    from = to;
  }
  while (out.length < Math.max(1, columns)) out.push([]);
  return out;
}

function buildMenu(layout: MenuLayout, p: MenuPalette) {
  return (s: Size, content: { menu: MenuContent; qr: boolean }, assets: BuildAssets): { background: BannerBackground; elements: BannerElement[] } => {
    const m = content.menu;
    const { width: W, height: H } = s;
    const u = Math.min(W, H * 0.75) / 100;
    const els: BannerElement[] = [];
    for (let i = 0; i < assets.ornamentCount; i++) {
      const o = assets.ornament(i);
      if (o) els.push(o);
    }
    const ratio = W / H;
    const columns = ratio > 1.3 ? 3 : ratio < 0.55 ? 1 : layout.columns;
    const pad = W * (ratio > 1.3 ? 0.05 : 0.08);
    const headerH = H * (ratio > 1.3 ? 0.2 : 0.18);
    const center = layout.headerAlign === "center";

    // Header: logo, restaurant name, tagline.
    const logoSize = Math.min(headerH * 0.42, W * 0.14);
    const logo = layout.logo ? assets.photo(center ? W / 2 - logoSize / 2 : pad, H * 0.035, logoSize, logoSize, 0, "contain") : null;
    if (logo) els.push(logo);
    const nameTop = logo ? H * 0.035 + logoSize + u : H * 0.05;
    const nameX = center ? pad : logo && !center ? pad : pad;
    els.push(T(s, { name: "Restaurant", text: m.restaurant, x: nameX, y: nameTop, width: W - pad * 2, align: center ? "center" : "left", fontId: layout.display, fontSize: (layout.display === "bebas" ? 9 : 6.6) * u, fontWeight: layout.display === "space-grotesk" ? 700 : 400, color: p.ink, letterSpacing: layout.display === "bebas" ? 0.3 * u : 0, lineHeight: 1.05 }));
    els.push(T(s, { name: "Tagline", text: m.tagline, x: nameX, y: nameTop + (layout.display === "bebas" ? 9.6 : 7.6) * u, width: W - pad * 2, align: center ? "center" : "left", fontId: layout.body, fontSize: 1.9 * u, color: p.accent, uppercase: true, letterSpacing: 0.35 * u, fontWeight: 600 }));

    // Sections, balanced across columns and scaled to fit.
    const gap = W * 0.045;
    const colW = (W - pad * 2 - gap * (columns - 1)) / columns;
    const top = headerH + H * 0.03;
    const bottom = H * 0.9;
    const avail = bottom - top;
    const heights1 = m.sections.map((sec) => sectionHeight(layout, sec, colW, 1, u, assets));
    const plan = balanceColumns(heights1, columns);
    const tallest = Math.max(1, ...plan.map((col) => col.reduce((sum, i) => sum + heights1[i]!, 0)));
    // Short menus grow (up to 1.6×) to fill the page; long ones shrink evenly. Line
    // counts are estimates, so only 90% of the space is planned (never overflows the footer).
    let k = Math.min(1.6, (avail * (assets.lines ? 0.97 : 0.9)) / tallest);
    // Wrapping changes as text grows, so confirm the scaled columns really fit.
    const colHeight = (kk: number) => Math.max(...plan.map((col) => col.reduce((sum, i) => sum + sectionHeight(layout, m.sections[i]!, colW, kk, u, assets), 0)));
    for (let guard = 0; guard < 12 && colHeight(k) > avail; guard++) k *= 0.95;
    // Whatever space is still left goes partly above the menu, so it never hugs the top.
    const offset = Math.max(0, avail - colHeight(k)) * 0.3;
    const priceW = colW * 0.24;

    plan.forEach((col, ci) => {
      const x = pad + ci * (colW + gap);
      let y = top + offset;
      for (const si of col) {
        const sec = m.sections[si]!;
        if (layout.sectionStyle === "pill") {
          els.push(R(s, { name: `${sec.title} pill`, x, y, width: Math.min(colW, sec.title.length * 1.7 * u * k + 4 * u * k), height: 3.6 * u * k, fill: p.accent, radius: 1.8 * u * k }));
          els.push(T(s, { name: `Section ${sec.title}`, text: sec.title, x: x + 2 * u * k, y: y + 0.55 * u * k, width: colW, fontId: layout.body, fontSize: 2.1 * u * k, color: p.dark ? "#111111" : "#ffffff", fontWeight: 700, uppercase: true, letterSpacing: 0.2 * u * k }));
        } else {
          const tm = titleMetrics(layout, sec.title, colW, k, u, assets);
          els.push(T(s, { name: `Section ${sec.title}`, text: sec.title, x, y, width: colW, align: layout.sectionStyle === "rule" && center && columns === 1 ? "center" : "left", fontId: layout.display, fontSize: tm.fs, color: p.accent, fontWeight: layout.display === "space-grotesk" ? 700 : 400, uppercase: layout.sectionStyle === "caps", letterSpacing: layout.sectionStyle === "caps" ? 0.3 * u * k : 0, lineHeight: 1.15 }));
          els.push(L(s, { name: `${sec.title} rule`, x, y: y + tm.rows * tm.fs * 1.15 + 0.4 * u * k, width: colW, stroke: p.rule, strokeWidth: Math.max(2, 0.15 * u) }));
        }
        y += titleMetrics(layout, sec.title, colW, k, u, assets).h;
        for (const it of sec.items) {
          const nameRows = Math.max(1, countLines(assets, it.name, nameStyle(layout, 2.05 * u * k), colW * 0.74, NAME_CW));
          els.push(T(s, { name: it.name, text: it.name, x, y, width: colW * 0.74, fontId: layout.body, fontSize: 2.05 * u * k, color: p.ink, fontWeight: 700, lineHeight: 1.25 }));
          if (it.price.trim()) els.push(T(s, { name: `${it.name} price`, text: it.price, x: x + colW - priceW, y, width: priceW, align: "right", fontId: layout.body, fontSize: 2.05 * u * k, color: p.accent, fontWeight: 700, lineHeight: 1.25 }));
          y += nameRows * 2.05 * u * k * 1.25;
          if (it.description.trim()) {
            const rows = countLines(assets, it.description, descStyle(layout, 1.5 * u * k), colW * 0.86, DESC_CW);
            els.push(T(s, { name: `${it.name} description`, text: it.description, x, y, width: colW * 0.86, fontId: layout.body, fontSize: 1.5 * u * k, color: p.muted, lineHeight: 1.35, fontWeight: 400, italic: layout.body === "lora" }));
            y += rows * 1.5 * u * k * 1.35;
          }
          y += 1.5 * u * k;
        }
        y += 2.4 * u * k;
      }
    });

    // Footer: contact, small print and the menu QR.
    const qs = Math.min(W, H) * 0.085;
    const q = content.qr ? assets.qr(W - pad - qs, H * 0.905, qs) : null;
    const footW = q ? W - pad * 2 - qs - 2 * u : W - pad * 2;
    els.push(L(s, { name: "Footer rule", x: pad, y: H * 0.9 - u, width: W - pad * 2, stroke: p.rule, strokeWidth: Math.max(2, 0.12 * u) }));
    els.push(T(s, { name: "Footer", text: m.footer, x: pad, y: H * 0.912, width: footW, align: q ? "left" : "center", fontId: layout.body, fontSize: 1.55 * u, color: p.ink, fontWeight: 600, lineHeight: 1.35 }));
    if (m.note.trim()) els.push(T(s, { name: "Note", text: m.note, x: pad, y: H * 0.912 + 3.2 * u, width: footW, align: q ? "left" : "center", fontId: layout.body, fontSize: 1.3 * u, color: p.muted, italic: true, fontWeight: 400 }));
    if (q) {
      if (p.dark) els.push(R(s, { name: "QR panel", x: q.x - 0.6 * u, y: q.y - 0.6 * u, width: qs + 1.2 * u, height: qs + 1.2 * u, fill: "#ffffff", radius: 0.6 * u }));
      els.push(q);
    }
    return { background: p.background, elements: els };
  };
}

export const MENU_TEMPLATES: CardTemplate[] = curatedPairs(LAYOUTS.length, PALETTES.length, 36).map(([l, pi], i) => {
  const layout = LAYOUTS[l]!;
  const palette = PALETTES[pi]!;
  const cuisine = CUISINES[i % CUISINES.length]!;
  const build = buildMenu(layout, palette);
  return {
    id: `menu-${layout.id}-${palette.id}-${cuisine.id}`,
    name: `${palette.name} ${layout.name}`,
    description: `${cuisine.label} menu · ${layout.name.toLowerCase()} layout`,
    category: "menu",
    subcategory: cuisine.label,
    kind: "menu",
    presetId: "card-menu-a4",
    sizes: ["card-menu-a4", "card-menu-dl", "card-menu-board"],
    swatch: palette.swatch,
    ornaments: layout.ornaments(palette, i * 3 + 1),
    photoSlot: layout.logo ? "logo" : undefined,
    prefill: { menu: cuisine.menu },
    build: (s, c, a) => build(s, c, a),
  } satisfies CardTemplate;
});
