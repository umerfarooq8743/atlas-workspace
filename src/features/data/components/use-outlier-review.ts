"use client";
import { useEffect, useMemo, useState } from "react";
import {
  numericMeasures,
  reviewOutliers,
  type OutlierReview,
} from "../domain/exploration";
import type { InsightColumn } from "../domain/insights";
import type { CellValue } from "../domain/types";

export function useOutlierReview(
  columns: InsightColumn[],
  rows: CellValue[][],
) {
  const local = useMemo(
    () => (rows.length <= 2000 ? reviewOutliers(columns, rows) : null),
    [columns, rows],
  );
  const [completed, setCompleted] = useState<{
    columns: InsightColumn[];
    rows: CellValue[][];
    review: OutlierReview | null;
    error: string | null;
  } | null>(null);
  useEffect(() => {
    if (local) return;
    const finish = (review: OutlierReview | null, error: string | null) =>
      setCompleted({ columns, rows, review, error });
    let worker: Worker;
    try {
      worker = new Worker(
        new URL("../workers/outlier-review.worker.ts", import.meta.url),
      );
    } catch {
      void Promise.resolve().then(() =>
        finish(
          null,
          "This browser could not start the analysis worker. Charts remain available.",
        ),
      );
      return;
    }
    const clean = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const timer = setTimeout(() => {
      clean();
      finish(
        null,
        "Unusual-value checks took too long and were stopped. Try a smaller segment.",
      );
    }, 10000);
    const measures = numericMeasures(columns);
    worker.onmessage = (
      event: MessageEvent<
        { ok: true; review: OutlierReview } | { ok: false; error: string }
      >,
    ) => {
      clean();
      if (event.data.ok)
        finish(
          { ...event.data.review, eligibleColumns: measures.length },
          null,
        );
      else finish(null, event.data.error);
    };
    worker.onerror = () => {
      clean();
      finish(
        null,
        "The analysis worker could not run. Try reloading the page.",
      );
    };
    try {
      // Send only numeric measures, never names, IDs or other personal columns.
      const selected = measures.slice(0, 8);
      worker.postMessage({
        columns: selected,
        rows: rows.map((r) =>
          selected.map((c) =>
            typeof r[c.index] === "number" ? r[c.index] : null,
          ),
        ),
      });
    } catch {
      clean();
      void Promise.resolve().then(() =>
        finish(null, "Could not prepare this dataset for analysis."),
      );
    }
    return clean;
  }, [columns, rows, local]);
  const current =
    completed?.columns === columns && completed?.rows === rows
      ? completed
      : null;
  return local
    ? { review: local, error: null, busy: false }
    : {
        review: current?.review ?? null,
        error: current?.error ?? null,
        busy: current === null,
      };
}
