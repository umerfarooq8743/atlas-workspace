import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { BannerLibrary } from "@/features/banners/components/banner-library";

export const metadata: Metadata = pageMetadata({ title: "LinkedIn, YouTube & Instagram Banner Maker", description: "Design LinkedIn banners, YouTube channel art and thumbnails, X headers and Instagram posts in your browser. Exact platform sizes, safe-area guides and PNG/JPEG export. Free, no sign-up.", path: "/banners/" });

export default function BannersPage() {
  return (
    <Suspense>
      <BannerLibrary />
    </Suspense>
  );
}
