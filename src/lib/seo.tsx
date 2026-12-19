import type { Metadata } from "next";
import { APP_CONFIG, absoluteUrl } from "@/config/app-config";
import { authorPersonJsonLd } from "@/config/author";

/*
 * SEO helpers: page metadata with canonical URLs, and schema.org JSON-LD.
 * JSON-LD tells search engines (and AI assistants) what the site is, which
 * logo belongs to it, what the tools do, and how pages relate.
 */

type JsonLdObject = Record<string, unknown>;

/** Renders JSON-LD safely (escapes "<" to prevent script injection). */
export function JsonLd({ data }: { data: JsonLdObject | JsonLdObject[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** Share image used for link previews (WhatsApp, LinkedIn, X, Facebook, Slack…). */
export const SHARE_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "Toolnest: resumes, documents, spreadsheets and private everyday tools in one workspace.",
  type: "image/png",
};

/** Metadata for an indexable public page, with canonical URL and share image. */
export function pageMetadata({ title, description, path, absoluteTitle = false }: { title: string; description: string; path: string; absoluteTitle?: boolean }): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${APP_CONFIG.name}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { title: fullTitle, description, url: path, type: "website", siteName: APP_CONFIG.name, locale: "en_US", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [SHARE_IMAGE.url] },
  };
}

/** Metadata for private, per-user pages (editors, settings) that shouldn't appear in search. */
export function privatePageMetadata(title: string): Metadata {
  return { title, robots: { index: false, follow: true } };
}

const ORG_ID = `${APP_CONFIG.siteUrl}/#organization`;
const SITE_ID = `${APP_CONFIG.siteUrl}/#website`;

export function organizationJsonLd(): JsonLdObject {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: APP_CONFIG.name,
    url: absoluteUrl("/"),
    // Google uses this as the site logo in search results (square, ≥112px).
    logo: { "@type": "ImageObject", url: absoluteUrl("/logo.png"), width: 512, height: 512 },
    image: absoluteUrl(SHARE_IMAGE.url),
  };
}

export function websiteJsonLd(): JsonLdObject {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    name: APP_CONFIG.name,
    alternateName: APP_CONFIG.shortName,
    url: absoluteUrl("/"),
    description: APP_CONFIG.description,
    publisher: { "@id": ORG_ID },
    creator: authorPersonJsonLd(),
    inLanguage: "en",
  };
}

export function webApplicationJsonLd({ name, description, path, category = "ProductivityApplication" }: { name: string; description: string; path: string; category?: string }): JsonLdObject {
  return {
    "@type": "WebApplication",
    name,
    description,
    url: absoluteUrl(path),
    applicationCategory: category,
    operatingSystem: "Any (web browser)",
    browserRequirements: "Requires a modern web browser with JavaScript enabled.",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": ORG_ID },
    author: { "@id": authorPersonJsonLd()["@id"] },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>): JsonLdObject {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: absoluteUrl(item.path) })),
  };
}

export function faqJsonLd(faq: Array<{ q: string; a: string }>): JsonLdObject {
  return {
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Wraps several nodes into one JSON-LD document. */
export function graph(...nodes: JsonLdObject[]): JsonLdObject {
  return { "@context": "https://schema.org", "@graph": nodes };
}
