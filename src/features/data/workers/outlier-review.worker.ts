import { reviewOutliers } from "../domain/exploration";
import type { InsightColumn } from "../domain/insights";
import type { CellValue } from "../domain/types";

self.onmessage = (
  event: MessageEvent<{ columns: InsightColumn[]; rows: CellValue[][] }>,
) => {
  try {
    self.postMessage({
      ok: true,
      review: reviewOutliers(event.data.columns, event.data.rows),
    });
  } catch {
    self.postMessage({
      ok: false,
      error:
        "Unusual-value checks could not finish. Try a smaller dataset or segment.",
    });
  }
};
