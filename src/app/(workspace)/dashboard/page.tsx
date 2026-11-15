import type { Metadata } from "next";
import { Dashboard } from "@/features/dashboard/components/dashboard";
import { privatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = privatePageMetadata("Dashboard");

export default function DashboardPage() {
  return <Dashboard />;
}
