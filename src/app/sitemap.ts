import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/config/app-config";
import { TOOL_CATEGORIES, TOOLS, categoryHref, toolHref } from "@/config/tool-registry";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = APP_CONFIG.siteUrl.replace(/\/$/, "");
  const pages = ["/", "/resume/", "/resume/templates/", "/tools/", "/notes/", "/banners/", "/writer/", "/sheets/", "/invoices/", "/cards/", "/certificates/", "/menus/", "/marketing/", "/data-import/", "/help/", "/privacy/"];
  return [
    ...pages.map((p) => ({ url: `${base}${p}`, changeFrequency: "monthly" as const, priority: p === "/" ? 1 : 0.8 })),
    ...TOOL_CATEGORIES.map((c) => ({ url: `${base}${categoryHref(c.id)}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...TOOLS.map((t) => ({ url: `${base}${toolHref(t)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
