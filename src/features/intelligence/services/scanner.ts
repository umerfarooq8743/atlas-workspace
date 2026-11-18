import { getStorage, estimateStorage } from "@/lib/storage/database";
import type { StorageAdapter } from "@/lib/storage/adapter";
import type { ReviewableKind as DocumentKind } from "../schemas/state";
import { createId } from "@/lib/id";
import {
  reviewSchema,
  type Review,
  type ScanRun,
  type Finding,
  type RecordRef,
} from "../schemas/state";
import { kinds, repositories, recordKey } from "./records";
import { fingerprint, tokenSimilarity } from "../domain/similarity";

export type Processor = (
  raw: unknown,
  kind: DocumentKind,
  now: number,
  signal?: AbortSignal,
) => Promise<Review>;
export function workerReview(
  raw: unknown,
  kind: DocumentKind,
  now: number,
  signal?: AbortSignal,
): Promise<Review> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Scan cancelled", "AbortError"));
      return;
    }
    let worker: Worker;
    try {
      worker = new Worker(
        new URL("../workers/review.worker.ts", import.meta.url),
      );
    } catch {
      reject(
        new Error(
          "This browser could not start a review worker. Enable browser workers and retry; no content was changed.",
        ),
      );
      return;
    }
    const finish = (error?: Error, review?: Review) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker.terminate();
      if (error) reject(error);
      else resolve(review!);
    };
    const abort = () =>
      finish(new DOMException("Scan cancelled", "AbortError"));
    const timer = setTimeout(
      () =>
        finish(
          new Error(
            "Review exceeded the 15-second budget; try a smaller record.",
          ),
        ),
      15000,
    );
    signal?.addEventListener("abort", abort, { once: true });
    worker.onerror = () =>
      finish(new Error("Review worker failed. No document was modified."));
    worker.onmessage = (event) => {
      if (!event.data.ok) {
        finish(new Error(String(event.data.error)));
        return;
      }
      const parsed = reviewSchema.safeParse(event.data.review);
      if (!parsed.success)
        finish(new Error("Review worker returned invalid results."));
      else finish(undefined, parsed.data);
    };
    try {
      worker.postMessage({ raw, kind, now });
    } catch {
      finish(new Error("Record could not be sent to the local worker."));
    }
  });
}

// Session cache only: never persisted or used as authoritative document storage.
const cache = new Map<string, { identity: string; review: Review }>();
export function clearReviewCache() {
  cache.clear();
}
export async function scanWorkspace(
  options: {
    kind?: DocumentKind;
    selected?: string[];
    signal?: AbortSignal;
    onProgress?: (processed: number, title: string) => void;
    adapter?: StorageAdapter;
    processor?: Processor;
    now?: number;
  } = {},
): Promise<{
  run: ScanRun;
  records: RecordRef[];
  storage: Awaited<ReturnType<typeof estimateStorage>>;
}> {
  const start = Date.now(),
    now = options.now ?? start;
  const adapter = options.adapter ?? (await getStorage());
  const processor = options.processor ?? workerReview;
  const findings: Finding[] = [],
    reviews: Review[] = [],
    records: RecordRef[] = [],
    notChecked: string[] = [];
  let processed = 0,
    status: ScanRun["status"] = "completed";
  outer: for (const kind of options.kind ? [options.kind] : kinds) {
    const store = repositories[kind].store;
    const ids = adapter.keys
      ? await adapter.keys(store)
      : (await adapter.getAll(store)).flatMap((r) =>
          r && typeof r === "object" && "id" in r ? [String(r.id)] : [],
        );
    for (const id of ids) {
      if (options.signal?.aborted) {
        status = "cancelled";
        break outer;
      }
      if (options.selected && !options.selected.includes(`${kind}:${id}`))
        continue;
      if (processed >= 500) {
        notChecked.push(
          "Workspace limited to 500 records per scan. Scan by type or selected items for further coverage.",
        );
        break outer;
      }
      const raw = await adapter.get(store, id);
      if (
        kind === "note" &&
        raw &&
        typeof raw === "object" &&
        "trashedAt" in raw &&
        raw.trashedAt !== null &&
        raw.trashedAt !== undefined
      )
        continue;
      processed++;
      try {
        const identity =
          fingerprint(JSON.stringify(raw)) + `:${Math.floor(now / 86400000)}`;
        const key = `${kind}:${id}`;
        const hit = cache.get(key);
        const review =
          hit?.identity === identity
            ? hit.review
            : await processor(raw, kind, now, options.signal);
        if (options.signal?.aborted) {
          status = "cancelled";
          break outer;
        }
        // Bound retained content to avoid a second in-memory workspace copy.
        if (cache.size >= 40) cache.delete(cache.keys().next().value!);
        cache.set(key, { identity, review });
        records.push(review.record);
        findings.push(...review.findings);
        notChecked.push(
          ...review.notChecked.map((s) => `${review.record.title}: ${s}`),
        );
        if (reviews.length < 100)
          reviews.push({ ...review, findings: [], metrics: {} });
        else if (
          !notChecked.includes(
            "Similarity matching limited to first 100 reviewed records.",
          )
        )
          notChecked.push(
            "Similarity matching limited to first 100 reviewed records.",
          );
        options.onProgress?.(processed, review.record.title);
      } catch (error) {
        if (options.signal?.aborted) {
          status = "cancelled";
          break outer;
        }
        notChecked.push(
          `${kind} ${id}: Not checked — ${error instanceof Error ? error.message : "review failed"}. Original record retained; use My Documents recovery for damaged records.`,
        );
        options.onProgress?.(processed, `${kind}: not checked`);
      }
      if (findings.length >= 1400) {
        notChecked.push(
          "Finding budget reached; remaining records not checked. Scan selected items for more detail.",
        );
        break outer;
      }
    }
  }
  let similarityFindings = 0;
  for (let a = 0; a < reviews.length && similarityFindings < 100; a++)
    for (let b = a + 1; b < reviews.length && similarityFindings < 100; b++) {
      const left = reviews[a],
        right = reviews[b];
      if (
        left.record.kind !== right.record.kind ||
        !left.normalized ||
        !right.normalized
      )
        continue;
      const exact = left.normalized === right.normalized;
      const similarity = exact ? 1 : tokenSimilarity(left.tokens, right.tokens);
      if (
        !exact &&
        (left.tokens.length < 20 ||
          right.tokens.length < 20 ||
          similarity < 0.85 ||
          !["note", "document", "resume"].includes(left.record.kind))
      )
        continue;
      similarityFindings++;
      findings.push({
        id: `similarity:${recordKey(left.record)}:${recordKey(right.record)}`,
        rule: exact ? "duplicate-content" : "similar-content",
        version: 1,
        title: exact
          ? "Matching normalized content"
          : "Potentially similar documents",
        description: `${left.record.title} and ${right.record.title}`,
        severity: exact ? "warning" : "info",
        record: left.record,
        related: right.record,
        fingerprint: `${left.fingerprint}|${right.fingerprint}`,
        evidence: exact
          ? "Full normalized content is equal; titles and timestamps are not compared."
          : `Token-set Jaccard overlap ${(similarity * 100).toFixed(1)}%; first 2,000 distinct tokens considered.`,
        reason: exact
          ? "Normalized content equality, separately checked from fingerprints."
          : "Jaccard threshold 85%, at least 20 distinct tokens each.",
        recommendation:
          "Open both records and compare before deciding which to keep. No automatic deletion.",
        certainty: exact
          ? "Equal normalized content; formatting and metadata may differ."
          : "Similarity heuristic, not proof of duplication.",
      });
    }
  const recovery = adapter.keys
    ? await adapter.keys("quarantine")
    : await adapter.getAll("quarantine");
  if (recovery.length)
    notChecked.push(
      `${recovery.length} existing recovery records. Open My Documents recovery; raw recovery bodies are not analyzed.`,
    );
  const storage = await estimateStorage();
  if (
    storage.usage !== null &&
    storage.quota &&
    storage.usage / storage.quota >= 0.8
  )
    notChecked.push(
      `Storage pressure: ${Math.round((storage.usage / storage.quota) * 100)}% of estimated browser quota used. Export a workspace backup.`,
    );
  return {
    run: {
      id: createId("scan"),
      at: now,
      status,
      label: options.selected
        ? "Selected items"
        : options.kind
          ? `${options.kind} scan`
          : "Workspace scan",
      scanned: records.length,
      datasets: records.filter((r) => r.kind === "dataset").length,
      findings: findings.slice(0, 1500),
      notChecked: [...new Set(notChecked)],
      duration: Date.now() - start,
    },
    records,
    storage,
  };
}
