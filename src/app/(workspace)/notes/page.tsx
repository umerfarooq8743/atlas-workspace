import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { NotesApp } from "@/features/notes/components/notes-app";

export const metadata: Metadata = pageMetadata({ title: "Free Online Markdown Notepad", description: "A private Markdown notepad with live preview, tags, pinning, search, trash and backups. No sign-up; notes are saved in your browser.", path: "/notes/" });

export default function NotesPage() {
  return (
    <Suspense>
      <NotesApp />
    </Suspense>
  );
}
