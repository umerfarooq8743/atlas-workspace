import { Suspense } from "react";
import { IntelligenceApp } from "@/features/intelligence/components/intelligence-app";
import { pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata({
  title: "Ask Toolnest",
  description:
    "Predefined workspace commands, processed privately in your browser without generative AI.",
  path: "/intelligence/ask/",
});
export default function AskPage() {
  return (
    <Suspense>
      <IntelligenceApp mode="ask" />
    </Suspense>
  );
}
