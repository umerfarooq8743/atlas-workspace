"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/ui/display";
import { BannerEditor } from "@/features/banners/components/banner-editor";

function EditorRoute() {
  const id = useSearchParams().get("id");
  if (!id) return <EmptyState className="flex-1" headingLevel={1} title="No design selected" description="Open a design from Banner Studio." />;
  return <BannerEditor key={id} id={id} />;
}

export default function BannerEditPage() {
  return (
    <Suspense>
      <EditorRoute />
    </Suspense>
  );
}
