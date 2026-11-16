import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { resolve } from "node:path";

const root = resolve("reports/phase6/serve-root");
await mkdir(root, { recursive: true });
await mkdir(`${root}-sibling`, { recursive: true });
await writeFile(`${root}/index.html`, "public fixture");
await writeFile(`${root}/404.html`, "not found");
await writeFile(`${root}-sibling/marker.txt`, "SYNTHETIC-OUTSIDE-ROOT");
const port = 4187;
const server = spawn(process.execPath, ["scripts/serve-static.mjs", root, String(port)], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
let stderr = "";
server.stderr.on("data", (chunk) => { stderr += chunk; });
await new Promise((accept, reject) => {
  server.stdout.once("data", accept);
  server.once("error", reject);
  server.once("exit", (code) => reject(new Error(`Server exited: ${code} ${stderr}`)));
});
async function get(path) {
  return new Promise((accept) => {
    const req = request({ host: "127.0.0.1", port, path }, (res) => {
      let body = "";
      res.on("data", (c) => { body += c; });
      res.on("end", () => accept({ status: res.statusCode, body }));
    });
    req.on("error", (e) => accept({ error: e.code }));
    req.end();
  });
}
try {
  const ordinary = await get("/");
  const traversal = await get("/%2e%2e%2fserve-root-sibling/marker.txt");
  const malformed = await get("/%E0%A4%A");
  const alive = await get("/");
  const result = { ordinary, traversal, malformed, alive, stderr };
  await writeFile(`reports/phase6/server-${process.env.EXPECT_FIXED ? "fixed" : "baseline"}.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  if (process.env.EXPECT_FIXED && (ordinary.status !== 200 || ![403, 404].includes(traversal.status) || malformed.status !== 400 || alive.status !== 200)) process.exitCode = 1;
} finally {
  server.kill();
}
