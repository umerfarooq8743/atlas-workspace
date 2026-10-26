import type { Metadata } from "next";
import { privatePageMetadata } from "@/lib/seo";
import { SettingsPage } from "@/features/settings/settings-page";

export const metadata: Metadata = privatePageMetadata("Settings");

export default function Page() {
  return <SettingsPage />;
}
