import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { CheckCircle2, LayoutTemplate } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { ResumeThumbnail } from "@/features/resume/components/template-thumbnail";
import { SAMPLE_DEVELOPER_RESUME, SAMPLE_RESUME } from "@/features/resume/services/sample-data";
import { TEMPLATE_LIST } from "@/features/resume/templates/registry";

export const metadata: Metadata = pageMetadata({ title: "Resume Templates: 8 Free Professional Designs", description: "Free professional resume templates: classic, modern, executive, compact, creative, technical, editorial and two-column. Switch designs anytime without losing content.", path: "/resume/templates/" });

export default function TemplatesPage() {
  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<LayoutTemplate />}
        breadcrumbs={[{ label: "Resume Builder", href: "/resume/" }, { label: "Templates" }]}
        title="Resume templates"
        description="Each template has its own layout and typography system. Previews use sample content; switching templates never changes your text."
      />
      <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
        {TEMPLATE_LIST.map((t, i) => {
          const base = t.id === "technical" || t.id === "creative" || i % 2 === 1 ? SAMPLE_DEVELOPER_RESUME : SAMPLE_RESUME;
          const doc = { ...base, settings: { ...base.settings, templateId: t.id, accentColor: t.defaultAccent } };
          return (
            <li key={t.id} className="group flex flex-col">
              <div className="relative overflow-hidden rounded-lg border border-border bg-white shadow-paper transition-transform duration-300 group-hover:-translate-y-1">
                <ResumeThumbnail doc={doc} />
              </div>
              <div className="mt-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold tracking-tight">{t.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground text-pretty">{t.description}</p>
                </div>
                <span className="mt-1 size-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: t.defaultAccent }} aria-hidden />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.atsFriendly && (
                  <Badge tone="success">
                    <CheckCircle2 /> ATS-friendly
                  </Badge>
                )}
                {t.tags.map((tag) => (
                  <Badge key={tag}>{tag}</Badge>
                ))}
              </div>
              <Button asChild variant="secondary" size="sm" className="mt-4 self-start">
                <Link href={`/resume/?template=${t.id}`}>Use this template</Link>
              </Button>
            </li>
          );
        })}
      </ul>
    </PageContainer>
  );
}
