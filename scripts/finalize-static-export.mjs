// Next 16.4's exporter receives Windows-separated segment paths but flattens
// only forward slashes. Emit the flat aliases the browser router requests.
// Keep the original files, and reject collisions instead of overwriting data.
import { readdir, readFile, copyFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve("out");
let copied = 0;
async function walk(dir, aliasParts = null, aliasRoot = dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    const parts = aliasParts ? [...aliasParts, entry.name] : [entry.name];
    if (entry.isDirectory()) {
      const inSegments = aliasParts !== null || entry.name.startsWith("__next.");
      await walk(file, inSegments ? parts : null, aliasParts ? aliasRoot : dir);
    } else if (aliasParts && entry.name.endsWith(".txt")) {
      const target = join(aliasRoot, parts.join("."));
      let previous;
      try { previous = await readFile(target); } catch (error) { if (error.code !== "ENOENT") throw error; }
      if (previous) {
        if (!previous.equals(await readFile(file))) throw new Error(`Static segment collision: ${target}`);
      } else { await copyFile(file, target); copied++; }
    }
  }
}
await walk(root);
console.log(`Static export ready (${copied} Windows segment aliases emitted).`);
