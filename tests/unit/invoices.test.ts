import { beforeEach, describe, expect, it } from "vitest";
import { addDays, computeTotals, currencyDecimals, dueDateFor, effectiveStatus, formatMoney, invoiceTitle, nextNumber, roundTo } from "@/features/invoices/domain/calc";
import { convertDocument, draftFromHistory, invoicesToCsv, invoiceStats, knownClients, readinessIssues, sampleInvoice } from "@/features/invoices/domain/smart";
import { createInvoice, createLineItem, invoiceRepository, type InvoiceDocument } from "@/features/invoices/schemas/invoice";
import { buildBackup, importCounts, parseImport } from "@/features/documents/services/library";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";

beforeEach(() => {
  __setStorageForTesting(createMemoryAdapter());
});

const inv = (patch: Partial<InvoiceDocument> = {}) => createInvoice({ issueDate: "2026-11-01", ...patch });

describe("invoice totals", () => {
  it("adds lines, line discounts, tax and shipping", () => {
    const t = computeTotals(
      inv({
        currency: "USD",
        items: [createLineItem({ quantity: 2, unitPrice: 100, taxPct: 10 }), createLineItem({ quantity: 1, unitPrice: 50, discountPct: 20 })],
        shipping: 15,
      }),
    );
    expect(t.subtotal).toBe(250);
    expect(t.lineDiscounts).toBe(10);
    expect(t.tax).toBe(20);
    expect(t.total).toBe(250 - 10 + 20 + 15);
    expect(t.lines.map((l) => l.amount)).toEqual([200, 40]);
  });

  it("taxes the amount after an invoice-level discount", () => {
    const t = computeTotals(inv({ items: [createLineItem({ quantity: 1, unitPrice: 1000, taxPct: 17 })], discount: { type: "percent", value: 10 } }));
    expect(t.invoiceDiscount).toBe(100);
    expect(t.tax).toBe(153);
    expect(t.total).toBe(1053);
  });

  it("spreads a fixed discount across lines and keeps cents consistent", () => {
    const t = computeTotals(
      inv({
        items: [createLineItem({ quantity: 1, unitPrice: 33.33, taxPct: 5 }), createLineItem({ quantity: 1, unitPrice: 66.67, taxPct: 20 })],
        discount: { type: "amount", value: 10 },
      }),
    );
    expect(t.invoiceDiscount).toBe(10);
    expect(t.taxable).toBe(90);
    const taxTotal = t.taxes.reduce((s, x) => s + x.amount, 0);
    expect(roundTo(taxTotal, 2)).toBe(t.tax);
    expect(t.total).toBe(roundTo(90 + t.tax, 2));
  });

  it("never discounts below zero and tracks payments", () => {
    const t = computeTotals(inv({ items: [createLineItem({ quantity: 1, unitPrice: 40 })], discount: { type: "amount", value: 500 }, amountPaid: 0 }));
    expect(t.total).toBe(0);
    const p = computeTotals(inv({ items: [createLineItem({ quantity: 3, unitPrice: 100 })], amountPaid: 120 }));
    expect(p.balance).toBe(180);
  });

  it("respects currency minor units", () => {
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("KWD")).toBe(3);
    const t = computeTotals(inv({ currency: "JPY", items: [createLineItem({ quantity: 3, unitPrice: 333.4 })] }));
    expect(t.total).toBe(1000);
    expect(formatMoney(1234.5, "USD")).toBe("$1,234.50");
  });

  it("rounds half up reliably", () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(Number.NaN, 2)).toBe(0);
  });
});

describe("dates, status and numbering", () => {
  it("derives due dates from terms", () => {
    expect(addDays("2026-12-25", 15)).toBe("2027-01-09");
    expect(dueDateFor("2026-11-01", "net30", "")).toBe("2026-12-01");
    expect(dueDateFor("2026-11-01", "custom", "2026-11-20")).toBe("2026-11-20");
  });

  it("derives overdue, partial, paid, expired and accepted", () => {
    const base = inv({ items: [createLineItem({ quantity: 1, unitPrice: 100 })], status: "sent", dueDate: "2026-11-10" });
    const t = computeTotals(base);
    expect(effectiveStatus(base, t, "2026-11-05")).toBe("sent");
    expect(effectiveStatus(base, t, "2026-11-11")).toBe("overdue");
    expect(effectiveStatus({ ...base, status: "draft" }, t, "2026-11-11")).toBe("draft");
    expect(effectiveStatus(base, computeTotals({ ...base, amountPaid: 40 }), "2026-11-05")).toBe("partial");
    expect(effectiveStatus(base, computeTotals({ ...base, amountPaid: 100 }), "2026-11-11")).toBe("paid");
    const quote = { ...base, docType: "quote" as const };
    expect(effectiveStatus(quote, t, "2026-11-11")).toBe("expired");
    expect(effectiveStatus({ ...quote, status: "paid" }, t, "2026-11-11")).toBe("accepted");
  });

  it("continues numbering per document type and keeps padding", () => {
    const history = [inv({ number: "INV-0009" }), inv({ number: "INV-0003" }), inv({ docType: "quote", number: "QUO-12" }), inv({ number: "custom" })];
    expect(nextNumber("invoice", history)).toBe("INV-0010");
    expect(nextNumber("quote", history)).toBe("QUO-0013");
    expect(nextNumber("receipt", history)).toBe("RCT-0001");
    expect(nextNumber("invoice", [inv({ number: "INV-99999" })])).toBe("INV-100000");
  });

  it("titles documents by number and client", () => {
    expect(invoiceTitle({ docType: "invoice", number: "INV-0001", client: { name: "Acme", email: "", phone: "", address: "", taxId: "", website: "" } })).toBe("INV-0001 · Acme");
  });
});

describe("smart drafting", () => {
  it("reuses the latest business details, currency and branding", () => {
    const prev = inv({ number: "INV-0004", currency: "PKR", sender: { name: "Rafay Studio", email: "a@b.co", phone: "", address: "Karachi", taxId: "", website: "" }, branding: { template: "bold", accent: "#0f766e", logo: null, logoSize: "md" }, updatedAt: 10 });
    const draft = draftFromHistory("invoice", [prev], "2026-11-18");
    expect(draft.number).toBe("INV-0005");
    expect(draft.currency).toBe("PKR");
    expect(draft.sender.name).toBe("Rafay Studio");
    expect(draft.branding.template).toBe("bold");
    expect(draft.client.name).toBe("");
    expect(draft.dueDate).toBe("2026-12-03");
  });

  it("converts a quote into an invoice with a new number and reference", () => {
    const quote = inv({ docType: "quote", number: "QUO-0002", client: { name: "Acme", email: "", phone: "", address: "", taxId: "", website: "" }, items: [createLineItem({ description: "Logo", quantity: 1, unitPrice: 500 })] });
    const invoice = convertDocument(quote, "invoice", [quote, inv({ number: "INV-0007" })], "2026-11-18");
    expect(invoice.id).not.toBe(quote.id);
    expect(invoice.number).toBe("INV-0008");
    expect(invoice.reference).toBe("QUO-0002");
    expect(invoice.items[0].id).not.toBe(quote.items[0].id);
    expect(invoice.items[0].description).toBe("Logo");
    expect(invoice.status).toBe("draft");
  });

  it("remembers distinct clients, newest first", () => {
    const a = inv({ client: { name: "Acme", email: "old@acme.com", phone: "", address: "", taxId: "", website: "" }, updatedAt: 1 });
    const b = inv({ client: { name: "acme ", email: "new@acme.com", phone: "", address: "", taxId: "", website: "" }, updatedAt: 2 });
    const c = inv({ client: { name: "Globex", email: "", phone: "", address: "", taxId: "", website: "" }, updatedAt: 3 });
    expect(knownClients([a, b, c]).map((x) => x.email || x.name)).toEqual(["Globex", "new@acme.com"]);
  });

  it("flags what's missing before sending and passes a complete sample", () => {
    const blank = draftFromHistory("invoice", [], "2026-11-18");
    expect(readinessIssues(blank).filter((i) => i.level === "error").length).toBeGreaterThanOrEqual(3);
    expect(readinessIssues(sampleInvoice([], "2026-11-18"))).toEqual([]);
  });
});

describe("insights and export", () => {
  it("adds up outstanding, overdue and paid in the main currency only", () => {
    const item = [createLineItem({ quantity: 1, unitPrice: 100 })];
    const docs = [
      inv({ items: item, status: "sent", dueDate: "2026-12-01" }),
      inv({ items: item, status: "sent", dueDate: "2026-11-05" }),
      inv({ items: item, status: "paid", paidAt: Date.UTC(2026, 10, 10, 12), amountPaid: 100 }),
      inv({ items: item, status: "sent", currency: "EUR", dueDate: "2026-11-05" }),
      inv({ items: item, docType: "quote", status: "sent", dueDate: "2026-12-30" }),
    ];
    const s = invoiceStats(docs, "2026-11-18");
    expect(s.currency).toBe("USD");
    expect(s.otherCurrencies).toBe(1);
    expect(s.outstanding).toBe(200);
    expect(s.overdue).toBe(100);
    expect(s.overdueCount).toBe(1);
    expect(s.paidThisMonth).toBe(100);
    expect(s.openQuotes).toBe(1);
  });

  it("writes spreadsheet-safe CSV", () => {
    const csv = invoicesToCsv([inv({ number: "INV-0001", client: { name: "=HYPERLINK(\"x\")", email: "", phone: "", address: "", taxId: "", website: "" }, items: [createLineItem({ quantity: 1, unitPrice: 10 })] })], "2026-11-18");
    expect(csv.split("\r\n")[0]).toContain("Balance");
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe("storage and backups", () => {
  it("rejects remote or oversized images instead of storing them", () => {
    const outcome = invoiceRepository.validate({ ...inv(), branding: { template: "modern", accent: "#6d5dfc", logo: "https://evil.example/logo.png" } });
    expect(outcome.ok).toBe(true);
    expect(outcome.value?.branding.logo).toBeNull();
    expect(invoiceRepository.validate({ ...inv(), currency: "XXX" }).ok).toBe(false);
    expect(invoiceRepository.validate({ ...inv(), items: [{ ...createLineItem(), quantity: -1 }] }).ok).toBe(false);
  });

  it("round-trips through a workspace backup", async () => {
    const saved = await invoiceRepository.create(sampleInvoice([], "2026-11-18"));
    const backup = await buildBackup();
    expect(backup.documents.invoices).toHaveLength(1);
    const parsed = parseImport(JSON.stringify(backup), "backup.json");
    expect(importCounts(parsed).invoices).toBe(1);
    expect(parsed.invoices[0].id).toBe(saved.id);
    expect(parsed.invoices[0].items).toHaveLength(4);
  });

  it("imports a single exported invoice file", () => {
    const doc = sampleInvoice([], "2026-11-18");
    const parsed = parseImport(JSON.stringify({ format: "toolnest-invoice", document: doc }), "inv.toolnest-invoice");
    expect(parsed.invoices).toHaveLength(1);
    expect(parsed.invalid).toEqual([]);
  });
});

describe("templates and branding", () => {
  it("ships 20 unique, complete templates", async () => {
    const { INVOICE_TEMPLATES, TEMPLATE_CATEGORIES, templateSpec } = await import("@/features/invoices/domain/templates");
    const { FONTS } = await import("@/config/fonts");
    expect(INVOICE_TEMPLATES).toHaveLength(20);
    expect(new Set(INVOICE_TEMPLATES.map((t) => t.id)).size).toBe(20);
    for (const t of INVOICE_TEMPLATES) {
      expect(t.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(FONTS[t.font]).toBeDefined();
      expect(FONTS[t.heading]).toBeDefined();
      expect(TEMPLATE_CATEGORIES).toContain(t.category);
    }
    expect(templateSpec("does-not-exist").id).toBe("modern");
  });

  it("keeps unknown templates and logo sizes from breaking old or newer documents", () => {
    const outcome = invoiceRepository.validate({ ...inv(), branding: { template: "from-the-future", accent: "#123456", logo: null, logoSize: "huge" } });
    expect(outcome.ok).toBe(true);
    expect(outcome.value?.branding.template).toBe("modern");
    expect(outcome.value?.branding.logoSize).toBe("md");
    expect(invoiceRepository.validate({ ...inv(), branding: { template: "luxe", accent: "#123456", logo: null } }).value?.branding.logoSize).toBe("md");
  });

  it("adopts a template's colour only when the user hasn't chosen their own", async () => {
    const { withTemplate } = await import("@/features/invoices/components/template-gallery");
    const { templateSpec } = await import("@/features/invoices/domain/templates");
    const fresh = inv();
    expect(withTemplate(fresh, templateSpec("luxe")).branding.accent).toBe(templateSpec("luxe").accent);
    const custom = inv({ branding: { ...fresh.branding, accent: "#123456" } });
    const switched = withTemplate(custom, templateSpec("luxe"));
    expect(switched.branding.template).toBe("luxe");
    expect(switched.branding.accent).toBe("#123456");
  });

  it("picks a vivid brand colour from a logo palette", async () => {
    const { pickBrandColor, hexToHsl, hslToHex } = await import("@/features/invoices/domain/brand");
    expect(pickBrandColor([{ hex: "#ffffff", share: 0.7 }, { hex: "#e11d48", share: 0.2 }, { hex: "#111111", share: 0.1 }])).toBe("#e11d48");
    expect(pickBrandColor([{ hex: "#ffffff", share: 0.8 }, { hex: "#000000", share: 0.2 }])).toBeNull();
    expect(pickBrandColor([{ hex: "#2563eb", share: 0.01 }])).toBeNull();
    const light = pickBrandColor([{ hex: "#a5f3fc", share: 0.5 }])!;
    expect(hexToHsl(light).l).toBeCloseTo(0.5, 1);
    expect(hslToHex(0, 1, 0.5)).toBe("#ff0000");
    expect(hexToHsl("#808080").s).toBe(0);
  });
});
