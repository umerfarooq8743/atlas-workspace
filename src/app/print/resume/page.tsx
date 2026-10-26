"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ResumePrintView } from "@/features/resume/components/print-view";

function PrintRoute() {
  const params = useSearchParams();
  const id = params.get("id");
  if (!id) return <p className="p-10 text-center text-sm text-muted-foreground">No resume selected.</p>;
  return <ResumePrintView id={id} autoPrint={params.get("print") === "1"} />;
}

export default function PrintResumePage() {
  return (
    <Suspense>
      <PrintRoute />
    </Suspense>
  );
}
