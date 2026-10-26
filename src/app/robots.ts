import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/config/app-config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    // Editors and the print view hold no public content (documents live in the browser).
    rules: { userAgent: "*", allow: "/", disallow: ["/resume/edit/", "/banners/edit/", "/print/"] },
    sitemap: `${APP_CONFIG.siteUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
