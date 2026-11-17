import { Suspense } from "react";
import { IntelligenceApp } from "@/features/intelligence/components/intelligence-app";
import { pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata({
  title: "Toolnest Intelligence",
  description:
    "Review your private workspace with local, explainable rules and safe automations. No LLM or uploads.",
  path: "/intelligence/",
});
export default function IntelligencePage() {
  return (
    <Suspense>
      <IntelligenceApp />
    </Suspense>
  );
}
