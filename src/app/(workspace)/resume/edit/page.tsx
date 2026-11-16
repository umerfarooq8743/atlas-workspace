"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ResumeEditor } from "@/features/resume/components/resume-editor";
import { EmptyState } from "@/components/ui/display";

function EditorRoute() {
  const id = useSearchParams().get("id");
  if (!id) return <EmptyState className="flex-1" headingLevel={1} title="No resume selected" description="Open a resume from the Resume Builder." />;
  // Keyed so switching documents fully resets editor state and history.
  return <ResumeEditor key={id} id={id} />;
}

export default function ResumeEditPage() {
  return (
    <Suspense>
      <EditorRoute />
    </Suspense>
  );
}
