import { z } from "zod";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";
import { TEMPLATE_IDS } from "../domain/templates";

/*
 * Invoices, quotes, receipts and proforma invoices (Invoice Studio).
 * Stored in the "invoices" IndexedDB store, listed in My Documents and
 * included in workspace backups. Every number is bounded and every image
 * must be a small inline raster data URL, so a tampered backup can't
 * smuggle remote content or huge payloads into the preview.
 */

export const INVOICE_SCHEMA_VERSION = 1;

export const DOC_TYPES = {
  invoice: { label: "Invoice", prefix: "INV", dueLabel: "Due date", partyLabel: "Bill to" },
  quote: { label: "Quotation", prefix: "QUO", dueLabel: "Valid until", partyLabel: "Prepared for" },
  receipt: { label: "Receipt", prefix: "RCT", dueLabel: "Paid on", partyLabel: "Received from" },
  proforma: { label: "Proforma invoice", prefix: "PRO", dueLabel: "Due date", partyLabel: "Bill to" },
} as const;
export type DocType = keyof typeof DOC_TYPES;

export const INVOICE_STATUSES = ["draft", "sent", "paid", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_TERMS = {
  receipt: { label: "Due on receipt", days: 0 },
  net7: { label: "Net 7", days: 7 },
  net15: { label: "Net 15", days: 15 },
  net30: { label: "Net 30", days: 30 },
  net45: { label: "Net 45", days: 45 },
  net60: { label: "Net 60", days: 60 },
  custom: { label: "Custom date", days: null },
} as const;
export type PaymentTerms = keyof typeof PAYMENT_TERMS;

export const LOGO_SIZES = { sm: "Small", md: "Medium", lg: "Large" } as const;
export type LogoSize = keyof typeof LOGO_SIZES;

export const ACCENTS = ["#6d5dfc", "#2563eb", "#0f766e", "#16a34a", "#ea580c", "#dc2626", "#db2777", "#0f172a"] as const;

/** Currency code → display name. Decimals come from Intl, so JPY has none and KWD has three. */
export const CURRENCIES: Array<{ code: string; name: string }> = [
  { code: "USD", name: "US Dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British Pound" },
  { code: "PKR", name: "Pakistani Rupee" },
  { code: "INR", name: "Indian Rupee" },
  { code: "AED", name: "UAE Dirham" },
  { code: "SAR", name: "Saudi Riyal" },
  { code: "QAR", name: "Qatari Riyal" },
  { code: "KWD", name: "Kuwaiti Dinar" },
  { code: "BHD", name: "Bahraini Dinar" },
  { code: "OMR", name: "Omani Rial" },
  { code: "BDT", name: "Bangladeshi Taka" },
  { code: "LKR", name: "Sri Lankan Rupee" },
  { code: "NPR", name: "Nepalese Rupee" },
  { code: "TRY", name: "Turkish Lira" },
  { code: "EGP", name: "Egyptian Pound" },
  { code: "NGN", name: "Nigerian Naira" },
  { code: "KES", name: "Kenyan Shilling" },
  { code: "ZAR", name: "South African Rand" },
  { code: "CAD", name: "Canadian Dollar" },
  { code: "AUD", name: "Australian Dollar" },
  { code: "NZD", name: "New Zealand Dollar" },
  { code: "SGD", name: "Singapore Dollar" },
  { code: "MYR", name: "Malaysian Ringgit" },
  { code: "IDR", name: "Indonesian Rupiah" },
  { code: "PHP", name: "Philippine Peso" },
  { code: "JPY", name: "Japanese Yen" },
  { code: "CNY", name: "Chinese Yuan" },
  { code: "CHF", name: "Swiss Franc" },
  { code: "SEK", name: "Swedish Krona" },
  { code: "BRL", name: "Brazilian Real" },
  { code: "MXN", name: "Mexican Peso" },
];
const CURRENCY_CODES = new Set(CURRENCIES.map((c) => c.code));

/** Inline PNG/JPEG/WebP only; ~450 KB of base64 is plenty for a logo or signature. */
export const MAX_IMAGE_DATA_URL = 600_000;
const imageDataUrl = z
  .string()
  .max(MAX_IMAGE_DATA_URL, "Image is too large")
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, "Only inline PNG, JPEG or WebP images are allowed")
  .nullable()
  .catch(null);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = (max: number) => z.string().max(max).default("");
const money = z.number().finite().min(0).max(1e12);
const percent = z.number().finite().min(0).max(100);

export const partySchema = z.object({
  name: text(160),
  email: text(200),
  phone: text(60),
  address: text(600),
  taxId: text(80),
  website: text(200),
});
export type Party = z.infer<typeof partySchema>;

export const lineItemSchema = z.object({
  id: z.string().min(1).max(64),
  description: text(300),
  details: text(1000),
  quantity: z.number().finite().min(0).max(1e9).default(1),
  unitPrice: money.default(0),
  discountPct: percent.default(0),
  taxPct: percent.default(0),
});
export type LineItem = z.infer<typeof lineItemSchema>;

export const invoiceSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("invoice"),
  schemaVersion: z.literal(INVOICE_SCHEMA_VERSION),
  title: z.string().max(200).default("Untitled invoice"),
  createdAt: z.number(),
  updatedAt: z.number(),
  docType: z.enum(["invoice", "quote", "receipt", "proforma"]).default("invoice"),
  number: text(40),
  reference: text(80),
  status: z.enum(INVOICE_STATUSES).default("draft"),
  issueDate: isoDate,
  terms: z.enum(["receipt", "net7", "net15", "net30", "net45", "net60", "custom"]).default("net15"),
  dueDate: isoDate.or(z.literal("")).default(""),
  currency: z
    .string()
    .refine((c) => CURRENCY_CODES.has(c), "Unsupported currency")
    .default("USD"),
  sender: partySchema.prefault({}),
  client: partySchema.prefault({}),
  items: z.array(lineItemSchema).max(200).default([]),
  discount: z
    .object({ type: z.enum(["percent", "amount"]).default("percent"), value: money.default(0) })
    .prefault({}),
  shipping: money.default(0),
  amountPaid: money.default(0),
  notes: text(2000),
  termsText: text(3000),
  payment: z
    .object({
      instructions: text(1000),
      link: text(500),
      showQr: z.boolean().default(true),
    })
    .prefault({}),
  branding: z
    .object({
      // Unknown ids (e.g. from a newer version) fall back to the default design.
      template: z
        .string()
        .refine((id) => TEMPLATE_IDS.includes(id))
        .catch("modern")
        .default("modern"),
      accent: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .default(ACCENTS[0]),
      logo: imageDataUrl.default(null),
      logoSize: z.enum(["sm", "md", "lg"]).catch("md").default("md"),
    })
    .prefault({}),
  signature: z
    .object({
      image: imageDataUrl.default(null),
      name: text(120),
    })
    .prefault({}),
  paidAt: z.number().nullable().default(null),
});
export type InvoiceDocument = z.infer<typeof invoiceSchema>;

export const invoiceRepository = new DocumentRepository<InvoiceDocument>({
  store: "invoices",
  kind: "invoice",
  schema: invoiceSchema,
  currentVersion: INVOICE_SCHEMA_VERSION,
  migrations: {},
});

export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createLineItem(patch: Partial<LineItem> = {}): LineItem {
  return { id: createId("li"), description: "", details: "", quantity: 1, unitPrice: 0, discountPct: 0, taxPct: 0, ...patch };
}

/** A blank document. Callers fill sender/currency/number from history (see `domain/smart.ts`). */
export function createInvoice(patch: Partial<InvoiceDocument> = {}): InvoiceDocument {
  const now = Date.now();
  return invoiceSchema.parse({
    id: createId("invoice"),
    kind: "invoice",
    schemaVersion: INVOICE_SCHEMA_VERSION,
    title: "Untitled invoice",
    createdAt: now,
    updatedAt: now,
    issueDate: todayIso(),
    items: [createLineItem()],
    ...patch,
  });
}
