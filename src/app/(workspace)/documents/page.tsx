import type { Metadata } from "next";
import { privatePageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { DocumentsPage } from "@/features/documents/components/documents-page";

export const metadata: Metadata = privatePageMetadata("My Documents");

export default function Page() {
  return (
    <Suspense>
      <DocumentsPage />
    </Suspense>
  );
}
