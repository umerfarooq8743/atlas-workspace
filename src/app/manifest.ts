import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/config/app-config";

export const dynamic = "force-static";

/** Web app manifest: name, colours and icons for "Add to home screen" and browser UI. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_CONFIG.name,
    short_name: APP_CONFIG.shortName,
    description: APP_CONFIG.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0f121c",
    theme_color: APP_CONFIG.themeColor,
    categories: ["productivity", "business", "utilities", "developer"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New resume", url: "/resume/?new=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Notepad", url: "/notes/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Tools", url: "/tools/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
