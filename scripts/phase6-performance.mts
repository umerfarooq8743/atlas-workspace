import { writeFile, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { performance } from "node:perf_hooks";
import os from "node:os";
import * as XLSX from "xlsx";
import { parseCsvText, parseWorkbook } from "../src/features/data/domain/parse";
import { createZip, listZip } from "../src/features/files/domain/archive";
import { createWorkbook } from "../src/features/sheets/domain/model";
import { Engine } from "../src/features/sheets/domain/formula/evaluate";

const measurements: unknown[] = [];
async function measure(label: string, action: () => unknown | Promise<unknown>) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const heapBefore = process.memoryUsage().heapUsed;
    const started = performance.now();
    const result = await action();
    runs.push({ ms: performance.now() - started, heapDeltaBytes: process.memoryUsage().heapUsed - heapBefore, result });
  }
  measurements.push({ label, runs });
}
const rows = Array.from({ length: 10001 }, (_, row) => Array.from({ length: 10 }, (_, col) => row === 0 ? `Column ${col}` : `${row * (col + 1)}`));
const csv = rows.map((r) => r.join(",")).join("\n");
await measure("CSV parse: 10,000 data rows x 10 columns", () => { const r = parseCsvText(csv, ","); if (!r.ok) throw new Error(r.error); return { rows: r.rows.length, inputBytes: Buffer.byteLength(csv) }; });
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Data");
const xlsx = new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
await measure("XLSX parse: 10,000 data rows x 10 columns", async () => { const r = await parseWorkbook(xlsx); if (!r.ok) throw new Error(r.error); return { sheets: r.sheets.length, inputBytes: xlsx.length }; });
const bytes = new TextEncoder().encode(csv.repeat(5));
await measure("ZIP create + validated list: repeated CSV", () => { const zip = createZip([{ name: "data.csv", bytes }]); const listing = listZip(zip.bytes); return { inputBytes: bytes.length, archiveBytes: zip.bytes.length, entries: listing.entries.length }; });
await measure("Spreadsheet: 10,000 independent formulas", () => {
  const book = createWorkbook(); const sheet = book.sheets[0]!;
  sheet.rowCount = 10000;
  for (let row = 0; row < 10000; row++) sheet.cells[row] = { 0: { v: row }, 1: { f: `A${row + 1}*2` } };
  const engine = new Engine(book); let total = 0;
  for (let row = 0; row < 10000; row++) total += Number(engine.value(0, row, 1));
  if (total !== 99990000) throw new Error("Incorrect formula benchmark result");
  return { total };
});
const assets: { path: string; rawBytes: number; gzipBytes: number }[] = [];
async function walk(dir: string) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (/\.(js|css|mjs)$/.test(entry.name)) { const data = await readFile(file); assets.push({ path: file.replaceAll("\\", "/"), rawBytes: data.length, gzipBytes: gzipSync(data).length }); }
  }
}
await walk("out/_next/static");
assets.sort((a, b) => b.rawBytes - a.rawBytes);
await writeFile("reports/phase6/performance.json", JSON.stringify({ date: new Date().toISOString(), environment: { node: process.version, platform: process.platform, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, note: "Synthetic Node measurements under concurrent QA load. Heap deltas are snapshots, not peaks; these are not browser/Web Vitals measurements." }, measurements, assets }, null, 2));
console.log(JSON.stringify(measurements, null, 2));
