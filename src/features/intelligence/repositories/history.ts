import type { StorageAdapter } from "@/lib/storage/adapter";
import { getStorage } from "@/lib/storage/database";
import {
  emptyState,
  stateSchema,
  type IntelligenceState,
} from "../schemas/state";

export async function loadHistory(
  adapter?: StorageAdapter,
): Promise<IntelligenceState> {
  const storage = adapter ?? (await getStorage());
  const raw = await storage.get("intelligence", "workspace-intelligence");
  if (raw === undefined) return emptyState();
  const result = stateSchema.safeParse(raw);
  if (!result.success)
    throw new Error(
      "Intelligence history is damaged or from a newer version. Download recovery data before resetting history. Original documents are unaffected.",
    );
  return result.data;
}
let pending: Promise<unknown> = Promise.resolve();
export function updateHistory(
  change: (state: IntelligenceState) => IntelligenceState,
  adapter?: StorageAdapter,
): Promise<IntelligenceState> {
  const work = pending
    .catch(() => undefined)
    .then(async () => {
      const storage = adapter ?? (await getStorage());
      const next = stateSchema.parse(change(await loadHistory(storage)));
      await storage.put("intelligence", next);
      return next;
    });
  pending = work;
  return work;
}
