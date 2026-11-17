import { performance } from "node:perf_hooks";
import { createDataset } from "../src/features/data/schemas/dataset";
import { reviewDocument } from "../src/features/intelligence/domain/reviewer";

// Node domain benchmark, not a claim about every browser/device.
const columns = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, name: `Measure ${i}`, originalHeader: `Measure ${i}`, type: "decimal" as const, role: "amount", required: false, analyze: true }));
const rows = Array.from({ length: 10000 }, (_, r) => columns.map((_, c) => r % 97 === 0 && c === 0 ? null : (r % 700) * (c + 1)));
const doc = createDataset({ title: "10k performance fixture", source: { fileName: "generated.csv", format: "csv", sheet: "", fileSize: 1000000, sourceRows: rows.length, sourceColumns: columns.length }, columns, rows, summary: { steps: [], issues: 0, quality: 0, excludedColumns: [] } });
const started = performance.now();
const result = reviewDocument(doc, "dataset", Date.now());
process.stdout.write(JSON.stringify({ fixture: "10,000 rows × 12 numeric columns", environment: "Node domain analysis; browser UI runs this in a worker", durationMs: Math.round(performance.now() - started), findings: result.findings.length, inspectedRows: result.metrics["Rows inspected"], notChecked: result.notChecked }, null, 2) + "\n");
