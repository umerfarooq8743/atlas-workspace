import type { Metadata } from "next";
import { Suspense } from "react";
import { SheetsApp } from "@/features/sheets/components/sheets-app";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Sheets: Private Online Spreadsheet with Formulas and Charts",
  description: "Create spreadsheets in your browser with formulas (SUM, AVERAGE, IF, ROUND and more), formatting, sorting, filters, charts and CSV, Excel and PDF export. Nothing is uploaded.",
  path: "/sheets/",
});

export default function SheetsPage() {
  return (
    <Suspense>
      <SheetsApp />
    </Suspense>
  );
}
