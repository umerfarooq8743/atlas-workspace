import { describe, expect, it } from "vitest";
import { BANNER_PRESETS, presetFor } from "@/config/banner-presets";
import { FONTS } from "@/config/fonts";
import { bannerSchema } from "@/features/banners/schemas/banner";
import { createImage } from "@/features/banners/canvas/elements";
import { isRtlText } from "@/features/banners/canvas/render";
import { buildVCard, compactDate, dateParts, defaultContent, formatEventDate, initials, safeMapLink, SAMPLE_BUSINESS } from "@/features/cards/domain/content";
import { layoutSheet, MM_TO_PT } from "@/features/cards/domain/imposition";
import { archSvg, confettiSvg, crescentSvg, dividerSvg, floralsSvg, frameSvg, lanternsSvg, mandalaSvg, ornamentSvg, seeded, starsSvg, type OrnamentKind } from "@/features/cards/domain/ornaments";
import { ornamentBox, qrPayload } from "@/features/cards/services/build";
import { CARD_CATEGORIES, CARD_TEMPLATES, cardTemplate, contentForTemplate, estimateLines, subcategoriesOf, type BuildAssets } from "@/features/cards/templates";
import { BUSINESS_PALETTES, contrastRatio, curatedPairs, ISLAMIC_PALETTES, PASTEL_PALETTES, readableOn, WEDDING_PALETTES } from "@/features/cards/templates/palettes";

describe("card content", () => {
  it("builds a vCard phones can import", () => {
    const v = buildVCard({ ...SAMPLE_BUSINESS, company: "Acme; Sons, Ltd", address: "Line 1\nLine 2" });
    const lines = v.split("\r\n");
    expect(lines[0]).toBe("BEGIN:VCARD");
    expect(lines.at(-1)).toBe("END:VCARD");
    expect(v).toContain("N:Malik;Ayaan;;;");
    expect(v).toContain("FN:Ayaan Malik");
    expect(v).toContain("ORG:Acme\\; Sons\\, Ltd");
    expect(v).toContain("TEL;TYPE=CELL:+923001234567");
    expect(v).toContain("URL:https://northwind.studio");
    expect(v).toContain("ADR;TYPE=WORK:;;Line 1\\nLine 2;;;;");
  });

  it("omits empty vCard fields and keeps an existing URL scheme", () => {
    const v = buildVCard({ name: "Cher", title: "", company: "", phone: "", email: "", website: "http://cher.example", address: "", tagline: "" });
    expect(v).toContain("N:;Cher;;;");
    expect(v).toContain("URL:http://cher.example");
    expect(v).not.toMatch(/ORG:|TITLE:|TEL|EMAIL|ADR/);
  });

  it("formats event dates and rejects impossible ones", () => {
    expect(formatEventDate("2026-12-18")).toBe("Friday, 18 December 2026");
    expect(formatEventDate("2026-02-30")).toBe("");
    expect(formatEventDate("")).toBe("");
    expect(dateParts("2026-12-18")).toEqual({ day: "18", month: "DECEMBER", year: "2026", weekday: "FRIDAY" });
    expect(dateParts("nope")).toBeNull();
    expect(compactDate("2026-03-05")).toBe("05 · 03 · 2026");
    expect(compactDate("")).toBe("");
  });

  it("only turns web links into map QR codes", () => {
    expect(safeMapLink("maps.google.com/?q=Karachi")).toBe("https://maps.google.com/?q=Karachi");
    expect(safeMapLink("https://goo.gl/maps/abc")).toBe("https://goo.gl/maps/abc");
    expect(safeMapLink("javascript:alert(1)")).toBeNull();
    expect(safeMapLink("data:text/html,hi")).toBeNull();
    expect(safeMapLink("   ")).toBeNull();
  });

  it("makes initials from names, including non-Latin ones", () => {
    expect(initials("ayaan malik khan")).toBe("AM");
    expect(initials("عائشہ")).toBe("ع");
    expect(initials("  ")).toBe("•");
  });
});

describe("print imposition", () => {
  it("fits ten standard business cards on A4 with marks outside the artwork", () => {
    const l = layoutSheet(88.9, 50.8, "a4");
    expect(l.placements).toHaveLength(10);
    expect([l.columns, l.rows]).toEqual([2, 5]);
    expect(l.pageWidth).toBe(210);
    const gridLeft = Math.min(...l.placements.map((p) => p.x));
    const gridRight = Math.max(...l.placements.map((p) => p.x + p.width));
    const gridTop = Math.min(...l.placements.map((p) => p.y));
    const gridBottom = Math.max(...l.placements.map((p) => p.y + p.height));
    expect(gridLeft).toBeGreaterThan(8 - 1e-9);
    expect(gridRight).toBeLessThan(210 - 8 + 1e-9);
    // Every mark lies outside the card grid.
    for (const [x1, y1, x2, y2] of l.marks) {
      const inside = (x: number, y: number) => x > gridLeft && x < gridRight && y > gridTop && y < gridBottom;
      expect(inside(x1, y1) || inside(x2, y2)).toBe(false);
    }
    // 3 vertical cut lines × 2 ends + 6 horizontal cut lines × 2 ends.
    expect(l.marks).toHaveLength(3 * 2 + 6 * 2);
  });

  it("switches to landscape when that fits more cards", () => {
    // Two 5×7 invitations side by side on landscape A4.
    const l = layoutSheet(127, 177.8, "a4");
    expect(l.placements).toHaveLength(2);
    expect(l.pageWidth).toBe(297);
    const a5 = layoutSheet(105, 148, "a4");
    expect(a5.placements).toHaveLength(2);
    expect(a5.pageWidth).toBe(297);
  });

  it("returns no placements when the card is bigger than the sheet", () => {
    const l = layoutSheet(300, 400, "letter");
    expect(l.placements).toHaveLength(0);
    expect(l.marks).toHaveLength(0);
  });

  it("converts millimetres to points", () => {
    expect(25.4 * MM_TO_PT).toBeCloseTo(72, 10);
  });
});

describe("ornaments", () => {
  const kinds: OrnamentKind[] = ["arch", "stars", "florals", "mandala", "confetti", "crescent", "lanterns", "frame", "divider", "roses", "garland", "floralArch", "drapes", "chandelier", "skyline", "wash", "bokeh", "sparkles", "balloons", "bunting", "ornate", "leaves", "cornerBlooms", "sideLanterns", "couple", "floralBorder", "archBand", "floorCandles", "guilloche", "seal", "laurel", "ribbon", "badge", "techBands", "circuit", "cornerGeo", "halftone", "burst", "blobs", "stripes", "chalk", "dotGrid"];
  it.each(kinds)("%s renders well-formed SVG with no scripts or remote content", (kind) => {
    const svg = ornamentSvg({ kind, color: "#d4af37", color2: "#ffffff", palette: ["#f00", "#0f0"], x: 0, y: 0, w: 1, h: 1, name: kind }, 600, 800);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).not.toMatch(/<script|href=|NaN|Infinity|undefined/);
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  });

  it("premium ornaments are deterministic and use unique gradient ids", () => {
    const a = ornamentSvg({ kind: "roses", color: "#d4af37", palette: ["#fce7f3", "#be185d", "#4d7c0f", "#fff"], x: 0, y: 0, w: 1, h: 1, seed: 4, name: "r" }, 500, 700);
    const b = ornamentSvg({ kind: "roses", color: "#d4af37", palette: ["#fce7f3", "#be185d", "#4d7c0f", "#fff"], x: 0, y: 0, w: 1, h: 1, seed: 4, name: "r" }, 500, 700);
    expect(a).toBe(b);
    const ids = [...a.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(a).toContain("#be185d");
  });

  it("is deterministic", () => {
    expect(confettiSvg(400, 400, ["#f00"], 3)).toBe(confettiSvg(400, 400, ["#f00"], 3));
    expect(confettiSvg(400, 400, ["#f00"], 3)).not.toBe(confettiSvg(400, 400, ["#f00"], 4));
    const r = seeded(0);
    const v = r();
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });

  it("uses the requested colours and sizes", () => {
    for (const s of [archSvg(300, 400, "#abcdef"), starsSvg(300, 400, "#abcdef"), floralsSvg(300, 400, "#abcdef"), frameSvg(300, 400, "#abcdef"), dividerSvg(300, 40, "#abcdef"), lanternsSvg(300, 200, "#abcdef")]) expect(s).toContain("#abcdef");
    expect(mandalaSvg(240, "#111111", "#222222")).toContain('width="240"');
    expect(crescentSvg(120, "#fbbf24")).toContain("mask");
  });

  it("places ornaments by card fractions", () => {
    expect(ornamentBox({ kind: "arch", color: "#000", x: 0.1, y: 0.05, w: 0.8, h: 0.9, name: "a" }, { width: 1000, height: 2000 })).toEqual({ x: 100, y: 100, width: 800, height: 1800 });
  });
});

describe("card templates", () => {
  const fakeAssets = (withImages: boolean, ornamentCount = 0): BuildAssets => ({
    ornamentCount,
    photo: (x, y, w, h, radius, fit = "cover") => (withImages ? createImage({ width: 100, height: 100 }, "photo", { width: w, height: h }, { x, y, width: w, height: h, radius, fit }) : null),
    ornament: (i) => (withImages ? createImage({ width: 100, height: 100 }, `orn-${i}`, { width: 10, height: 10 }, { x: 0, y: 0, width: 10, height: 10 }) : null),
    qr: (x, y, size) => (withImages ? createImage({ width: 100, height: 100 }, "qr", { width: size, height: size }, { x, y, width: size, height: size }) : null),
  });

  it("ships a full catalogue per category, with unique ids and valid presets and sizes", () => {
    expect(new Set(CARD_TEMPLATES.map((t) => t.id)).size).toBe(CARD_TEMPLATES.length);
    expect(CARD_CATEGORIES.map((c) => c.id)).toEqual(["business", "wedding", "islamic", "birthday", "celebration", "certificate", "menu", "post", "poster"]);
    const minimum: Record<string, number> = { business: 50, wedding: 50, islamic: 50, birthday: 50, celebration: 50, certificate: 40, menu: 30, post: 40, poster: 40 };
    for (const c of CARD_CATEGORIES) expect(CARD_TEMPLATES.filter((t) => t.category === c.id).length).toBeGreaterThanOrEqual(minimum[c.id]!);
    for (const t of CARD_TEMPLATES) for (const size of t.sizes ?? []) expect(presetFor(size), `${t.id} → ${size}`).toBeDefined();
    for (const t of CARD_TEMPLATES) if (t.sizes) expect(t.sizes[0]).toBe(t.presetId);
    // Names are distinct within a category, so the gallery never shows look-alike labels.
    for (const c of CARD_CATEGORIES) {
      const names = CARD_TEMPLATES.filter((t) => t.category === c.id).map((t) => `${t.name}|${t.subcategory ?? ""}`);
      expect(new Set(names).size).toBe(names.length);
    }
    for (const t of CARD_TEMPLATES) expect(presetFor(t.presetId)).toBeDefined();
    expect(cardTemplate("nikkah-emerald")?.kind).toBe("event");
    expect(cardTemplate("nope")).toBeUndefined();
  });

  it.each(CARD_TEMPLATES.map((t) => [t.id, t] as const))("%s builds a valid, editable design", (_id, t) => {
    const preset = presetFor(t.presetId)!;
    const size = { width: preset.width, height: preset.height };
    const content = contentForTemplate(t, defaultContent());
    for (const withImages of [true, false]) {
      const built = t.build(size, content, fakeAssets(withImages, t.ornaments.length));
      const design = bannerSchema.parse({ id: "d", kind: "banner", schemaVersion: 1, title: t.name, createdAt: 1, updatedAt: 1, presetId: preset.id, width: size.width, height: size.height, ...built });
      expect(design.elements.length).toBeGreaterThan(3);
      for (const el of design.elements) {
        expect(Number.isFinite(el.x) && Number.isFinite(el.y)).toBe(true);
        if (el.type === "text") {
          expect(FONTS[el.fontId]).toBeDefined();
          expect(el.x).toBeGreaterThanOrEqual(0);
          expect(el.x + el.width).toBeLessThanOrEqual(size.width + 1);
        }
      }
      const hasQr = design.elements.some((e) => e.type === "image" && e.assetId === "qr");
      const ornaments = design.elements.filter((e) => e.type === "image" && e.assetId.startsWith("orn-")).length;
      expect(ornaments).toBe(withImages ? t.ornaments.length : 0);
      if (!withImages) expect(hasQr).toBe(false);
    }
  });

  it("puts Bismillah and Urdu on the Nikkah cards, rendered right-to-left", () => {
    const content = defaultContent();
    for (const id of ["nikkah-emerald", "nikkah-ivory"]) {
      const t = cardTemplate(id)!;
      const p = presetFor(t.presetId)!;
      const texts = t.build({ width: p.width, height: p.height }, content, fakeAssets(false)).elements.flatMap((e) => (e.type === "text" ? [e] : []));
      const rtl = texts.filter((e) => isRtlText(e.text));
      expect(rtl.length).toBe(1);
      expect(["amiri", "nastaliq"]).toContain(rtl[0]!.fontId);
    }
    expect(isRtlText("Ayesha & Hamza")).toBe(false);
  });

  it("offers occasions for wedding, Islamic and birthday cards", () => {
    const wedding = subcategoriesOf("wedding").map((s) => s.label);
    for (const label of ["Nikkah", "Mehndi", "Barat", "Walima", "Save the Date"]) expect(wedding).toContain(label);
    expect(subcategoriesOf("islamic").map((s) => s.label)).toEqual(expect.arrayContaining(["Eid ul Fitr", "Ramadan", "Iftar", "Aqiqah"]));
    expect(subcategoriesOf("birthday").map((s) => s.label)).toEqual(expect.arrayContaining(["1st Birthday", "30th Birthday", "Kids Party"]));
  });

  it("puts an uploaded photo in the slot and moves the text above it", () => {
    const t = CARD_TEMPLATES.find((x) => x.id.startsWith("wed-portrait"))!;
    const p = presetFor(t.presetId)!;
    const size = { width: p.width, height: p.height };
    const content = contentForTemplate(t, defaultContent());
    const without = t.build(size, content, fakeAssets(false, t.ornaments.length)).elements;
    const withPhoto = t.build(size, content, fakeAssets(true, t.ornaments.length)).elements;
    const photo = withPhoto.find((e) => e.type === "image" && e.assetId === "photo")!;
    expect(photo).toBeDefined();
    expect(withPhoto.indexOf(photo)).toBe(0);
    const lowestText = (els: typeof without) => Math.max(...els.filter((e) => e.type === "text").map((e) => e.y));
    expect(lowestText(withPhoto)).toBeLessThan(photo.y);
    expect(lowestText(without)).toBeGreaterThan(photo.y);
  });

  it("Nikah Classic: names side by side, parents beneath, date | time row, couple slot at the bottom", () => {
    const t = CARD_TEMPLATES.find((x) => x.id.startsWith("classic-blooms-blush-rose"))!;
    expect(t.category).toBe("wedding");
    const p = presetFor(t.presetId)!;
    const size = { width: p.width, height: p.height };
    const content = contentForTemplate(t, defaultContent());
    const els = t.build(size, content, fakeAssets(true, t.ornaments.length)).elements;
    const byName = (n: string) => els.find((e) => e.name === n)!;
    const bride = byName("Bride");
    const groom = byName("Groom");
    expect(bride.y).toBe(groom.y);
    expect(bride.x + bride.width).toBeLessThanOrEqual(size.width / 2);
    expect(groom.x).toBeGreaterThanOrEqual(size.width / 2);
    expect(byName("Bride's family").y).toBeGreaterThan(bride.y);
    expect(byName("Date").y).toBe(byName("Time").y);
    const photo = els.find((e) => e.type === "image" && e.assetId === "photo")!;
    for (const e of els) if (e.type === "text") expect(e.y + e.fontSize).toBeLessThanOrEqual(photo.y + 1);
    const heading = els.find((e) => e.type === "text" && e.text === content.event.headline);
    expect(heading && heading.type === "text" && heading.uppercase).toBe(true);
    expect(CARD_TEMPLATES.filter((x) => x.id.startsWith("classic-"))).toHaveLength(60);
  });

  it("Rose Border: names stacked, weekday | day | time cells, address under them", () => {
    const t = CARD_TEMPLATES.find((x) => x.id.startsWith("classic-rose-border-"))!;
    const p = presetFor(t.presetId)!;
    const content = contentForTemplate(t, defaultContent());
    const els = t.build({ width: p.width, height: p.height }, content, fakeAssets(false, t.ornaments.length)).elements;
    const byName = (n: string) => els.find((e) => e.name === n)!;
    expect(byName("Bride").y).toBeLessThan(byName("Ampersand").y);
    expect(byName("Ampersand").y).toBeLessThan(byName("Groom").y);
    const [wd, day, time] = [byName("Weekday"), byName("Day"), byName("Time")];
    expect(wd.x).toBeLessThan(day.x);
    expect(day.x).toBeLessThan(time.x);
    expect(day.type === "text" && day.text).toBe("18");
    expect(wd.type === "text" && wd.text).toBe("FRIDAY");
    expect(byName("Address heading").y).toBeGreaterThan(day.y);
  });

  it("Floral Palace: one-line names under the ceremony title, inside the arch column", () => {
    const t = CARD_TEMPLATES.find((x) => x.id.startsWith("classic-floral-palace-"))!;
    const p = presetFor(t.presetId)!;
    const els = t.build({ width: p.width, height: p.height }, contentForTemplate(t, defaultContent()), fakeAssets(false, t.ornaments.length)).elements;
    const names = els.find((e) => e.name === "Names")!;
    expect(names.type === "text" && names.text).toBe("Ayesha & Hamza");
    expect(els.find((e) => e.name === "Headline")!.y).toBeLessThan(names.y);
    for (const e of els) if (e.type === "text") expect(e.x).toBeGreaterThanOrEqual(p.width * 0.22 - 1);
  });

  it("floral pillars only grow below their starting point", async () => {
    const { floralBorderSvg } = await import("@/features/cards/domain/ornaments-premium");
    const full = floralBorderSvg(400, 600, undefined, 3, 0);
    const lower = floralBorderSvg(400, 600, undefined, 3, 0.47);
    expect(lower.length).toBeLessThan(full.length);
    const ys = [...lower.matchAll(/<ellipse cx="[\d.-]+" cy="([\d.-]+)"/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThan(600 * 0.47 - 400 * 0.17 * 1.3);
  });

  it("shows the illustrated bride and groom, and swaps them for an uploaded photo", () => {
    for (const prefix of ["classic-blooms-", "classic-garland-arch-", "classic-drapes-", "wed-portrait-"]) {
      const t = CARD_TEMPLATES.find((x) => x.id.startsWith(prefix))!;
      const spec = t.ornaments.find((o) => o.kind === "couple");
      expect(spec?.name).toBe("Couple illustration");
      const p = presetFor(t.presetId)!;
      const size = { width: p.width, height: p.height };
      const content = contentForTemplate(t, defaultContent());
      const named = (withPhoto: boolean): BuildAssets => ({
        ornamentCount: t.ornaments.length,
        ornament: (i) => createImage(size, `orn-${i}`, { width: 10, height: 10 }, { x: 0, y: 0, width: 10, height: 10, name: t.ornaments[i]!.name }),
        qr: (x, y, s2) => createImage(size, "qr", { width: s2, height: s2 }, { x, y, width: s2, height: s2 }),
        photo: (x, y, w, h) => (withPhoto ? createImage(size, "photo", { width: w, height: h }, { x, y, width: w, height: h }) : null),
      });
      const illustrated = t.build(size, content, named(false)).elements;
      expect(illustrated.some((e) => e.name === "Couple illustration")).toBe(true);
      // The couple stands where the QR would go, so there is no QR on illustrated cards.
      if (prefix.startsWith("classic")) expect(illustrated.some((e) => e.type === "image" && e.assetId === "qr")).toBe(false);
      const withPhoto = t.build(size, content, named(true)).elements;
      expect(withPhoto.some((e) => e.name === "Couple illustration")).toBe(false);
      expect(withPhoto.some((e) => e.type === "image" && e.assetId === "photo")).toBe(true);
      // Either way, all text sits above the slot.
      const slotTop = Math.min(...withPhoto.filter((e) => e.type === "image" && e.assetId === "photo").map((e) => e.y));
      for (const e of illustrated) if (e.type === "text") expect(e.y).toBeLessThan(slotTop);
    }
  });

  it("draws both poses with palette colours", async () => {
    const { coupleSvg } = await import("@/features/cards/domain/couple");
    const front = coupleSvg(600, 700, "front", { brideDeep: "#7a1023", gold: "#d4af37" });
    const back = coupleSvg(600, 700, "back", { brideDeep: "#7a1023" });
    expect(front).toContain("#7a1023");
    expect(front).toContain("#d4af37");
    expect(front).not.toBe(back);
    for (const svg of [front, back]) {
      expect(new DOMParser().parseFromString(svg, "image/svg+xml").getElementsByTagName("parsererror")).toHaveLength(0);
      expect(svg).toContain('preserveAspectRatio="xMidYMax meet"');
    }
  });

  it("never lets squeezed content spill out of its box", () => {
    const t = CARD_TEMPLATES.find((x) => x.id.startsWith("wed-portrait"))!;
    const p = presetFor(t.presetId)!;
    const long = contentForTemplate(t, defaultContent());
    long.event.message = "A very long message that goes on. ".repeat(12);
    const els = t.build({ width: p.width, height: p.height }, long, fakeAssets(true, t.ornaments.length)).elements;
    const photo = els.find((e) => e.type === "image" && e.assetId === "photo")!;
    const qr = els.find((e) => e.type === "image" && e.assetId === "qr")!;
    expect(qr.y + qr.height).toBeLessThanOrEqual(photo.y + 1);
    for (const e of els) if (e.type === "text") expect(e.y).toBeLessThan(photo.y);
  });

  it("uses the company logo instead of the monogram when one is uploaded", () => {
    const t = CARD_TEMPLATES.find((x) => x.id.startsWith("biz-logo-"))!;
    const p = presetFor(t.presetId)!;
    const els = t.build({ width: p.width, height: p.height }, defaultContent(), fakeAssets(true)).elements;
    expect(els.some((e) => e.type === "image" && e.assetId === "photo" && e.fit === "contain")).toBe(true);
    expect(els.some((e) => e.name === "Monogram")).toBe(false);
    const plain = t.build({ width: p.width, height: p.height }, defaultContent(), fakeAssets(false)).elements;
    expect(plain.some((e) => e.name === "Monogram")).toBe(true);
  });

  it("shows a big age on milestone birthdays", () => {
    const t = CARD_TEMPLATES.find((x) => x.category === "birthday" && x.subcategory === "30th Birthday")!;
    const p = presetFor(t.presetId)!;
    const texts = t.build({ width: p.width, height: p.height }, contentForTemplate(t, defaultContent()), fakeAssets(false)).elements.filter((e) => e.type === "text");
    expect(texts.some((e) => e.type === "text" && e.text === "30" && e.fontSize > 100)).toBe(true);
  });

  it("keeps business card text readable on its panel colours", () => {
    expect(readableOn("#0b0b0c")).toBe("#ffffff");
    expect(readableOn("#f5f2ea")).toBe("#111827");
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 0);
    for (const pal of BUSINESS_PALETTES) expect(contrastRatio(pal.ink, pal.base)).toBeGreaterThanOrEqual(4.5);
    for (const pal of [...WEDDING_PALETTES, ...ISLAMIC_PALETTES, ...PASTEL_PALETTES]) expect(contrastRatio(pal.ink, pal.swatch[0])).toBeGreaterThanOrEqual(4.5);
  });

  it("walks layout × palette pairs without repeats", () => {
    const pairs = curatedPairs(11, 12, 60);
    expect(pairs).toHaveLength(60);
    expect(new Set(pairs.map((x) => x.join(":"))).size).toBe(60);
    expect(new Set(pairs.slice(0, 11).map((x) => x[0])).size).toBe(11);
    expect(curatedPairs(2, 2, 10)).toHaveLength(4);
    // Sizes where the coprime walk cycles still reach every pair.
    expect(curatedPairs(7, 8, 56)).toHaveLength(56);
    expect(curatedPairs(7, 10, 55)).toHaveLength(55);
  });

  it("prefills each template's own defaults", () => {
    const eid = contentForTemplate(cardTemplate("eid-mubarak")!, defaultContent());
    expect(eid.event.headline).toBe("Eid Mubarak");
    expect(eid.event.venue).toBe("");
    expect(contentForTemplate(cardTemplate("nikkah-emerald")!, defaultContent()).event.headline).toBe("Nikah Ceremony");
  });

  it("encodes a vCard for business cards and a safe map link for events", () => {
    const content = defaultContent();
    expect(qrPayload({ kind: "business" }, content)).toContain("BEGIN:VCARD");
    expect(qrPayload({ kind: "event" }, content)).toMatch(/^https:\/\/maps\.google\.com/);
    expect(qrPayload({ kind: "event" }, { ...content, event: { ...content.event, mapLink: "javascript:x" } })).toBeNull();
    expect(qrPayload({ kind: "business" }, { ...content, qr: false })).toBeNull();
    expect(qrPayload({ kind: "business" }, { ...content, business: { ...content.business, name: "", phone: "" } })).toBeNull();
  });

  it("estimates wrapped lines for stacking", () => {
    expect(estimateLines("", 20, 100)).toBe(0);
    expect(estimateLines("abcd", 10, 1000)).toBe(1);
    expect(estimateLines("a".repeat(100), 10, 100)).toBe(6);
    expect(estimateLines("one\ntwo", 10, 1000)).toBe(2);
  });

  it("defines print sizes at 300 DPI", () => {
    const biz = BANNER_PRESETS.find((p) => p.id === "card-business-us")!;
    expect(biz.print).toEqual({ widthMm: 88.9, heightMm: 50.8 });
    expect([biz.width, biz.height]).toEqual([1050, 600]);
    expect(presetFor("card-invite-5x7")).toMatchObject({ width: 1500, height: 2100 });
    expect(presetFor("card-digital")?.print).toBeUndefined();
  });
});
