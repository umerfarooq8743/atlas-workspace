export interface MeasuredBlock {
  key: string;
  height: number;
  keepWithNext?: boolean;
}

/**
 * Greedy block paginator.
 *
 * Blocks chained with `keepWithNext` form a unit that moves to the next page
 * together (so headings never end a page and entry headers stay with their
 * first bullet). Units taller than a full page are split block by block so
 * content is never lost or clipped.
 *
 * Returns block keys grouped per page. Always returns at least one page.
 */
export function paginateBlocks(blocks: MeasuredBlock[], firstPageHeight: number, pageHeight: number, tolerance = 0.5): string[][] {
  const pages: string[][] = [[]];
  let remaining = firstPageHeight;

  const newPage = () => {
    pages.push([]);
    remaining = pageHeight;
  };
  const current = () => pages[pages.length - 1] as string[];

  // Group into units.
  const units: MeasuredBlock[][] = [];
  let unit: MeasuredBlock[] = [];
  for (const b of blocks) {
    unit.push(b);
    if (!b.keepWithNext) {
      units.push(unit);
      unit = [];
    }
  }
  if (unit.length) units.push(unit);

  for (const u of units) {
    const total = u.reduce((sum, b) => sum + Math.max(0, b.height), 0);
    if (total <= remaining + tolerance) {
      u.forEach((b) => current().push(b.key));
      remaining -= total;
      continue;
    }
    if (current().length > 0 && total <= pageHeight + tolerance) {
      newPage();
      u.forEach((b) => current().push(b.key));
      remaining -= total;
      continue;
    }
    // Oversized unit (or nothing fits on an empty page): place block by block.
    for (const b of u) {
      const h = Math.max(0, b.height);
      if (h > remaining + tolerance && current().length > 0) newPage();
      current().push(b.key);
      remaining -= h;
    }
  }
  return pages;
}

/** Paginates independent columns; the page count is the longest column. */
export function paginateColumns(
  columns: Record<string, MeasuredBlock[]>,
  firstPageHeight: number,
  pageHeight: number,
): { pageCount: number; columns: Record<string, string[][]> } {
  const result: Record<string, string[][]> = {};
  let pageCount = 1;
  for (const [name, blocks] of Object.entries(columns)) {
    const pages = blocks.length ? paginateBlocks(blocks, firstPageHeight, pageHeight) : [[]];
    result[name] = pages;
    pageCount = Math.max(pageCount, pages.length);
  }
  return { pageCount, columns: result };
}
