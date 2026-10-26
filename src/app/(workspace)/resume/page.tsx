import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { ResumeLibrary } from "@/features/resume/components/resume-library";

export const metadata: Metadata = pageMetadata({ title: "Free Resume Builder with PDF Export", description: "Build a professional resume online for free: live preview, 8 ATS-friendly and modern templates, and PDF export with selectable text. No sign-up; your resume stays in your browser.", path: "/resume/" });

export default function ResumePage() {
  return (
    <Suspense>
      <ResumeLibrary />
    </Suspense>
  );
}
