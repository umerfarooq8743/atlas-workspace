import { describe, expect, it } from "vitest";
import { strToU8, unzipSync, zipSync } from "fflate";
import { ARCHIVE_LIMITS, cleanPart, createZip, extractEntry, listZip, safeArchivePath, uniquePaths } from "../../src/features/files/domain/archive";
import { DEFAULT_RENAME, renameFiles } from "../../src/features/files/domain/rename";

const file = (name: string, text = "hello") => ({ name, bytes: strToU8(text), lastModified: 1700000000000 });

describe("batch file renaming", () => {
  it("keeps Unicode, compound names, dotfiles and extensions", () => {
    expect(renameFiles(["\u6771\u4eac.txt", "report.final.PDF", ".env"], DEFAULT_RENAME).map((item) => item.name)).toEqual(["\u6771\u4eac.txt", "report.final.PDF", ".env"]);
  });
  it("combines a shared base, prefixes, suffixes and padded sequence numbers", () => {
    const result = renameFiles(["a.jpg", "b.png"], { ...DEFAULT_RENAME, base: "Trip", prefix: "2026-", suffix: "-edited", numbered: true, start: 9, padding: 3 });
    expect(result.map((item) => item.name)).toEqual(["2026-Trip-edited_009.jpg", "2026-Trip-edited_010.png"]);
    expect(result.every((item) => item.changed)).toBe(true);
  });
  it("uses literal replacement, applies case only to the stem and resolves collisions", () => {
    expect(renameFiles(["A[A].TXT", "a[a].TXT"], { ...DEFAULT_RENAME, find: "[", replace: "$&", letterCase: "lower" }).map((item) => item.name)).toEqual(["a$&a].TXT", "a$&a] (2).TXT"]);
    expect(renameFiles(["one.txt", "two.txt"], { ...DEFAULT_RENAME, base: "Same" }).map((item) => item.name)).toEqual(["Same.txt", "Same (2).txt"]);
  });
  it("normalises Unicode and deduplicates without changing the input", () => {
    const names = ["\u00e9.txt", "e\u0301.txt", "\u00c9.TXT"];
    const original = [...names];
    expect(renameFiles(names, DEFAULT_RENAME).map((item) => item.name)).toEqual(["\u00e9.txt", "\u00e9 (2).txt", "\u00c9 (3).TXT"]);
    expect(names).toEqual(original);
  });
  it("cleans paths, reserved device names and invalid characters", () => {
    expect(renameFiles(["C:\\folder\\CON.txt", "../draft?.txt"], DEFAULT_RENAME).map((item) => item.name)).toEqual(["_CON.txt", "draft.txt"]);
    expect(cleanPart("...", "file")).toBe("file");
    expect(safeArchivePath("../../a/../b.txt")).toBe("a/b.txt");
  });
  it("validates counts, numeric options and naming-field sizes", () => {
    expect(() => renameFiles(Array(201).fill("a"), DEFAULT_RENAME)).toThrow(/200/);
    for (const start of [-1, NaN, Infinity, 1.2, 1000000]) expect(() => renameFiles(["a"], { ...DEFAULT_RENAME, start })).toThrow(/Starting/);
    for (const padding of [0, 7, 1.2]) expect(() => renameFiles(["a"], { ...DEFAULT_RENAME, padding })).toThrow(/padding/);
    expect(() => renameFiles(["a"], { ...DEFAULT_RENAME, prefix: "a".repeat(101) })).toThrow(/100/);
    expect(() => renameFiles(["report." + "a".repeat(41)], DEFAULT_RENAME)).toThrow(/extensions longer/);
    expect(renameFiles([], DEFAULT_RENAME)).toEqual([]);
  });
});

describe("bounded ZIP operations", () => {
  it("round-trips UTF-8 and binary files through an independent ZIP decoder", () => {
    const result = createZip([file("\u6771\u4eac.txt", "Hello \u{1f30d}"), { name: "pixels.bin", bytes: new Uint8Array([0, 255, 42]) }]);
    const decoded = unzipSync(result.bytes);
    expect(new TextDecoder().decode(decoded["\u6771\u4eac.txt"])).toBe("Hello \u{1f30d}");
    expect([...decoded["pixels.bin"]!]).toEqual([0, 255, 42]);
    expect(listZip(result.bytes)).toMatchObject({ files: 2, folders: 0, totalBytes: strToU8("Hello \u{1f30d}").length + 3 });
    expect([...extractEntry(result.bytes, "\u6771\u4eac.txt")]).toEqual([...strToU8("Hello \u{1f30d}")]);
  });
  it("safely renames prototype-shaped filenames before the ZIP library sees them", () => {
    const result = createZip([file("__proto__"), file("constructor"), file("toString")]);
    expect(listZip(result.bytes).entries.map((entry) => entry.name)).toEqual(["___proto__", "_constructor", "_toString"]);
    expect([...extractEntry(result.bytes, "___proto__")]).toEqual([...strToU8("hello")]);
  });
  it("cleans names and resolves case-insensitive collisions before writing", () => {
    const result = createZip([file("../report.txt"), file("REPORT.txt")]);
    expect(result.names).toEqual(["report.txt", "REPORT (2).txt"]);
    expect(result.renamed).toBe(2);
    expect(uniquePaths(["x.txt", "X.txt", "x (2).txt"])).toEqual(["x.txt", "X (2).txt", "x (2) (2).txt"]);
  });
  it("rejects empty input, too many files, and input that exceeds the byte budget", () => {
    expect(() => createZip([])).toThrow(/at least one/);
    expect(() => createZip(Array.from({ length: 201 }, () => file("a")))).toThrow(/200/);
    expect(() => createZip([{ name: "large", bytes: new Uint8Array(ARCHIVE_LIMITS.maxInputBytes + 1) }])).toThrow(/limit/);
    expect(() => listZip(new Uint8Array())).toThrow(/empty/);
    expect(() => listZip(strToU8("not an archive"))).toThrow(/not a ZIP/);
  });
  it("recognises a valid empty ZIP without claiming it is an invalid format", () => {
    expect(listZip(zipSync({}))).toEqual({ entries: [], files: 0, folders: 0, totalBytes: 0 });
  });
  it("rejects traversal paths and invalid archive headers", () => {
    expect(() => listZip(zipSync({ "../evil.txt": strToU8("bad") }))).toThrow(/path|unsafe/i);
    const bytes = createZip([file("a.txt")]).bytes;
    expect(() => listZip(bytes.slice(0, -20))).toThrow(/damaged|missing|corrupt/i);
    expect(() => extractEntry(bytes, "missing.txt")).toThrow(/not in the archive/);
  });
  it("rejects encrypted entries before extraction", () => {
    const bytes = createZip([file("a.txt")]).bytes;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i <= bytes.length - 10; i++) {
      if (view.getUint32(i, true) === 0x02014b50) view.setUint16(i + 8, 1, true);
    }
    expect(() => listZip(bytes)).toThrow(/encrypted|password/i);
  });
});
