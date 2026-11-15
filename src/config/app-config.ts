/**
 * Public site URL used for canonical links, Open Graph, sitemap and
 * structured data. Search engines need absolute URLs.
 *
 * Resolution order:
 *  1. NEXT_PUBLIC_SITE_URL (set this to your custom domain)
 *  2. Vercel's production domain (set automatically on Vercel builds)
 *  3. Vercel's deployment URL (preview builds)
 *  4. localhost for local development
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercelProduction = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProduction) return `https://${vercelProduction.replace(/\/+$/, "")}`;
  const vercelDeployment = process.env.VERCEL_URL?.trim();
  if (vercelDeployment) return `https://${vercelDeployment.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export const APP_CONFIG = {
  name: "Toolnest",
  shortName: "Toolnest",
  tagline: "Your everyday tools. One thoughtful workspace.",
  description:
    "Free all-in-one workspace: resume builder with 40+ templates, PDF tools, banner designer, Markdown notes and 100+ developer, text, image and everyday tools. Everything runs in your browser: no sign-up, nothing uploaded.",
  keywords: [
    "Toolnest",
    "Toolnest workspace",
    "resume builder",
    "free resume builder",
    "CV maker",
    "resume PDF",
    "resume templates",
    "LinkedIn banner maker",
    "YouTube banner maker",
    "markdown notepad",
    "merge PDF",
    "PDF tools",
    "image compressor",
    "password generator",
    "unit converter",
    "online calculators",
    "JSON formatter",
    "case converter",
    "developer tools",
    "online tools",
    "privacy",
    "no sign-up",
  ],
  siteUrl: resolveSiteUrl(),
  themeColor: "#0f121c",
  version: "1.0.0",
  /** Optional search-console verification codes (set in your hosting environment). */
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    bing: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || undefined,
  },
} as const;

/** Absolute URL for a path on this site. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, `${APP_CONFIG.siteUrl}/`).toString();
}
