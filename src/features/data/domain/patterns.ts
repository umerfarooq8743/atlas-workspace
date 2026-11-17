import { numericMeasures } from "./exploration";
import type { InsightColumn } from "./insights";
import type { CellValue } from "./types";

export interface Relationship {
  id: string;
  x: string;
  y: string;
  correlation: number;
  pairs: number;
  coverage: number;
  points: Array<{ x: number; y: number }>;
  finding: string;
}

export interface PatternReport {
  sourceRows: number;
  sampledRows: number;
  eligibleColumns: number;
  checkedColumns: number;
  testedPairs: number;
  relationships: Relationship[];
}

/** Bounded, evenly spaced exploratory sample; no random results or data mutation. */
export function discoverPatterns(
  columns: InsightColumn[],
  rows: CellValue[][],
): PatternReport {
  const measures = numericMeasures(columns);
  const selected = measures.slice(0, 8);
  const size = Math.min(rows.length, 10000);
  const sample = Array.from(
    { length: size },
    (_, i) => rows[Math.floor((i * rows.length) / size)]!,
  );
  const relationships: Relationship[] = [];
  let testedPairs = 0;
  for (let a = 0; a < selected.length; a++) {
    for (let b = a + 1; b < selected.length; b++) {
      testedPairs++;
      const x = selected[a]!,
        y = selected[b]!;
      const pairs: Array<{ x: number; y: number }> = [];
      let scaleX = 0,
        scaleY = 0;
      for (const row of sample) {
        const vx = row[x.index],
          vy = row[y.index];
        if (
          typeof vx !== "number" ||
          typeof vy !== "number" ||
          !Number.isFinite(vx) ||
          !Number.isFinite(vy)
        )
          continue;
        pairs.push({ x: vx, y: vy });
        scaleX = Math.max(scaleX, Math.abs(vx));
        scaleY = Math.max(scaleY, Math.abs(vy));
      }
      // Sparse pairs can give a misleading impression of the current view.
      if (pairs.length < 12 || pairs.length / size < 0.5 || !scaleX || !scaleY)
        continue;
      let meanX = 0,
        meanY = 0,
        xx = 0,
        yy = 0,
        xy = 0;
      pairs.forEach((p, i) => {
        // Scale before arithmetic to avoid overflow with very large finite values.
        const vx = p.x / scaleX,
          vy = p.y / scaleY;
        const dx = vx - meanX,
          dy = vy - meanY;
        meanX += dx / (i + 1);
        meanY += dy / (i + 1);
        xx += dx * (vx - meanX);
        yy += dy * (vy - meanY);
        xy += dx * (vy - meanY);
      });
      const r = xy / Math.sqrt(xx * yy);
      if (!Number.isFinite(r) || Math.abs(r) < 0.7) continue;
      const correlation = Math.max(-1, Math.min(1, r));
      relationships.push({
        id: JSON.stringify([x.id, y.id]),
        x: x.name,
        y: y.name,
        correlation,
        pairs: pairs.length,
        coverage: pairs.length / size,
        points: Array.from(
          { length: Math.min(120, pairs.length) },
          (_, i) =>
            pairs[
              Math.floor((i * pairs.length) / Math.min(120, pairs.length))
            ]!,
        ),
        finding: `${x.name} and ${y.name} tend to move ${r > 0 ? "together" : "in opposite directions"} in this view (${pairs.length.toLocaleString()} paired values).`,
      });
    }
  }
  relationships.sort(
    (a, b) =>
      Math.abs(b.correlation) - Math.abs(a.correlation) ||
      a.id.localeCompare(b.id),
  );
  return {
    sourceRows: rows.length,
    sampledRows: size,
    eligibleColumns: measures.length,
    checkedColumns: selected.length,
    testedPairs,
    relationships: relationships.slice(0, 6),
  };
}
