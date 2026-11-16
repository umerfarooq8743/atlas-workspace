import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const axe = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const browser = await chromium.launch();
const results = [];
try {
  for (const width of [320, 1440]) for (const theme of ["dark", "light"]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await context.addInitScript((theme) => { if (window === window.top) localStorage.setItem("atlas:preferences:v1", JSON.stringify({ theme })); }, theme);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://localhost:4180/data-import/");
    const csv = ["Region,Revenue,Order ID", ...Array.from({ length: 12 }, (_, i) => `${i < 6 ? "North" : "South"},${i === 11 ? 9999 : 10 + i},SO-${100 + i}`)].join("\n");
    await page.getByLabel("Choose a CSV or Excel file").setInputFiles({ name: "qa-data.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    for (let step = 1; step <= 4; step++) {
      await page.getByRole("button", { name: /^Next:/ }).click();
      if (![1, 4].includes(step)) continue;
      await page.addScriptTag({ content: axe });
      const scan = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
        return { violations: result.violations, incomplete: result.incomplete, passes: result.passes.length, width: innerWidth, scrollWidth: document.documentElement.scrollWidth };
      });
      results.push({ width, theme, step, ...scan, errors: [...errors] });
      await writeFile("reports/phase6/data-accessibility.json", JSON.stringify(results, null, 2));
      console.log(width, theme, step, scan.violations.map((v) => `${v.id}:${v.nodes.length}`).join(","));
    }
    await context.close();
  }
} finally { await browser.close(); }
