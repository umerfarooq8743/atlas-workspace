import { Worker } from "node:worker_threads";
import { writeFile } from "node:fs/promises";
const jobs = {
  jsonpath: "new RegExp('(a+)+$').test('a'.repeat(40)+'!')",
  schema: "new (require('ajv'))().compile({type:'string',pattern:'(a+)+$'})('a'.repeat(40)+'!')",
};
const results = [];
for (const [name, code] of Object.entries(jobs)) {
  const start = Date.now();
  results.push(await new Promise((resolve) => {
    const worker = new Worker(`${code};require('node:worker_threads').parentPort.postMessage('done')`, { eval: true });
    const timer = setTimeout(async () => { await worker.terminate(); resolve({ name, exceededMs: 2000, elapsedMs: Date.now() - start }); }, 2000);
    worker.on("message", () => { clearTimeout(timer); worker.terminate(); resolve({ name, elapsedMs: Date.now() - start }); });
    worker.on("error", (error) => { clearTimeout(timer); resolve({ name, error: error.message }); });
  }));
}
await writeFile("reports/phase6/regex-baseline.json", JSON.stringify(results, null, 2));
console.log(results);
