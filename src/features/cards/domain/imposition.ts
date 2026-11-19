/*
 * Print imposition: how many cards fit on a sheet, where each one goes,
 * and where the crop marks are. Pure maths in millimetres; the PDF writer
 * only draws what this returns.
 */

export const SHEETS = {
  a4: { label: "A4", widthMm: 210, heightMm: 297 },
  letter: { label: "US Letter", widthMm: 215.9, heightMm: 279.4 },
} as const;
export type SheetId = keyof typeof SHEETS;

export interface Placement {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SheetLayout {
  pageWidth: number;
  pageHeight: number;
  columns: number;
  rows: number;
  placements: Placement[];
  /** Crop-mark segments [x1, y1, x2, y2] drawn outside the card grid. */
  marks: Array<[number, number, number, number]>;
}

/** Room around the grid for crop marks, and the mark length/offset. */
const MARGIN = 8;
const MARK = 4;
const MARK_GAP = 1.5;

function grid(cardW: number, cardH: number, pageW: number, pageH: number, gap: number) {
  const usableW = pageW - MARGIN * 2;
  const usableH = pageH - MARGIN * 2;
  const columns = Math.max(0, Math.floor((usableW + gap) / (cardW + gap)));
  const rows = Math.max(0, Math.floor((usableH + gap) / (cardH + gap)));
  return { columns, rows, count: columns * rows };
}

/**
 * Lays out as many cards as fit on one sheet, trying portrait and
 * landscape and keeping the orientation that fits more (portrait wins
 * ties). Cards are butted together (gap 0) so one straight cut separates
 * neighbours, the way print shops cut business cards. A card bigger than
 * the sheet returns zero placements.
 */
export function layoutSheet(cardWidthMm: number, cardHeightMm: number, sheet: SheetId = "a4", gapMm = 0): SheetLayout {
  const base = SHEETS[sheet];
  const portrait = grid(cardWidthMm, cardHeightMm, base.widthMm, base.heightMm, gapMm);
  const landscape = grid(cardWidthMm, cardHeightMm, base.heightMm, base.widthMm, gapMm);
  const useLandscape = landscape.count > portrait.count;
  const pageWidth = useLandscape ? base.heightMm : base.widthMm;
  const pageHeight = useLandscape ? base.widthMm : base.heightMm;
  const { columns, rows } = useLandscape ? landscape : portrait;

  const gridW = columns * cardWidthMm + Math.max(0, columns - 1) * gapMm;
  const gridH = rows * cardHeightMm + Math.max(0, rows - 1) * gapMm;
  const left = (pageWidth - gridW) / 2;
  const top = (pageHeight - gridH) / 2;

  const placements: Placement[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      placements.push({ x: left + c * (cardWidthMm + gapMm), y: top + r * (cardHeightMm + gapMm), width: cardWidthMm, height: cardHeightMm });
    }
  }

  // Marks continue every cut line outside the grid, never over the artwork.
  const marks: SheetLayout["marks"] = [];
  if (placements.length) {
    const xs = new Set<number>();
    const ys = new Set<number>();
    for (const p of placements) {
      xs.add(round(p.x));
      xs.add(round(p.x + p.width));
      ys.add(round(p.y));
      ys.add(round(p.y + p.height));
    }
    for (const x of xs) {
      marks.push([x, top - MARK_GAP - MARK, x, top - MARK_GAP]);
      marks.push([x, top + gridH + MARK_GAP, x, top + gridH + MARK_GAP + MARK]);
    }
    for (const y of ys) {
      marks.push([left - MARK_GAP - MARK, y, left - MARK_GAP, y]);
      marks.push([left + gridW + MARK_GAP, y, left + gridW + MARK_GAP + MARK, y]);
    }
  }
  // Every mark coordinate is rounded the same way (no 10.599999… vs 10.6).
  return { pageWidth, pageHeight, columns, rows, placements, marks: marks.map((m) => m.map(round) as [number, number, number, number]) };
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}

export const MM_TO_PT = 72 / 25.4;
