import type { Metadata } from "next";
import { CardStudio } from "@/features/cards/components/card-studio";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Restaurant Menu Maker: Print & Digital Menu Boards",
  description: "Create restaurant, café and street-food menus with your dishes, prices and logo. Auto-balanced columns, QR to your online menu, A4, table-card and 1080p TV menu board sizes. Free, no sign-up.",
  path: "/menus/",
});

export default function MenusPage() {
  return <CardStudio scope={["menu"]} studio="menus" />;
}
