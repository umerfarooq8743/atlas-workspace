import type { Metadata } from "next";
import { CardStudio } from "@/features/cards/components/card-studio";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Social Media Post & Poster Maker: Sales, Events, Openings",
  description: "Ready-written marketing posts and posters for sales, grand openings, events, webinars, hiring and Eid offers. Instagram post, story, A4 flyer and large poster sizes, fully editable. Free and private.",
  path: "/marketing/",
});

export default function MarketingPage() {
  return <CardStudio scope={["post", "poster"]} studio="marketing" />;
}
