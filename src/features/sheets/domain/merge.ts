import { internStyle, SHEET_LIMITS, uniqueSheetName, type Sheet, type Workbook } from "./model";
import { limitCheck, renameSheet, type OpResult } from "./ops";

/*
 * Adding imported sheets to an existing workbook. Nothing is overwritten:
 * sheets with a name that already exists get a number, references between
 * the imported sheets follow the rename, and style indexes are remapped
 * into the target's style table.
 */
export function appendSheets(target: Workbook, source: Workbook): OpResult {
  if (target.sheets.length + source.sheets.length > SHEET_LIMITS.maxSheets) return { error: `A workbook can have at most ${SHEET_LIMITS.maxSheets} sheets.` };
  // 1. Give imported sheets names that are unique in the combined workbook (formulas inside the import follow).
  let src = source;
  const taken = { ...target, sheets: [...target.sheets] };
  for (let i = 0; i < src.sheets.length; i++) {
    const name = src.sheets[i]!.name;
    const unique = uniqueSheetName({ ...taken, sheets: [...taken.sheets, ...src.sheets.filter((_, j) => j !== i)] }, name);
    if (unique !== name) {
      const res = renameSheet(src, i, unique);
      if (!res.wb) return res;
      src = res.wb;
    }
    taken.sheets.push(src.sheets[i]!);
  }
  // 2. Remap style indexes.
  let next = target;
  const map = new Map<number, number>();
  for (let i = 0; i < src.styles.length; i++) {
    const res = internStyle(next, src.styles[i]!);
    next = res.wb;
    map.set(i, res.index);
  }
  const sheets: Sheet[] = src.sheets.map((sheet) => {
    const cells: Sheet["cells"] = {};
    for (const [rk, row] of Object.entries(sheet.cells)) {
      const out: Sheet["cells"][string] = {};
      for (const [ck, cell] of Object.entries(row)) {
        const s = cell.s !== undefined ? map.get(cell.s) : undefined;
        const copy = { ...cell };
        if (s) copy.s = s;
        else delete copy.s;
        out[ck] = copy;
      }
      cells[rk] = out;
    }
    return { ...sheet, cells };
  });
  return limitCheck({ ...next, sheets: [...next.sheets, ...sheets], activeSheet: next.sheets.length });
}
