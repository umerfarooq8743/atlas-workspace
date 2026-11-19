import { DOC_TYPES, PAYMENT_TERMS, type DocType, type InvoiceDocument, type LineItem, type PaymentTerms } from "../schemas/invoice";

/*
 * Pure money maths for Invoice Studio. No DOM, no storage, fully unit-tested.
 *
 * Order of operations (the same as most accounting tools):
 *   line base      = quantity × unit price
 *   line discount  = base × line discount %
 *   line net       = base − line discount
 *   invoice discount is spread over lines in proportion to their net, so
 *   tax is charged on what the client actually pays
 *   line tax       = (net − share of invoice discount) × tax %
 *   total          = Σnet − invoice discount + Σtax + shipping
 *   balance due    = total − amount paid
 * Every intermediate amount is rounded to the currency's minor unit, so
 * the printed rows always add up to the printed total.
 */

const decimalsCache = new Map<string, number>();

/** Minor-unit digits for a currency (USD 2, JPY 0, KWD 3). */
export function currencyDecimals(currency: string): number {
  const cached = decimalsCache.get(currency);
  if (cached !== undefined) return cached;
  let digits = 2;
  try {
    digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    digits = 2;
  }
  decimalsCache.set(currency, digits);
  return digits;
}

export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const f = 10 ** decimals;
  // Number.EPSILON nudges 1.005 → 1.01 instead of 1.00.
  return Math.round((value + Math.sign(value) * Number.EPSILON) * f) / f;
}

export function formatMoney(value: number, currency: string): string {
  const decimals = currencyDecimals(currency);
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
  } catch {
    return `${currency} ${value.toFixed(decimals)}`;
  }
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 3 }).format(value);
}

export function formatPercent(value: number): string {
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: 3 }).format(value)}%`;
}

export interface LineTotals {
  id: string;
  base: number;
  discount: number;
  net: number;
  tax: number;
  /** Amount shown in the line's "Amount" column (net, before tax). */
  amount: number;
}

export interface TaxLine {
  rate: number;
  taxable: number;
  amount: number;
}

export interface InvoiceTotals {
  lines: LineTotals[];
  subtotal: number;
  lineDiscounts: number;
  invoiceDiscount: number;
  taxable: number;
  taxes: TaxLine[];
  tax: number;
  shipping: number;
  total: number;
  paid: number;
  balance: number;
  decimals: number;
}

type TotalsInput = Pick<InvoiceDocument, "items" | "discount" | "shipping" | "amountPaid" | "currency">;

export function computeTotals(doc: TotalsInput): InvoiceTotals {
  const dp = currencyDecimals(doc.currency);
  const r = (n: number) => roundTo(n, dp);

  const raw = doc.items.map((item: LineItem) => {
    const base = r(item.quantity * item.unitPrice);
    const discount = r(base * (item.discountPct / 100));
    return { item, base, discount, net: r(base - discount) };
  });
  const netSum = r(raw.reduce((s, l) => s + l.net, 0));

  const requested = doc.discount.type === "percent" ? netSum * (Math.min(doc.discount.value, 100) / 100) : doc.discount.value;
  const invoiceDiscount = r(Math.min(Math.max(requested, 0), netSum));

  // Spread the invoice discount over lines; the last line with value absorbs rounding.
  let remaining = invoiceDiscount;
  const lastWithValue = raw.reduce((idx, l, i) => (l.net > 0 ? i : idx), -1);
  const lines: LineTotals[] = [];
  const taxBuckets = new Map<number, { taxable: number; amount: number }>();
  raw.forEach((l, i) => {
    const share = i === lastWithValue ? remaining : netSum > 0 ? r(invoiceDiscount * (l.net / netSum)) : 0;
    remaining = r(remaining - share);
    const taxable = r(l.net - share);
    const tax = r(taxable * (l.item.taxPct / 100));
    // Lines with nothing taxable (e.g. quantity 0) must not print a "Tax 40%: 0.00" row.
    if (l.item.taxPct > 0 && taxable > 0) {
      const bucket = taxBuckets.get(l.item.taxPct) ?? { taxable: 0, amount: 0 };
      bucket.taxable = r(bucket.taxable + taxable);
      bucket.amount = r(bucket.amount + tax);
      taxBuckets.set(l.item.taxPct, bucket);
    }
    lines.push({ id: l.item.id, base: l.base, discount: l.discount, net: l.net, tax, amount: l.net });
  });

  const subtotal = r(raw.reduce((s, l) => s + l.base, 0));
  const lineDiscounts = r(raw.reduce((s, l) => s + l.discount, 0));
  const taxes = [...taxBuckets.entries()].sort((a, b) => a[0] - b[0]).map(([rate, b]) => ({ rate, taxable: b.taxable, amount: b.amount }));
  const tax = r(taxes.reduce((s, t) => s + t.amount, 0));
  const shipping = r(doc.shipping);
  const total = r(netSum - invoiceDiscount + tax + shipping);
  const paid = r(doc.amountPaid);
  return { lines, subtotal, lineDiscounts, invoiceDiscount, taxable: r(netSum - invoiceDiscount), taxes, tax, shipping, total, paid, balance: r(total - paid), decimals: dp };
}

/* ------------------------------- Dates & status ------------------------------ */

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Due date implied by payment terms; `custom` keeps whatever the user picked. */
export function dueDateFor(issueDate: string, terms: PaymentTerms, current: string): string {
  const days = PAYMENT_TERMS[terms].days;
  return days === null ? current : addDays(issueDate, days);
}

export function formatDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export type EffectiveStatus = "draft" | "sent" | "paid" | "overdue" | "void" | "partial" | "expired" | "accepted";

/**
 * What the user should see. Stored status is what they chose; overdue,
 * partially paid and expired quotes are derived from dates and amounts.
 */
export function effectiveStatus(doc: Pick<InvoiceDocument, "status" | "docType" | "dueDate">, totals: Pick<InvoiceTotals, "balance" | "paid" | "total">, today: string): EffectiveStatus {
  if (doc.status === "void") return "void";
  if (doc.docType === "receipt") return "paid";
  if (doc.docType === "quote") {
    if (doc.status === "paid") return "accepted";
    if (doc.status === "sent" && doc.dueDate && doc.dueDate < today) return "expired";
    return doc.status === "sent" ? "sent" : "draft";
  }
  if (doc.status === "paid" || (totals.total > 0 && totals.balance <= 0)) return "paid";
  if (doc.status === "draft") return "draft";
  if (doc.dueDate && doc.dueDate < today) return "overdue";
  if (totals.paid > 0) return "partial";
  return "sent";
}

export const STATUS_META: Record<EffectiveStatus, { label: string; tone: "neutral" | "primary" | "success" | "warning" | "destructive" | "outline" }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "primary" },
  partial: { label: "Part paid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  overdue: { label: "Overdue", tone: "destructive" },
  void: { label: "Void", tone: "outline" },
  expired: { label: "Expired", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
};

/* --------------------------------- Numbering --------------------------------- */

/**
 * Next number for a document type: highest existing number with the same
 * prefix + 1, keeping the widest padding seen (INV-0009 → INV-0010).
 */
export function nextNumber(docType: DocType, existing: Array<Pick<InvoiceDocument, "docType" | "number">>): string {
  const prefix = DOC_TYPES[docType].prefix;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, "i");
  let max = 0;
  let width = 4;
  for (const doc of existing) {
    const m = pattern.exec(doc.number.trim());
    if (!m) continue;
    max = Math.max(max, Number(m[1]));
    width = Math.max(width, m[1].length);
  }
  return `${prefix}-${String(max + 1).padStart(width, "0")}`;
}

/** Title shown in lists and My Documents. */
export function invoiceTitle(doc: Pick<InvoiceDocument, "docType" | "number" | "client">): string {
  const label = DOC_TYPES[doc.docType].label;
  const who = doc.client.name.trim();
  return [doc.number.trim() || label, who].filter(Boolean).join(" · ");
}
