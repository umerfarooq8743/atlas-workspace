"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ResumePrintView } from "@/features/resume/components/print-view";

function PrintRoute() {
  const params = useSearchParams();
  const id = params.get("id");
  if (!id) return <main className="p-10 text-center"><h1 className="text-lg font-semibold">No resume selected.</h1><p className="mt-2 text-sm text-muted-foreground">Open a resume and choose Export to prepare its print view.</p></main>;
  return <ResumePrintView id={id} autoPrint={params.get("print") === "1"} />;
}

export default function PrintResumePage() {
  return (
    <Suspense>
      <PrintRoute />
    </Suspense>
  );
}
