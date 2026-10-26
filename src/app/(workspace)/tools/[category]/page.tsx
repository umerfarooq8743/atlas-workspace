import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { categoryHref, TOOL_CATEGORIES, toolHref, toolsInCategory, type ToolCategoryId } from "@/config/tool-registry";
import { absoluteUrl } from "@/config/app-config";
import { breadcrumbJsonLd, graph, JsonLd, pageMetadata } from "@/lib/seo";
import { ToolDirectory } from "@/features/tools/components/tool-directory";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOOL_CATEGORIES.map((c) => ({ category: c.id }));
}

function findCategory(id: string) {
  return TOOL_CATEGORIES.find((c) => c.id === id);
}

export async function generateMetadata({ params }: PageProps<"/tools/[category]">): Promise<Metadata> {
  const category = findCategory((await params).category);
  if (!category) return {};
  return pageMetadata({ title: `${category.name}: free online tools`, description: `${category.description} Free, no sign-up and private: everything runs in your browser.`, path: categoryHref(category.id) });
}

export default async function CategoryPage({ params }: PageProps<"/tools/[category]">) {
  const category = findCategory((await params).category);
  if (!category) notFound();
  const Icon = category.icon;
  return (
    <PageContainer width="wide">
      <JsonLd
        data={graph(
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Tools", path: "/tools/" },
            { name: category.name, path: categoryHref(category.id) },
          ]),
          {
            "@type": "ItemList",
            name: category.name,
            itemListElement: toolsInCategory(category.id as ToolCategoryId).map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: absoluteUrl(toolHref(t)) })),
          },
        )}
      />
      <PageHeader
        icon={<Icon />}
        breadcrumbs={[{ label: "Tools", href: "/tools/" }, { label: category.name }]}
        title={category.name}
        description={`${category.description} ${toolsInCategory(category.id as ToolCategoryId).length} tools, all processed locally.`}
      />
      <div className="mt-8">
        <ToolDirectory category={category.id as ToolCategoryId} />
      </div>
    </PageContainer>
  );
}
