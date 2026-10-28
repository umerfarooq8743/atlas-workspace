import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { categoryHref, getCategory, TOOL_BY_SLUG, TOOLS, toolHref } from "@/config/tool-registry";
import { breadcrumbJsonLd, graph, JsonLd, pageMetadata, webApplicationJsonLd } from "@/lib/seo";
import { ToolRenderer } from "@/features/tools/components/tool-renderer";
import { ToolShell } from "@/features/tools/components/tool-shell";

export const dynamicParams = false;

/* Tools from the first release whose output isn't text worth saving as a snippet. */
const LEGACY_NO_SNIPPETS = new Set(["uuid-generator", "lorem-ipsum", "image-converter", "image-resizer", "image-to-base64", "palette-extractor", "gradient-generator", "box-shadow-generator", "flex-grid-helper", "css-unit-converter", "color-converter", "qr-generator", "timestamp-converter", "datetime-converter"]);

export function generateStaticParams() {
  return TOOLS.map((t) => ({ category: t.category, tool: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tools/[category]/[tool]">): Promise<Metadata> {
  const { tool: slug } = await params;
  const tool = TOOL_BY_SLUG.get(slug);
  if (!tool) return {};
  const category = getCategory(tool.category);
  return {
    ...pageMetadata({
      title: `${tool.name}: free online ${category.short.toLowerCase()} tool`,
      description: `${tool.description} Free, no sign-up, and private: runs entirely in your browser, nothing is uploaded.`,
      path: toolHref(tool),
    }),
    keywords: [tool.name, ...tool.keywords, "free", "online", "no sign-up"],
  };
}

export default async function ToolPage({ params }: PageProps<"/tools/[category]/[tool]">) {
  const { category, tool: slug } = await params;
  const tool = TOOL_BY_SLUG.get(slug);
  if (!tool || tool.category !== category) notFound();
  const cat = getCategory(tool.category);
  return (
    <>
      <JsonLd
        data={graph(
          webApplicationJsonLd({ name: tool.name, description: tool.description, path: toolHref(tool), category: ["developer", "json", "web"].includes(tool.category) ? "DeveloperApplication" : tool.category === "productivity" ? "BusinessApplication" : tool.category === "image" ? "DesignApplication" : "UtilitiesApplication" }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Tools", path: "/tools/" },
            { name: cat.name, path: categoryHref(cat.id) },
            { name: tool.name, path: toolHref(tool) },
          ]),
        )}
      />
      <Suspense>
      <ToolShell slug={slug} saveable={!tool.noSnippets && !LEGACY_NO_SNIPPETS.has(slug)}>
        <ToolRenderer slug={slug} />
        </ToolShell>
      </Suspense>
    </>
  );
}
