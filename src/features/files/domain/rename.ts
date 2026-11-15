import { ARCHIVE_LIMITS, cleanPart, uniquePaths } from "./archive";

export interface RenameOptions {
  base: string;
  prefix: string;
  suffix: string;
  find: string;
  replace: string;
  numbered: boolean;
  start: number;
  padding: number;
  letterCase: "keep" | "lower" | "upper";
}

export const DEFAULT_RENAME: RenameOptions = { base: "", prefix: "", suffix: "", find: "", replace: "", numbered: false, start: 1, padding: 3, letterCase: "keep" };

export function renameFiles(names: string[], options: RenameOptions): Array<{ original: string; name: string; changed: boolean }> {
  if (names.length > ARCHIVE_LIMITS.maxFiles) throw new Error(`Choose at most ${ARCHIVE_LIMITS.maxFiles} files.`);
  if (!Number.isSafeInteger(options.start) || options.start < 0 || options.start > 999999) throw new Error("Starting number must be an integer from 0 to 999999.");
  if (!Number.isInteger(options.padding) || options.padding < 1 || options.padding > 6) throw new Error("Number padding must be from 1 to 6.");
  if ([options.base, options.prefix, options.suffix, options.find, options.replace].some((value) => value.length > 100)) throw new Error("Each naming field can contain at most 100 characters.");
  const planned = names.map((original, index) => {
    const leaf = original.split(/[\\/]/).pop() || "file";
    const dot = leaf.lastIndexOf(".");
    const extension = dot > 0 ? leaf.slice(dot) : "";
    if (extension.length > 40) throw new Error("File extensions longer than 40 characters are not supported; the extension was not changed.");
    let stem = options.base || (dot > 0 ? leaf.slice(0, dot) : leaf);
    if (options.find) stem = stem.split(options.find).join(options.replace);
    if (options.letterCase === "lower") stem = stem.toLowerCase();
    if (options.letterCase === "upper") stem = stem.toUpperCase();
    const number = options.numbered ? `_${String(options.start + index).padStart(options.padding, "0")}` : "";
    const safeStem = cleanPart(`${options.prefix}${stem}${options.suffix}${number}`, "file").slice(0, 100).replace(/[. ]+$/g, "") || "file";
    return cleanPart(`${safeStem}${extension}`, "file");
  });
  return uniquePaths(planned).map((name, index) => ({ original: names[index]!, name, changed: name !== names[index] }));
}
