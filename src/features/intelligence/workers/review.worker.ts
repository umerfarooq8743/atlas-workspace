import { reviewDocument } from "../domain/reviewer";
import type { WorkspaceDocument } from "../services/records";

self.onmessage = (
  event: MessageEvent<{
    raw: unknown;
    kind: WorkspaceDocument["kind"];
    now: number;
  }>,
) => {
  try {
    self.postMessage({
      ok: true,
      review: reviewDocument(event.data.raw, event.data.kind, event.data.now),
    });
  } catch (error) {
    self.postMessage({
      ok: false,
      error: error instanceof Error ? error.message : "Review failed.",
    });
  }
};
