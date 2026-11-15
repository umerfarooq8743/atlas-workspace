import type { Metadata } from "next";
import { Suspense } from "react";
import { WriterApp } from "@/features/writer/components/writer-app";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Writer: Private Online Word Processor with DOCX and PDF Export",
  description: "Write documents in your browser with headings, lists, tables, images, page setup, headers, footers and page numbers. Import and export Word (.docx), PDF and text. Nothing is uploaded.",
  path: "/writer/",
});

export default function WriterPage() {
  return (
    <Suspense>
      <WriterApp />
    </Suspense>
  );
}
