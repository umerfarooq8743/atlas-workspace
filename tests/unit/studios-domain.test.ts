import { describe, expect, it } from "vitest";
import { hexToHsl, hslToHex, pickBrandColor } from "@/features/invoices/domain/brand";
import { computeTotals, currencyDecimals, effectiveStatus, formatDate, formatMoney, formatPercent, formatQuantity, invoiceTitle, nextNumber, STATUS_META } from "@/features/invoices/domain/calc";
import { convertDocument, draftFromHistory, invoicesToCsv, invoiceStats, readinessIssues } from "@/features/invoices/domain/smart";
import { createInvoice, createLineItem, type InvoiceDocument, type Party } from "@/features/invoices/schemas/invoice";
import { buildVCard, compactDate, formatEventDate, initials, safeMapLink } from "@/features/cards/domain/content";
import { layoutSheet } from "@/features/cards/domain/imposition";

/*
 * Targeted tests written from a Stryker run on the Invoice and Card Studio
 * domain logic: each block pins down behaviour that surviving mutants
 * showed was previously unchecked (per-line maths, boundaries, exact
 * wording and coordinates).
 */

const party = (name = "", extra: Partial<Party> = {}): Party => ({ name, email: "", phone: "", address: "", taxId: "", website: "", ...extra });
const inv = (patch: Partial<InvoiceDocument> = {}) => createInvoice({ issueDate: "2026-11-01", ...patch });

/* --------------------------------- calc.ts ----------------------------------- */

describe("invoice maths, line by line", () => {
  it("spreads an amount discount by each line's share and taxes each line at its own rate", () => {
    const t = computeTotals(inv({ items: [createLineItem({ quantity: 1, unitPrice: 100, taxPct: 10 }), createLineItem({ quantity: 1, unitPrice: 300, taxPct: 20 })], discount: { type: "amount", value: 40 } }));
    expect(t.invoiceDiscount).toBe(40);
    expect(t.taxes).toEqual([
      { rate: 10, taxable: 90, amount: 9 },
      { rate: 20, taxable: 270, amount: 54 },
    ]);
    expect(t.tax).toBe(63);
    expect(t.total).toBe(360 + 63);
  });

  it("treats an amount discount as money, not a percentage", () => {
    const t = computeTotals(inv({ items: [createLineItem({ quantity: 1, unitPrice: 1000 })], discount: { type: "amount", value: 30 } }));
    expect(t.invoiceDiscount).toBe(30);
    expect(t.total).toBe(970);
  });

  it("caps a percentage discount at 100%", () => {
    const t = computeTotals(inv({ items: [createLineItem({ quantity: 1, unitPrice: 50 })], discount: { type: "percent", value: 100 } }));
    expect(t.invoiceDiscount).toBe(50);
    expect(t.total).toBe(0);
  });

  it("puts the rounding remainder on the last line that has value, never on an empty line", () => {
    const t = computeTotals(
      inv({
        items: [createLineItem({ quantity: 1, unitPrice: 10, taxPct: 10 }), createLineItem({ quantity: 1, unitPrice: 10, taxPct: 20 }), createLineItem({ quantity: 1, unitPrice: 10, taxPct: 30 }), createLineItem({ quantity: 0, unitPrice: 99, taxPct: 40 })],
        discount: { type: "amount", value: 10 },
      }),
    );
    // 10 split as 3.33 + 3.33 + 3.34; the zero line gets nothing.
    expect(t.taxes).toEqual([
      { rate: 10, taxable: 6.67, amount: 0.67 },
      { rate: 20, taxable: 6.67, amount: 1.33 },
      { rate: 30, taxable: 6.66, amount: 2 },
    ]);
    expect(t.taxable).toBe(20);
  });

  it("merges lines with the same rate, lists rates in ascending order and skips 0%", () => {
    const t = computeTotals(inv({ items: [createLineItem({ quantity: 1, unitPrice: 100, taxPct: 17 }), createLineItem({ quantity: 1, unitPrice: 100, taxPct: 0 }), createLineItem({ quantity: 2, unitPrice: 50, taxPct: 5 }), createLineItem({ quantity: 1, unitPrice: 200, taxPct: 17 })] }));
    expect(t.taxes).toEqual([
      { rate: 5, taxable: 100, amount: 5 },
      { rate: 17, taxable: 300, amount: 51 },
    ]);
  });

  it("formats money, quantities, percentages and dates", () => {
    expect(formatMoney(1234.5, "USD")).toBe("$1,234.50");
    expect(formatMoney(1234.5, "JPY")).toBe("¥1,235");
    expect(formatMoney(5, "ABCD")).toBe("ABCD 5.00");
    expect(currencyDecimals("ABCD")).toBe(2);
    expect(currencyDecimals("BHD")).toBe(3);
    expect(formatQuantity(1234.5678)).toBe("1,234.568");
    expect(formatPercent(12.5)).toBe("12.5%");
    expect(formatPercent(7)).toBe("7%");
    expect(formatDate("2026-03-05")).toBe("Mar 5, 2026");
    for (const bad of ["", "2026-3-5", "x2026-03-05", "2026-03-05x", "abcd-ef-gh", "26-03-05", "2026-03-5"]) expect(formatDate(bad)).toBe("");
  });

  it("knows every status label and tone", () => {
    expect(STATUS_META).toEqual({
      draft: { label: "Draft", tone: "neutral" },
      sent: { label: "Sent", tone: "primary" },
      partial: { label: "Part paid", tone: "warning" },
      paid: { label: "Paid", tone: "success" },
      overdue: { label: "Overdue", tone: "destructive" },
      void: { label: "Void", tone: "outline" },
      expired: { label: "Expired", tone: "warning" },
      accepted: { label: "Accepted", tone: "success" },
    });
  });
});

describe("status boundaries", () => {
  const item = [createLineItem({ quantity: 1, unitPrice: 100 })];
  const t = (d: InvoiceDocument) => computeTotals(d);

  it("is not overdue on the due date itself", () => {
    const d = inv({ items: item, status: "sent", dueDate: "2026-11-10" });
    expect(effectiveStatus(d, t(d), "2026-11-10")).toBe("sent");
    expect(effectiveStatus(d, t(d), "2026-11-11")).toBe("overdue");
  });

  it("receipts are always paid and void wins over everything", () => {
    const r = inv({ items: item, docType: "receipt", status: "draft" });
    expect(effectiveStatus(r, t(r), "2026-11-10")).toBe("paid");
    const v = inv({ items: item, docType: "receipt", status: "void" });
    expect(effectiveStatus(v, t(v), "2026-11-10")).toBe("void");
  });

  it("quotes: draft stays draft even after the date, sent expires only after it, declined is void", () => {
    const q = inv({ items: item, docType: "quote", status: "draft", dueDate: "2026-11-01" });
    expect(effectiveStatus(q, t(q), "2026-12-01")).toBe("draft");
    const sent = { ...q, status: "sent" as const };
    expect(effectiveStatus(sent, t(sent), "2026-11-01")).toBe("sent");
    expect(effectiveStatus(sent, t(sent), "2026-11-02")).toBe("expired");
    expect(effectiveStatus({ ...q, status: "void" }, t(q), "2026-11-02")).toBe("void");
    const undated = { ...sent, dueDate: "" };
    expect(effectiveStatus(undated, t(undated), "2030-01-01")).toBe("sent");
  });

  it("a zero-total invoice is not paid just because nothing is owed", () => {
    const zero = inv({ items: [createLineItem({ quantity: 1, unitPrice: 0 })], status: "sent", dueDate: "2026-12-01" });
    expect(effectiveStatus(zero, t(zero), "2026-11-10")).toBe("sent");
    const undated = inv({ items: item, status: "sent", dueDate: "" });
    expect(effectiveStatus(undated, t(undated), "2030-01-01")).toBe("sent");
  });

  it("numbers and titles ignore stray whitespace", () => {
    expect(nextNumber("invoice", [inv({ number: "  INV-0007  " })])).toBe("INV-0008");
    expect(invoiceTitle({ docType: "invoice", number: "  ", client: party("  Acme  ") })).toBe("Invoice · Acme");
    expect(invoiceTitle({ docType: "quote", number: " QUO-0001 ", client: party("") })).toBe("QUO-0001");
  });
});

/* --------------------------------- smart.ts ---------------------------------- */

describe("smart drafting details", () => {
  it("uses the most recently updated document, not the first in the list", () => {
    const old = inv({ number: "INV-0001", currency: "EUR", terms: "net7", updatedAt: 1, items: [createLineItem({ taxPct: 5 })] });
    const recent = inv({ number: "INV-0002", currency: "AED", terms: "net30", updatedAt: 9, items: [createLineItem({ taxPct: 17 })] });
    const draft = draftFromHistory("invoice", [old, recent], "2026-11-18");
    expect(draft.currency).toBe("AED");
    expect(draft.terms).toBe("net30");
    expect(draft.items[0]!.taxPct).toBe(17);
    expect(draft.status).toBe("draft");
    expect(draft.termsText).toBe("Payment is due by the date above. Thank you for your business.");
  });

  it("falls back to sensible defaults with no history or custom terms", () => {
    const fresh = draftFromHistory("invoice", [], "2026-11-18");
    expect(fresh.terms).toBe("net15");
    expect(fresh.currency).toBe("USD");
    expect(fresh.items[0]!.taxPct).toBe(0);
    const custom = draftFromHistory("invoice", [inv({ terms: "custom" })], "2026-11-18");
    expect(custom.terms).toBe("net15");
    expect(custom.dueDate).toBe("2026-12-03");
  });

  it("drafts receipts as paid on receipt", () => {
    const r = draftFromHistory("receipt", [inv({ terms: "net30" })], "2026-11-18");
    expect(r.terms).toBe("receipt");
    expect(r.status).toBe("paid");
    expect(r.dueDate).toBe("2026-11-18");
    expect(r.termsText).toBe("Thank you. This receipt confirms payment in full.");
  });

  it("converting keeps payments for invoices, clears them for receipts, and resets custom terms", () => {
    const src = inv({ number: "INV-0004", terms: "custom", dueDate: "2026-12-24", amountPaid: 40, items: [createLineItem({ quantity: 1, unitPrice: 100 })] });
    const asInvoice = convertDocument(src, "proforma", [src], "2026-11-18");
    expect(asInvoice.amountPaid).toBe(40);
    expect(asInvoice.status).toBe("draft");
    expect(asInvoice.terms).toBe("net15");
    expect(asInvoice.dueDate).toBe("2026-12-03");
    const receipt = convertDocument(src, "receipt", [src], "2026-11-18");
    expect(receipt.amountPaid).toBe(0);
    expect(receipt.status).toBe("paid");
    const keepTerms = convertDocument({ ...src, terms: "net7" }, "invoice", [src], "2026-11-18");
    expect(keepTerms.terms).toBe("net7");
    expect(keepTerms.dueDate).toBe("2026-11-25");
  });

  it("stats: drafts and proforma never count, partial counts as outstanding, receipts count as paid on their date", () => {
    const one = [createLineItem({ quantity: 1, unitPrice: 100 })];
    const docs = [
      inv({ items: one, status: "draft", dueDate: "2026-12-01" }),
      inv({ items: one, docType: "proforma", status: "sent", dueDate: "2026-12-01" }),
      inv({ items: one, status: "sent", dueDate: "2026-12-01", amountPaid: 30 }),
      inv({ items: one, docType: "receipt", issueDate: "2026-11-05" }),
      inv({ items: one, docType: "receipt", issueDate: "2026-10-05" }),
      inv({ items: one, status: "paid", paidAt: Date.UTC(2026, 9, 3, 12), amountPaid: 100, issueDate: "2025-12-01" }),
      inv({ items: one, docType: "quote", status: "draft" }),
      inv({ items: one, docType: "quote", status: "paid" }),
    ];
    const s = invoiceStats(docs, "2026-11-18");
    expect(s.currency).toBe("USD");
    expect(s.otherCurrencies).toBe(0);
    expect(s.outstanding).toBe(70);
    expect(s.overdue).toBe(0);
    expect(s.paidThisMonth).toBe(100);
    // Only invoices issued this year: draft (100) + partial (100); 2025 and receipts excluded.
    expect(s.invoicedThisYear).toBe(200);
    expect(s.openQuotes).toBe(1);
  });

  it("stats pick the most-used currency and default to USD when empty", () => {
    expect(invoiceStats([], "2026-11-18")).toMatchObject({ currency: "USD", otherCurrencies: 0, outstanding: 0 });
    const docs = [inv({ currency: "PKR" }), inv({ currency: "PKR" }), inv({ currency: "USD" }), inv({ currency: "AED" })];
    expect(invoiceStats(docs, "2026-11-18")).toMatchObject({ currency: "PKR", otherCurrencies: 2 });
  });

  it("CSV keeps negative balances as numbers and quotes commas", () => {
    const over = inv({ number: "INV-0009", client: party("Acme, Inc."), items: [createLineItem({ quantity: 1, unitPrice: 10 })], amountPaid: 15, status: "sent" });
    const row = invoicesToCsv([over], "2026-11-18").split("\r\n")[1]!;
    expect(row).toBe('Invoice,INV-0009,"Acme, Inc.",2026-11-01,,USD,10,0,10,15,-5,Paid');
  });

  it("readiness lists each problem in plain words", () => {
    const blank = inv({ number: "", items: [createLineItem()], dueDate: "", sender: party(""), client: party("") });
    expect(readinessIssues(blank)).toEqual([
      { level: "error", message: "Add your business name." },
      { level: "error", message: "Add who this invoice is for." },
      { level: "error", message: "Give it a number." },
      { level: "error", message: "Describe at least one line item." },
      { level: "error", message: "The total is zero." },
      { level: "info", message: "Set a due date so it can be tracked." },
      { level: "info", message: "Tell the client how to pay." },
    ]);
    const almost = inv({ number: "INV-1", sender: party("Me"), client: party("You"), items: [createLineItem({ description: "Work", quantity: 1, unitPrice: 50 }), createLineItem({ description: "  " })], dueDate: "2026-10-01", amountPaid: 80, payment: { instructions: "", link: "https://pay", showQr: true } });
    expect(readinessIssues(almost)).toEqual([
      { level: "info", message: "Some line items have no description." },
      { level: "error", message: "The due date is before the issue date." },
      { level: "info", message: "Amount paid is more than the total." },
    ]);
    const quote = inv({ docType: "quote", number: "Q", sender: party("Me"), client: party("You"), items: [createLineItem({ description: "x", quantity: 1, unitPrice: 5 })], dueDate: "" });
    expect(readinessIssues(quote)).toEqual([]);
    const proforma = { ...quote, docType: "proforma" as const };
    expect(readinessIssues(proforma)).toEqual([{ level: "info", message: "Set a due date so it can be tracked." }]);
    const paid = inv({ number: "I", sender: party("Me"), client: party("You"), items: [createLineItem({ description: "x", quantity: 1, unitPrice: 5 })], dueDate: "2026-11-02", payment: { instructions: "Bank", link: "", showQr: false }, amountPaid: 5 });
    expect(readinessIssues(paid)).toEqual([]);
  });
});

/* --------------------------------- brand.ts ---------------------------------- */

describe("brand colour maths", () => {
  it("converts hex to HSL across the colour wheel", () => {
    const close = (hex: string, h: number, s: number, l: number) => {
      const v = hexToHsl(hex);
      expect(v.h).toBeCloseTo(h, 1);
      expect(v.s).toBeCloseTo(s, 2);
      expect(v.l).toBeCloseTo(l, 2);
    };
    close("#ff0000", 0, 1, 0.5);
    close("#00ff00", 120, 1, 0.5);
    close("#0000ff", 240, 1, 0.5);
    close("#ff00ff", 300, 1, 0.5);
    close("#ff8080", 0, 1, 0.751);
    close("#400000", 0, 1, 0.125);
    close("#336699", 210, 0.5, 0.4);
    close("#99cc33", 80, 0.6, 0.5);
    close("#cc3399", 320, 0.6, 0.5);
  });

  it("converts HSL back to hex", () => {
    expect(hslToHex(0, 1, 0.5)).toBe("#ff0000");
    expect(hslToHex(120, 1, 0.25)).toBe("#008000");
    expect(hslToHex(240, 0.5, 0.5)).toBe("#4040bf");
    expect(hslToHex(300, 1, 0.75)).toBe("#ff80ff");
    expect(hslToHex(210, 0.5, 0.4)).toBe("#336699");
  });

  it("applies each threshold at its exact boundary", () => {
    expect(pickBrandColor([{ hex: "#2563eb", share: 0.02 }])).toBe("#2563eb");
    expect(pickBrandColor([{ hex: "#2563eb", share: 0.019 }])).toBeNull();
    // Too light, too dark, too grey.
    expect(pickBrandColor([{ hex: "#fde8ec", share: 0.5 }])).toBeNull();
    expect(pickBrandColor([{ hex: "#140303", share: 0.5 }])).toBeNull();
    expect(pickBrandColor([{ hex: "#7a6f70", share: 0.5 }])).toBeNull();
    // Vivid-but-light colours are darkened to 50% lightness; mid-tones are kept.
    expect(pickBrandColor([{ hex: "#f472b6", share: 0.5 }])).toBe(hslToHex(hexToHsl("#f472b6").h, hexToHsl("#f472b6").s, 0.5));
    expect(pickBrandColor([{ hex: "#db2777", share: 0.5 }])).toBe("#db2777");
  });

  it("weighs vividness against how much of the logo a colour covers", () => {
    // A tiny vivid accent loses to a large, still-saturated brand colour.
    expect(pickBrandColor([{ hex: "#ef4444", share: 0.03 }, { hex: "#1d4ed8", share: 0.6 }])).toBe("#1d4ed8");
    // Equal coverage: the more saturated colour wins.
    expect(pickBrandColor([{ hex: "#8a5a5a", share: 0.3 }, { hex: "#c81e1e", share: 0.3 }])).toBe("#c81e1e");
    // Equal scores keep the first (stable).
    expect(pickBrandColor([{ hex: "#2563eb", share: 0.3 }, { hex: "#2563eb", share: 0.3 }])).toBe("#2563eb");
  });
});

/* --------------------------- cards: content.ts ------------------------------- */

describe("card content edge cases", () => {
  it("rejects dates with anything around them", () => {
    expect(formatEventDate("2026-12-18x")).toBe("");
    expect(formatEventDate("x2026-12-18")).toBe("");
    expect(compactDate("2026-12-18")).toBe("18 · 12 · 2026");
  });

  it("trims every vCard field and drops empty ones entirely", () => {
    const v = buildVCard({ name: "  Ayaan   Malik  ", title: "  ", company: " Northwind ", phone: " +92 (300) 123-4567 ", email: " a@b.co ", website: " example.com/path?x=http://y ", address: "  ", tagline: "" });
    expect(v.split("\r\n")).toEqual([
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Malik;Ayaan;;;",
      "FN:Ayaan   Malik",
      "ORG:Northwind",
      "TEL;TYPE=CELL:+923001234567",
      "EMAIL;TYPE=INTERNET:a@b.co",
      "URL:https://example.com/path?x=http://y",
      "END:VCARD",
    ]);
    expect(buildVCard({ name: "", title: "", company: "  Acme ", phone: "", email: "", website: "", address: "", tagline: "" })).toContain("FN:Acme");
    expect(buildVCard({ name: "", title: "", company: "", phone: "", email: "", website: "HTTPS://x.io", address: "", tagline: "" }).split("\r\n")).toContain("URL:HTTPS://x.io");
  });

  it("map links: trims, keeps http(s) only, and handles colons later in the URL", () => {
    expect(safeMapLink("  https://x.com/a  ")).toBe("https://x.com/a");
    expect(safeMapLink("http://x.com")).toBe("http://x.com/");
    expect(safeMapLink("maps.google.com/?q=a:b")).toBe("https://maps.google.com/?q=a:b");
    expect(safeMapLink("ftp://files.example.com")).toBeNull();
    expect(safeMapLink("mailto:a@b.co")).toBeNull();
    expect(safeMapLink("")).toBeNull();
  });

  it("initials ignore extra spaces", () => {
    expect(initials("  ayaan   malik  ")).toBe("AM");
  });
});

/* -------------------------- cards: imposition.ts ----------------------------- */

describe("print sheet coordinates", () => {
  it("centres the 2 × 5 business-card grid on A4", () => {
    const l = layoutSheet(88.9, 50.8, "a4");
    expect(l.placements[0]!.x).toBeCloseTo(16.1, 9);
    expect(l.placements[0]!.y).toBeCloseTo(21.5, 9);
    expect([l.placements[0]!.width, l.placements[0]!.height]).toEqual([88.9, 50.8]);
    expect(l.placements[1]!.x).toBeCloseTo(105, 9);
    expect(l.placements[2]!.y).toBeCloseTo(72.3, 9);
    expect(l.placements[9]!.x + 88.9).toBeCloseTo(193.9, 9);
    expect(l.placements[9]!.y + 50.8).toBeCloseTo(275.5, 9);
    // Marks sit 1.5 mm outside the grid and are 4 mm long.
    expect(l.marks).toContainEqual([16.1, 16, 16.1, 20]);
    expect(l.marks).toContainEqual([16.1, 277, 16.1, 281]);
    expect(l.marks).toContainEqual([10.6, 21.5, 14.6, 21.5]);
    expect(l.marks).toContainEqual([195.4, 21.5, 199.4, 21.5]);
  });

  it("honours the gap between cards", () => {
    const l = layoutSheet(88.9, 50.8, "a4", 5);
    expect([l.columns, l.rows]).toEqual([2, 5]);
    expect(l.placements[1]!.x - l.placements[0]!.x).toBeCloseTo(93.9, 9);
    expect(l.placements[2]!.y - l.placements[0]!.y).toBeCloseTo(55.8, 9);
    expect(l.placements[0]!.x).toBeCloseTo((210 - (2 * 88.9 + 5)) / 2, 9);
  });

  it("keeps an 8 mm margin and prefers portrait on ties", () => {
    expect(layoutSheet(197, 283, "a4").placements).toHaveLength(0);
    expect(layoutSheet(194, 281, "a4").placements).toHaveLength(1);
    const square = layoutSheet(100, 100, "a4");
    expect(square.placements).toHaveLength(2);
    expect(square.pageWidth).toBe(210);
  });
});
