import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Wrench } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { TOOLS } from "@/config/tool-registry";
import { ToolDirectory } from "@/features/tools/components/tool-directory";

export const metadata: Metadata = pageMetadata({ title: "Free Online Tools: Text, JSON, Developer & Image", description: "60+ free online tools: case converter, word counter, JSON formatter, YAML/CSV converters, regex tester, Base64, JWT decoder, QR codes, image converter and more. Private: runs in your browser.", path: "/tools/" });

export default function ToolsPage() {
  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<Wrench />}
        title="Tools"
        description={`${TOOLS.length} focused utilities for writing, data and code. Every tool processes your input locally in this browser; nothing is uploaded.`}
      />
      <div className="mt-8">
        <ToolDirectory />
      </div>
    </PageContainer>
  );
}
