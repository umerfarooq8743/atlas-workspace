"use client";

import { useMemo } from "react";
import { bannerRepository } from "@/features/banners/schemas/banner";
import { datasetRepository } from "@/features/data/schemas/dataset";
import { noteRepository } from "@/features/notes/schemas/note";
import { resumeRepository } from "@/features/resume/services/resume-repository";
import { workbookRepository } from "@/features/sheets/schemas/workbook";
import { writerRepository } from "@/features/writer/schemas/document";
import { invoiceRepository } from "@/features/invoices/schemas/invoice";
import { useCollection } from "@/hooks/use-repository";
import { bannerToItem, datasetToItem, noteToItem, resumeToItem, workbookToItem, writerToItem, invoiceToItem, type LibraryItem } from "../services/library";

/**
 * Every document saved in this browser as library items, newest first
 * (snippets are left out; they belong to individual tools). Live: updates
 * when anything is saved, including in other tabs.
 */
export function useLibraryItems(): { items: LibraryItem[]; loading: boolean; error: string | null } {
  const resumes = useCollection(resumeRepository);
  const notes = useCollection(noteRepository);
  const banners = useCollection(bannerRepository);
  const datasets = useCollection(datasetRepository);
  const workbooks = useCollection(workbookRepository);
  const docs = useCollection(writerRepository);
  const invoices = useCollection(invoiceRepository);
  const items = useMemo(
    () =>
      [
        ...resumes.items.map(resumeToItem),
        ...notes.items.map(noteToItem).filter((n) => !n.trashed),
        ...banners.items.map(bannerToItem),
        ...datasets.items.map(datasetToItem),
        ...workbooks.items.map(workbookToItem),
        ...docs.items.map(writerToItem),
        ...invoices.items.map(invoiceToItem),
      ].sort((a, b) => b.updatedAt - a.updatedAt),
    [resumes.items, notes.items, banners.items, datasets.items, workbooks.items, docs.items, invoices.items],
  );
  const all = [resumes, notes, banners, datasets, workbooks, docs, invoices];
  return { items, loading: all.some((c) => c.loading), error: all.find((c) => c.error)?.error ?? null };
}
