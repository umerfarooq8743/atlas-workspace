import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceApp } from "@/features/invoices/components/invoice-app";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Free Invoice Generator: Invoices, Quotes & Receipts with PDF",
  description: "Create professional invoices, quotations, receipts and proforma invoices in your browser. Premium templates, taxes, discounts, 30+ currencies, payment QR codes, signatures and PDF export. Free, no sign-up, nothing uploaded.",
  path: "/invoices/",
});

export default function InvoicesPage() {
  return (
    <Suspense>
      <InvoiceApp />
    </Suspense>
  );
}
