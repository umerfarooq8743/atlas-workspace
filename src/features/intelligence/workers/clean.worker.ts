import { cleanDataset, actionInputSchema } from "../domain/cleaning";
import { datasetSchema } from "@/features/data/schemas/dataset";
self.onmessage = (event: MessageEvent) => {
  try {
    const result = cleanDataset(
      datasetSchema.parse(event.data.doc),
      actionInputSchema.parse(event.data.input),
    );
    self.postMessage({ ok: true, result });
  } catch (e) {
    self.postMessage({
      ok: false,
      error: e instanceof Error ? e.message : "Cleaning failed.",
    });
  }
};
