import type { Metadata } from "next";
import { LayoutTemplate } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { TemplateGallery } from "@/features/resume/components/template-gallery";
import { TEMPLATE_LIST } from "@/features/resume/templates/registry";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: `Resume Templates: ${TEMPLATE_LIST.length} Free Professional Designs`,
  description: `${TEMPLATE_LIST.length} free, original resume templates: ATS-friendly, modern, executive, creative, technical, academic, graduate and international CV layouts. Switch designs anytime without losing content.`,
  path: "/resume/templates/",
});

export default function TemplatesPage() {
  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<LayoutTemplate />}
        breadcrumbs={[{ label: "Resume Builder", href: "/resume/" }, { label: "Templates" }]}
        title={`${TEMPLATE_LIST.length} resume templates`}
        description="Original Toolnest designs, each with its own layout, typography and details. Previews use sample content; switching templates never changes your text. Every template is free."
      />
      <div className="mt-6">
        <TemplateGallery />
      </div>
    </PageContainer>
  );
}
