import { z } from "zod";
import { getStorage } from "@/lib/storage/database";
import type { StorageAdapter } from "@/lib/storage/adapter";
import { createId } from "@/lib/id";
import {
  datasetRepository,
  type Dataset,
} from "@/features/data/schemas/dataset";
import { datasetSchema } from "@/features/data/schemas/dataset";
import { resumeDocumentSchema } from "@/features/resume/schemas/resume";
import { noteSchema } from "@/features/notes/schemas/note";
import { bannerSchema } from "@/features/banners/schemas/banner";
import { snippetSchema } from "@/features/documents/services/snippets";
import { workbookDocumentSchema } from "@/features/sheets/schemas/workbook";
import { writerDocumentSchema } from "@/features/writer/schemas/document";
import {
  DocumentRepository,
  type BaseDocument,
} from "@/lib/storage/repository";
import { repositories, recordRef, type WorkspaceDocument } from "./records";
import { fingerprint } from "../domain/similarity";
import type { RecordRef } from "../schemas/state";
import {
  cleanDataset,
  actionInputSchema,
  type ActionInput,
} from "../domain/cleaning";
export { actionInputSchema } from "../domain/cleaning";

export interface ActionPreview {
  input: ActionInput;
  source: RecordRef;
  fingerprint: string;
  beforeRows?: number;
  afterRows?: number;
  changes: string[];
  outputTitle: string;
}

export async function readDocument(
  ref: Pick<RecordRef, "kind" | "id">,
  adapter?: StorageAdapter,
): Promise<WorkspaceDocument> {
  const storage = adapter ?? (await getStorage());
  const raw = await storage.get(repositories[ref.kind].store, ref.id);
  if (raw === undefined)
    throw new Error(
      "This record no longer exists in this browser. Rescan the workspace.",
    );
  const parsed = repositories[ref.kind].validate(raw);
  if (!parsed.ok || !parsed.value)
    throw new Error(`Record could not be reviewed: ${parsed.reason}`);
  return parsed.value as WorkspaceDocument;
}
function computeCleaning(
  doc: Dataset,
  input: ActionInput,
  local: boolean,
): Promise<ReturnType<typeof cleanDataset>> {
  if (local) return Promise.resolve(cleanDataset(doc, input));
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(
        new URL("../workers/clean.worker.ts", import.meta.url),
      );
    } catch {
      reject(
        new Error("Could not start the cleaning worker. No content changed."),
      );
      return;
    }
    const finish = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const timer = setTimeout(() => {
      finish();
      reject(
        new Error("Cleaning exceeded the 15-second budget. No copy was saved."),
      );
    }, 15000);
    worker.onmessage = (event) => {
      finish();
      if (event.data.ok) resolve(event.data.result);
      else reject(new Error(String(event.data.error)));
    };
    worker.onerror = () => {
      finish();
      reject(
        new Error("Cleaning worker failed; original content is unchanged."),
      );
    };
    try {
      worker.postMessage({ doc, input });
    } catch {
      finish();
      reject(new Error("Could not prepare the local cleaning job."));
    }
  });
}
export async function previewAction(
  rawInput: unknown,
  adapter?: StorageAdapter,
): Promise<ActionPreview> {
  const input = actionInputSchema.parse(rawInput);
  const doc = await readDocument(input, adapter);
  const base = {
    input,
    source: recordRef(doc),
    fingerprint: fingerprint(JSON.stringify(doc)),
    outputTitle: `${doc.title || "Untitled"} (organized copy)`,
    changes: [] as string[],
  };
  if (input.action === "clean-copy") {
    if (doc.kind !== "dataset")
      throw new Error("Cleaning supports datasets only.");
    if (!input.trim && !input.duplicates && !input.empty)
      throw new Error("Select at least one cleaning rule.");
    if (doc.rows.length > 10000 || doc.columns.length > 50)
      throw new Error(
        "One-click cleaning is limited to 10,000 rows and 50 columns. Open Data Import for larger datasets.",
      );
    const result = await computeCleaning(doc, input, Boolean(adapter));
    return {
      ...base,
      outputTitle: `${doc.title} (cleaned copy)`,
      beforeRows: doc.rows.length,
      afterRows: result.rows.length,
      changes: [
        `${result.counts.trimmedCells} cells with whitespace normalized`,
        `${result.counts.emptyRemoved} empty rows removed`,
        `${result.counts.duplicatesRemoved} repeated rows removed; keeps first occurrence`,
        "Missing cells stay missing. Invalid values are not silently changed.",
      ],
    };
  }
  base.outputTitle =
    `${doc.kind[0].toUpperCase()}${doc.kind.slice(1)} — ${doc.title.trim() || "Untitled"} — ${new Date(doc.createdAt).toISOString().slice(0, 10)}`.slice(
      0,
      180,
    );
  base.changes = [
    `Create a separate ${doc.kind} named “${base.outputTitle}”.`,
    "Original title and content are preserved. Grouping uses document type and creation date only.",
  ];
  return base;
}

/** The UI must present this preview and collect explicit approval. Never run from command recognition. */
export async function executeAction(
  preview: ActionPreview,
  approved: boolean,
  adapter?: StorageAdapter,
): Promise<RecordRef> {
  if (approved !== true)
    throw new Error("Explicit approval is required before creating a copy.");
  const storage = adapter ?? (await getStorage());
  const fresh = await previewAction(preview.input, adapter);
  if (
    fresh.fingerprint !== preview.fingerprint ||
    fresh.outputTitle !== preview.outputTitle ||
    JSON.stringify(fresh.changes) !== JSON.stringify(preview.changes)
  )
    throw new Error(
      "Source or plan changed after preview. Analyze again before approving.",
    );
  const source = await readDocument(fresh.source, storage);
  const now = Date.now();
  let output: WorkspaceDocument = {
    ...source,
    id: createId(source.kind),
    title: fresh.outputTitle,
    createdAt: now,
    updatedAt: now,
  };
  if (source.kind === "dataset" && preview.input.action === "clean-copy") {
    const result = await computeCleaning(
      source,
      preview.input,
      Boolean(adapter),
    );
    output = {
      ...source,
      id: createId("dataset"),
      title: fresh.outputTitle,
      createdAt: now,
      updatedAt: now,
      rows: result.rows.map((r) => r.cells.map((c) => c.value)),
      summary: {
        ...source.summary,
        steps: [...source.summary.steps, ...fresh.changes],
        issues: result.issues.length,
        quality: result.quality.score,
      },
    };
    if (!datasetRepository.validate(output).ok)
      throw new Error("Cleaned output failed dataset validation.");
  }
  const repo = repositories[source.kind];
  // Reuse the repository write contract with the supplied adapter, including validation/events.
  const schemas = {
    resume: resumeDocumentSchema,
    note: noteSchema,
    banner: bannerSchema,
    snippet: snippetSchema,
    dataset: datasetSchema,
    workbook: workbookDocumentSchema,
    document: writerDocumentSchema,
  };
  const writer = new DocumentRepository<BaseDocument>({
    store: repo.store,
    kind: source.kind,
    schema: schemas[source.kind] as z.ZodType<BaseDocument>,
    currentVersion: source.schemaVersion,
    getAdapter: async () => storage,
  });
  const created = await writer.create(output);
  const saved = await storage.get(repo.store, created.id);
  if (
    !saved ||
    JSON.stringify(repo.validate(saved).value) !== JSON.stringify(created)
  )
    throw new Error(
      "Saved copy could not be verified. Inspect My Documents before retrying; the original is unchanged.",
    );
  return recordRef(created as WorkspaceDocument);
}
