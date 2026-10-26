import type { Metadata } from "next";
import { privatePageMetadata } from "@/lib/seo";

// The editor shows a document from this browser's storage, so it has no public content to index.
export const metadata: Metadata = privatePageMetadata("Edit resume");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
