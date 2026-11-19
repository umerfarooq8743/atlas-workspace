import type { Metadata } from "next";
import { CardStudio } from "@/features/cards/components/card-studio";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Free Business Card & Wedding Invitation Maker (Nikkah, Mehndi, Walima, Eid)",
  description: "Design business cards with a scan-to-save QR, Nikkah and wedding invitations with Bismillah and Urdu text, Mehndi, Walima, Eid and party cards. Print-ready PDF with crop marks or WhatsApp-ready images. Free, private, no sign-up.",
  path: "/cards/",
});

export default function CardsPage() {
  return <CardStudio scope={["business", "wedding", "islamic", "birthday", "celebration"]} studio="cards" />;
}
