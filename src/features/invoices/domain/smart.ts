import { protectFormula } from "@/features/data/domain/export";
import { createId } from "@/lib/id";
import { createInvoice, createLineItem, DOC_TYPES, todayIso, type DocType, type InvoiceDocument, type Party } from "../schemas/invoice";
import { computeTotals, dueDateFor, effectiveStatus, invoiceTitle, nextNumber, STATUS_META } from "./calc";

/*
 * The "it just knows" layer: new documents inherit the business details,
 * branding and payment instructions from the most recent one, clients are
 * remembered, numbers continue, and quotes convert to invoices in a click.
 */

const DEFAULT_TERMS: Record<DocType, string> = {
  invoice: "Payment is due by the date above. Thank you for your business.",
  quote: "This quotation is valid until the date above. Prices exclude any work not listed.",
  receipt: "Thank you. This receipt confirms payment in full.",
  proforma: "This is a proforma invoice and not a demand for payment.",
};

export function draftFromHistory(docType: DocType, history: InvoiceDocument[], today = todayIso()): InvoiceDocument {
  const latest = [...history].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const terms = docType === "receipt" ? "receipt" : (latest?.terms ?? "net15");
  const doc = createInvoice({
    docType,
    number: nextNumber(docType, history),
    issueDate: today,
    terms: terms === "custom" ? "net15" : terms,
    currency: latest?.currency ?? "USD",
    sender: latest ? { ...latest.sender } : undefined,
    branding: latest ? { ...latest.branding } : undefined,
    payment: latest ? { ...latest.payment } : undefined,
    signature: latest ? { ...latest.signature } : undefined,
    termsText: DEFAULT_TERMS[docType],
    status: docType === "receipt" ? "paid" : "draft",
    items: [createLineItem({ taxPct: latest?.items[0]?.taxPct ?? 0 })],
  });
  doc.dueDate = dueDateFor(doc.issueDate, doc.terms, doc.issueDate);
  doc.title = invoiceTitle(doc);
  return doc;
}

/** Distinct clients from history, most recently used first. */
export function knownClients(history: InvoiceDocument[]): Party[] {
  const seen = new Map<string, Party>();
  for (const doc of [...history].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const key = doc.client.name.trim().toLowerCase();
    if (key && !seen.has(key)) seen.set(key, { ...doc.client });
  }
  return [...seen.values()];
}

/** Quote → invoice (or proforma → invoice): same lines and client, new number, fresh dates. */
export function convertDocument(source: InvoiceDocument, to: DocType, history: InvoiceDocument[], today = todayIso()): InvoiceDocument {
  const now = Date.now();
  const doc: InvoiceDocument = {
    ...structuredClone(source),
    id: createId("invoice"),
    docType: to,
    number: nextNumber(to, history),
    reference: source.number,
    status: to === "receipt" ? "paid" : "draft",
    issueDate: today,
    terms: source.terms === "custom" ? "net15" : source.terms,
    amountPaid: to === "receipt" ? 0 : source.amountPaid,
    termsText: DEFAULT_TERMS[to],
    paidAt: null,
    createdAt: now,
    updatedAt: now,
    items: source.items.map((i) => ({ ...i, id: createId("li") })),
  };
  doc.dueDate = dueDateFor(doc.issueDate, doc.terms, source.dueDate || today);
  doc.title = invoiceTitle(doc);
  return doc;
}

export function sampleInvoice(history: InvoiceDocument[], today = todayIso()): InvoiceDocument {
  const doc = draftFromHistory("invoice", history, today);
  return {
    ...doc,
    currency: doc.currency || "USD",
    sender: history.length
      ? doc.sender
      : { name: "Northwind Studio", email: "hello@northwind.studio", phone: "+1 415 555 0142", address: "88 Market Street, Suite 400\nSan Francisco, CA 94103", taxId: "VAT 4821-0937", website: "northwind.studio" },
    client: { name: "Acme Retail Ltd.", email: "accounts@acme-retail.com", phone: "", address: "12 Harbour Road\nLondon EC2V 7HN", taxId: "", website: "" },
    items: [
      createLineItem({ description: "Brand identity design", details: "Logo suite, colour system and typography guide", quantity: 1, unitPrice: 2400, taxPct: 10 }),
      createLineItem({ description: "Website design & build", details: "8 responsive pages with CMS setup", quantity: 1, unitPrice: 5200, discountPct: 10, taxPct: 10 }),
      createLineItem({ description: "Content writing", details: "Per page, including SEO metadata", quantity: 8, unitPrice: 120, taxPct: 10 }),
      createLineItem({ description: "Monthly hosting & care plan", quantity: 3, unitPrice: 89 }),
    ],
    notes: "It was a pleasure working with you on the relaunch. Let's talk about phase two next month.",
    payment: { instructions: history.length ? doc.payment.instructions : "Bank transfer\nAccount name: Northwind Studio\nIBAN: GB33 BUKB 2020 1555 5555 55", link: history.length ? doc.payment.link : "https://pay.example.com/northwind/inv", showQr: true },
    title: invoiceTitle({ ...doc, client: { ...doc.client, name: "Acme Retail Ltd." } }),
  };
}

/* ---------------------------------- Insights --------------------------------- */

export interface InvoiceStats {
  currency: string;
  otherCurrencies: number;
  outstanding: number;
  overdue: number;
  overdueCount: number;
  paidThisMonth: number;
  invoicedThisYear: number;
  openQuotes: number;
}

/** Headline numbers in the most-used currency (others are counted, never mixed). */
export function invoiceStats(docs: InvoiceDocument[], today = todayIso()): InvoiceStats {
  const usage = new Map<string, number>();
  for (const d of docs) usage.set(d.currency, (usage.get(d.currency) ?? 0) + 1);
  const currency = [...usage.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "USD";
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);
  const stats: InvoiceStats = { currency, otherCurrencies: usage.size > 1 ? usage.size - 1 : 0, outstanding: 0, overdue: 0, overdueCount: 0, paidThisMonth: 0, invoicedThisYear: 0, openQuotes: 0 };
  for (const d of docs) {
    const totals = computeTotals(d);
    const status = effectiveStatus(d, totals, today);
    if (d.docType === "quote") {
      if (status === "sent" || status === "draft") stats.openQuotes += 1;
      continue;
    }
    if (d.currency !== currency || d.docType === "proforma" || status === "void") continue;
    if (d.docType === "invoice" && d.issueDate.startsWith(year)) stats.invoicedThisYear += totals.total;
    if (status === "sent" || status === "partial" || status === "overdue") stats.outstanding += Math.max(totals.balance, 0);
    if (status === "overdue") {
      stats.overdue += Math.max(totals.balance, 0);
      stats.overdueCount += 1;
    }
    const paidDate = d.paidAt ? todayIso(new Date(d.paidAt)) : d.docType === "receipt" ? d.issueDate : "";
    if (status === "paid" && paidDate.startsWith(month)) stats.paidThisMonth += totals.total;
  }
  return stats;
}

/** Spreadsheet-safe CSV of the list (formula-like text is neutralised). */
export function invoicesToCsv(docs: InvoiceDocument[], today = todayIso()): string {
  const header = ["Type", "Number", "Client", "Issue date", "Due date", "Currency", "Subtotal", "Tax", "Total", "Paid", "Balance", "Status"];
  const field = (v: string | number) => {
    const s = typeof v === "number" ? String(v) : protectFormula(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = docs.map((d) => {
    const t = computeTotals(d);
    return [DOC_TYPES[d.docType].label, d.number, d.client.name, d.issueDate, d.dueDate, d.currency, t.subtotal, t.tax, t.total, t.paid, t.balance, STATUS_META[effectiveStatus(d, t, today)].label];
  });
  return [header, ...rows].map((r) => r.map(field).join(",")).join("\r\n");
}

/* -------------------------------- Readiness ---------------------------------- */

export interface ReadinessIssue {
  level: "error" | "info";
  message: string;
}

/** A friendly pre-flight checklist before the document goes to a client. */
export function readinessIssues(doc: InvoiceDocument, totals = computeTotals(doc)): ReadinessIssue[] {
  const issues: ReadinessIssue[] = [];
  const label = DOC_TYPES[doc.docType].label.toLowerCase();
  if (!doc.sender.name.trim()) issues.push({ level: "error", message: "Add your business name." });
  if (!doc.client.name.trim()) issues.push({ level: "error", message: `Add who this ${label} is for.` });
  if (!doc.number.trim()) issues.push({ level: "error", message: "Give it a number." });
  if (!doc.items.some((i) => i.description.trim())) issues.push({ level: "error", message: "Describe at least one line item." });
  else if (doc.items.some((i) => !i.description.trim())) issues.push({ level: "info", message: "Some line items have no description." });
  if (totals.total <= 0) issues.push({ level: "error", message: "The total is zero." });
  if ((doc.docType === "invoice" || doc.docType === "proforma") && !doc.dueDate) issues.push({ level: "info", message: "Set a due date so it can be tracked." });
  if (doc.dueDate && doc.dueDate < doc.issueDate) issues.push({ level: "error", message: `The ${DOC_TYPES[doc.docType].dueLabel.toLowerCase()} is before the issue date.` });
  if (doc.docType === "invoice" && !doc.payment.instructions.trim() && !doc.payment.link.trim()) issues.push({ level: "info", message: "Tell the client how to pay." });
  if (totals.paid > totals.total && totals.total > 0) issues.push({ level: "info", message: "Amount paid is more than the total." });
  return issues;
}
