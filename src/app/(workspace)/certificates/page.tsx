import type { Metadata } from "next";
import { CardStudio } from "@/features/cards/components/card-studio";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Certificate Maker: Course, Achievement & Award Certificates (Bulk PDF)",
  description: "Design professional certificates for your organisation with your logo and signatures. Create one, or hundreds at once from a list of names, each with a unique ID and verification QR. Print-ready A4 and Letter PDF. Free and private.",
  path: "/certificates/",
});

export default function CertificatesPage() {
  return <CardStudio scope={["certificate"]} studio="certificates" />;
}
