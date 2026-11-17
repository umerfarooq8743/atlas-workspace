import { Suspense } from "react";
import { IntelligenceApp } from "@/features/intelligence/components/intelligence-app";
import { pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata({
  title: "Automation Studio",
  description:
    "Run local workspace reviews and preview safe copies before approving changes.",
  path: "/intelligence/automations/",
});
export default function AutomationsPage() {
  return (
    <Suspense>
      <IntelligenceApp mode="automations" />
    </Suspense>
  );
}
