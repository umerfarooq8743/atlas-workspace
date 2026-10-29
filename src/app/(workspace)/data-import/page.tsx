import type { Metadata } from "next";
import { Suspense } from "react";
import { DataImportApp } from "@/features/data/components/data-import-app";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Smart CSV & Excel Import with Data Quality Checks and Charts",
  description: "Import CSV and Excel files privately in your browser: detect column types, find missing values and duplicates, choose and rename columns, clean data, build charts and export CSV, Excel or JSON. Nothing is uploaded.",
  path: "/data-import/",
});

export default function DataImportPage() {
  return (
    <Suspense>
      <DataImportApp />
    </Suspense>
  );
}
