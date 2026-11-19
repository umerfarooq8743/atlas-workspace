import { describe, expect, it } from "vitest";
import { presetFor } from "@/config/banner-presets";
import { createImage } from "@/features/banners/canvas/elements";
import type { BannerElement, TextElement } from "@/features/banners/schemas/banner";
import { defaultContent, parseRecipients, sequenceIds, verifyLink, type CardContent, type MenuContent } from "@/features/cards/domain/content";
import { contentFor } from "@/features/cards/services/bulk";
import { qrPayload } from "@/features/cards/services/build";
import { CARD_TEMPLATES, contentForTemplate, countLines, estimateLines, type BuildAssets, type CardTemplate } from "@/features/cards/templates";
import { balanceColumns } from "@/features/cards/templates/menus";

/*
 * Behaviour of the Certificate, Menu and Promo (post/poster) engines:
 * structure, collision rules, fitting and bulk generation.
 */

const pick = (prefix: string) => CARD_TEMPLATES.find((t) => t.id.startsWith(prefix))!;
const sizeOf = (t: CardTemplate, preset = t.presetId) => {
  const p = presetFor(preset)!;
  return { width: p.width, height: p.height };
};
const fake = (size: { width: number; height: number }, opts: { photo?: boolean; qr?: boolean; ornaments?: number; lines?: BuildAssets["lines"] } = {}): BuildAssets => ({
  ornamentCount: opts.ornaments ?? 0,
  ornament: () => null,
  qr: (x, y, s) => (opts.qr === false ? null : createImage(size, "qr", { width: s, height: s }, { x, y, width: s, height: s })),
  photo: (x, y, w, h, radius, fit = "cover") => (opts.photo ? createImage(size, "photo", { width: w, height: h }, { x, y, width: w, height: h, radius, fit }) : null),
  lines: opts.lines,
});
const texts = (els: BannerElement[]) => els.filter((e): e is TextElement => e.type === "text");
const byName = (els: BannerElement[], name: string) => els.find((e) => e.name === name);

describe("certificate content helpers", () => {
  it("builds verification links with the encoded ID and only allows http(s)", () => {
    expect(verifyLink({ verifyUrl: "https://x.org/verify/{id}", certificateId: "NWA 2026/01" })).toBe("https://x.org/verify/NWA%202026%2F01");
    expect(verifyLink({ verifyUrl: "x.org/v?c={id}&again={id}", certificateId: "A1" })).toBe("https://x.org/v?c=A1&again=A1");
    expect(verifyLink({ verifyUrl: "javascript:alert('{id}')", certificateId: "A1" })).toBeNull();
    expect(verifyLink({ verifyUrl: "", certificateId: "A1" })).toBeNull();
  });

  it("counts certificate IDs up from the base, keeping prefix and width", () => {
    expect(sequenceIds("NWA-2026-0009", 3)).toEqual(["NWA-2026-0009", "NWA-2026-0010", "NWA-2026-0011"]);
    expect(sequenceIds("CERT-99", 2)).toEqual(["CERT-99", "CERT-100"]);
    expect(sequenceIds("ACME", 2)).toEqual(["ACME-0001", "ACME-0002"]);
    expect(sequenceIds("", 1)).toEqual(["CERT-0001"]);
    expect(sequenceIds("X1", 0)).toEqual([]);
  });

  it("reads recipients from pasted lines or a CSV's first column", () => {
    expect(parseRecipients("Name,Email\n\"Ayesha Rahman\",a@x.com\n  hamza ali ;x\nAYESHA RAHMAN\n\n\tSara\tAhmed")).toEqual(["Ayesha Rahman", "hamza ali"]);
    expect(parseRecipients("Full name\nA\nB\nC", 2)).toEqual(["A", "B"]);
    expect(parseRecipients("recipient\r\nOne\r\nTwo")).toEqual(["One", "Two"]);
  });

  it("gives each bulk page its own name and ID and leaves the base untouched", () => {
    const base = defaultContent();
    const pages = contentFor(base, ["Ali", "Sara"]);
    expect(pages.map((p) => [p.certificate.recipient, p.certificate.certificateId])).toEqual([
      ["Ali", "NWA-2026-0001"],
      ["Sara", "NWA-2026-0002"],
    ]);
    expect(base.certificate.recipient).toBe("Ayesha Rahman");
    expect(qrPayload({ kind: "certificate" }, pages[1]!)).toBe("https://northwind.academy/verify/NWA-2026-0002");
  });

  it("encodes the right link for every new kind", () => {
    const c = defaultContent();
    expect(qrPayload({ kind: "menu" }, c)).toBe("https://saffronhouse.pk/menu");
    expect(qrPayload({ kind: "promo" }, c)).toBe("https://northwind.studio/");
    expect(qrPayload({ kind: "promo" }, { ...c, promo: { ...c.promo, website: "" } })).toBeNull();
    expect(qrPayload({ kind: "menu" }, { ...c, qr: false })).toBeNull();
  });

  it("pre-fills each template's own sample content", () => {
    const cafe = CARD_TEMPLATES.find((t) => t.category === "menu" && t.subcategory === "Café")!;
    expect(contentForTemplate(cafe, defaultContent()).menu.restaurant).toBe("Brew & Bloom");
    const award = CARD_TEMPLATES.find((t) => t.category === "certificate" && t.subcategory === "Excellence Award")!;
    expect(contentForTemplate(award, defaultContent()).certificate).toMatchObject({ title: "Award", subtitle: "of Excellence", recipient: "Ayesha Rahman" });
  });
});

describe("text measurement", () => {
  it("uses the real measurer when the build has one, estimates otherwise", () => {
    const style = { fontId: "inter" as const, fontSize: 20, fontWeight: 500 };
    expect(countLines({}, "", style, 100, 0.5)).toBe(0);
    expect(countLines({}, "hello world", style, 1000, 0.5)).toBe(estimateLines("hello world", 20, 1000, 0.5));
    expect(countLines({ lines: () => 7 }, "hello", style, 1000, 0.5)).toBe(7);
    expect(countLines({ lines: () => 7 }, "   ", style, 1000, 0.5)).toBe(0);
    // Uppercase text is estimated in capitals.
    expect(countLines({}, "abcdefghij", { ...style, uppercase: true }, 100, 0.66)).toBe(estimateLines("ABCDEFGHIJ", 20, 100, 0.66));
  });
});

describe("certificates", () => {
  it("has a recipient, two signatures with titles, details and a verify QR, all inside the page", () => {
    for (const prefix of ["cert-guilloche-", "cert-circuit-", "cert-course-"]) {
      const t = pick(prefix);
      const s = sizeOf(t);
      const els = t.build(s, contentForTemplate(t, defaultContent()), fake(s)).elements;
      expect(byName(els, "Recipient")).toMatchObject({ text: "Ayesha Rahman" });
      for (const n of ["Signature 1", "Signer 1", "Signer title 1", "Signature 2", "Signer 2", "Signer title 2"]) expect(byName(els, n), `${prefix} ${n}`).toBeDefined();
      const details = byName(els, "Details") as TextElement;
      expect(details.text).toContain("ID NWA-2026-0001");
      expect(details.text).toContain("Northwind Academy");
      expect(els.some((e) => e.type === "image" && e.assetId === "qr")).toBe(true);
      // Details sit below every signature line and inside the page.
      const sigTitleBottom = Math.max(...[1, 2].map((i) => byName(els, `Signer title ${i}`)!.y));
      expect(details.y).toBeGreaterThan(sigTitleBottom);
      for (const e of texts(els)) expect(e.y + e.fontSize).toBeLessThan(s.height);
    }
  });

  it("uses the logo slot and skips missing signatories", () => {
    const t = pick("cert-course-");
    const s = sizeOf(t);
    const content: CardContent = { ...defaultContent(), certificate: { ...defaultContent().certificate, signer2: "" } };
    const els = t.build(s, content, fake(s, { photo: true })).elements;
    expect(els.some((e) => e.type === "image" && e.assetId === "photo" && e.fit === "contain")).toBe(true);
    expect(byName(els, "Signature 2")).toBeUndefined();
    expect(byName(els, "Signature 1")).toBeDefined();
  });

  it("works on US Letter as well as A4", () => {
    const t = pick("cert-guilloche-");
    expect(t.sizes).toEqual(["card-cert-a4", "card-cert-letter"]);
    const s = sizeOf(t, "card-cert-letter");
    const els = t.build(s, defaultContent(), fake(s)).elements;
    for (const e of texts(els)) {
      expect(e.x).toBeGreaterThanOrEqual(0);
      expect(e.x + e.width).toBeLessThanOrEqual(s.width + 1);
    }
  });
});

describe("menu column balancing", () => {
  it("splits sections in reading order and minimises the tallest column", () => {
    expect(balanceColumns([100, 100, 300], 2)).toEqual([[0, 1], [2]]);
    expect(balanceColumns([300, 100, 100], 2)).toEqual([[0], [1, 2]]);
    expect(balanceColumns([50, 50, 50, 50], 2)).toEqual([[0, 1], [2, 3]]);
    expect(balanceColumns([10, 10, 10, 10, 10, 10], 3)).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(balanceColumns([100], 3)).toEqual([[0], [], []]);
    expect(balanceColumns([], 2)).toEqual([[], []]);
    expect(balanceColumns([5, 5], 1)).toEqual([[0, 1]]);
  });

  it("never does worse than any other ordered split", () => {
    const heights = [120, 40, 260, 90, 30, 180, 75];
    const result = balanceColumns(heights, 3);
    const cost = (cols: number[][]) => Math.max(...cols.map((c) => c.reduce((s, i) => s + heights[i]!, 0)));
    let best = Infinity;
    for (let a = 0; a <= heights.length; a++) for (let b = a; b <= heights.length; b++) best = Math.min(best, Math.max(...[heights.slice(0, a), heights.slice(a, b), heights.slice(b)].map((x) => x.reduce((s, h) => s + h, 0))));
    expect(cost(result)).toBe(best);
    expect(result.flat()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("menus", () => {
  const t = pick("menu-classic-");
  const big: MenuContent = {
    ...defaultContent().menu,
    sections: Array.from({ length: 9 }, (_, i) => ({ title: `Section ${i + 1}`, items: Array.from({ length: 10 }, (_, k) => ({ name: `Dish number ${k + 1} with a longer name`, description: "Slow-cooked, served with salad and two sauces of your choice", price: "1,250" })) })),
  };

  it("lists every dish with its price, right-aligned in its column", () => {
    const s = sizeOf(t);
    const els = t.build(s, defaultContent(), fake(s)).elements;
    for (const sec of defaultContent().menu.sections)
      for (const it of sec.items) {
        const name = byName(els, it.name) as TextElement;
        const price = byName(els, `${it.name} price`) as TextElement;
        expect(name.text).toBe(it.name);
        expect(price).toMatchObject({ text: it.price, align: "right" });
        expect(price.y).toBe(name.y);
        expect(price.x).toBeGreaterThan(name.x);
      }
  });

  it("shrinks a very long menu so nothing reaches the footer", () => {
    const s = sizeOf(t);
    const els = t.build(s, { ...defaultContent(), menu: big }, fake(s)).elements;
    const footerY = (byName(els, "Footer") as TextElement).y;
    for (const e of texts(els)) if (e.name !== "Footer" && e.name !== "Note") expect(e.y + e.fontSize, e.name).toBeLessThan(footerY);
  });

  it("grows a short menu but keeps it within the page", () => {
    const s = sizeOf(t);
    const tiny = { ...defaultContent().menu, sections: [{ title: "Drinks", items: [{ name: "Tea", description: "", price: "100" }] }] };
    const els = t.build(s, { ...defaultContent(), menu: tiny }, fake(s)).elements;
    const tea = byName(els, "Tea") as TextElement;
    const normal = byName(t.build(s, defaultContent(), fake(s)).elements, "Chicken Samosa") as TextElement;
    expect(tea.fontSize).toBeGreaterThan(normal.fontSize);
    expect(tea.fontSize).toBeLessThanOrEqual(Math.ceil(normal.fontSize * 1.6) + 1);
  });

  it("follows the real measurer: a dish measured as three lines pushes the next dish down", () => {
    const s = sizeOf(t);
    const content = defaultContent();
    const est: NonNullable<BuildAssets["lines"]> = (text, style, width) => estimateLines(text, style.fontSize, width, 0.56);
    const normal = t.build(s, content, fake(s, { lines: est })).elements;
    const tall = t.build(s, content, fake(s, { lines: (text, style, width) => (text === "Chicken Samosa" ? 3 : est(text, style, width)) })).elements;
    const gap = (els: BannerElement[]) => byName(els, "Dahi Bhallay")!.y - byName(els, "Chicken Samosa")!.y;
    expect(gap(tall)).toBeGreaterThan(gap(normal));
  });

  it("adapts columns to the size: one on a DL card, three on a TV board", () => {
    const xsOf = (preset: string) => {
      const s = sizeOf(t, preset);
      const els = t.build(s, defaultContent(), fake(s)).elements;
      return new Set(defaultContent().menu.sections.map((sec) => byName(els, `Section ${sec.title}`)!.x));
    };
    expect(xsOf("card-menu-dl").size).toBe(1);
    expect(xsOf("card-menu-board").size).toBe(3);
    expect(xsOf("card-menu-a4").size).toBe(2);
  });
});

describe("posts and posters", () => {
  it("keeps text clear of the offer sticker and the QR code", () => {
    for (const prefix of ["post-bold-offer-", "post-pop-"]) {
      const t = pick(prefix);
      const s = sizeOf(t);
      const els = t.build(s, contentForTemplate(t, defaultContent()), fake(s)).elements;
      const badge = byName(els, "Offer badge")!;
      const qr = els.find((e) => e.type === "image" && e.assetId === "qr")!;
      for (const e of texts(els)) {
        if (e.name === "Offer") continue;
        expect(e.x + e.width, `${prefix} ${e.name}`).toBeLessThanOrEqual(badge.x + 1);
        expect(e.y + e.fontSize, `${prefix} ${e.name}`).toBeLessThan(qr.y);
      }
    }
  });

  it("shrinks a very long headline until everything fits its area", () => {
    const t = pick("post-minimal-");
    const s = sizeOf(t);
    const long = { ...defaultContent(), promo: { ...defaultContent().promo, headline: "An extraordinarily long headline that would never fit on a single square post at full size ".repeat(3) } };
    const els = t.build(s, long, fake(s)).elements;
    const footer = byName(els, "Footer") as TextElement;
    expect(footer.y + footer.fontSize).toBeLessThan(s.height);
    const normal = byName(t.build(s, defaultContent(), fake(s)).elements, "Headline") as TextElement;
    expect((byName(els, "Headline") as TextElement).fontSize).toBeLessThan(normal.fontSize);
  });

  it("shows a photo hint until a product photo is added", () => {
    const t = pick("post-split-");
    const s = sizeOf(t);
    expect(byName(t.build(s, defaultContent(), fake(s)).elements, "Photo hint")).toBeDefined();
    const withPhoto = t.build(s, defaultContent(), fake(s, { photo: true })).elements;
    expect(byName(withPhoto, "Photo hint")).toBeUndefined();
    expect(withPhoto.some((e) => e.type === "image" && e.assetId === "photo")).toBe(true);
  });

  it("adapts one design to square, portrait, story and poster sizes", () => {
    const t = pick("poster-");
    expect(t.sizes).toContain("card-poster-18x24");
    for (const preset of [...t.sizes!, "instagram-post", "instagram-portrait"]) {
      const s = sizeOf(t, preset);
      const els = t.build(s, contentForTemplate(t, defaultContent()), fake(s)).elements;
      expect(byName(els, "Headline"), preset).toBeDefined();
      for (const e of texts(els)) {
        expect(e.x).toBeGreaterThanOrEqual(0);
        expect(e.y + e.fontSize, `${preset} ${e.name}`).toBeLessThanOrEqual(s.height);
      }
    }
  });

  it("drops the QR band when there is no website", () => {
    const t = pick("post-bold-offer-");
    const s = sizeOf(t);
    const c = { ...defaultContent(), promo: { ...defaultContent().promo, website: "" } };
    const els = t.build(s, c, fake(s)).elements;
    const withQr = t.build(s, defaultContent(), fake(s)).elements;
    const bottom = (xs: BannerElement[]) => Math.max(...texts(xs).filter((e) => e.name !== "Offer").map((e) => e.y));
    expect(bottom(els)).toBeGreaterThanOrEqual(bottom(withQr));
  });
});
