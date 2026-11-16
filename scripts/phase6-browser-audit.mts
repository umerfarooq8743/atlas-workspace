import { chromium } from "@playwright/test";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
const require = createRequire(import.meta.url);
const mode = process.argv.includes("--responsive") ? "responsive" : process.argv.includes("--mobile") ? "mobile" : process.argv.includes("--a11y") ? "accessibility" : "routes";
const baseURL = process.env.AUDIT_URL ?? "http://localhost:4180";
const reportDir = "reports/phase6";
await mkdir(reportDir, { recursive: true });
const axe = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
async function routesAt(dir: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const routes: string[] = [];
  for (const entry of entries) {
    if (entry.isDirectory() && !entry.name.startsWith("_")) routes.push(...await routesAt(resolve(dir, entry.name), `${prefix}/${entry.name}`));
    if (entry.name === "index.html") routes.push(`${prefix}/`);
  }
  return routes;
}
const routes = (await routesAt("out")).sort();
const samples = ["/", "/dashboard/", "/documents/", "/resume/", "/resume/templates/", "/banners/", "/writer/", "/sheets/", "/data-import/", "/notes/", "/settings/", "/tools/", "/tools/json/json-formatter/", "/tools/pdf/pdf-merge/", "/tools/developer/regex-tester/", "/tools/web/html-preview/"];
// Only use routes that actually exist; record absent sample paths separately.
const selected = samples.filter((route) => routes.includes(route));
const jobs = mode === "routes" || mode === "accessibility"
  ? routes.map((route) => ({ route, width: 1440, theme: "dark" }))
  : mode === "mobile" ? routes.map((route) => ({ route, width: 320, theme: "dark" }))
    : [320, 390, 768, 1440, 1920].flatMap((width) => ["dark", "light"].flatMap((theme) => selected.map((route) => ({ route, width, theme }))));
const server = process.env.AUDIT_URL ? null : spawn(process.execPath, ["scripts/serve-static.mjs", "out", "4180"], { stdio: ["ignore", "pipe", "inherit"], windowsHide: true });
if (server) await new Promise<void>((accept, reject) => { server.stdout!.once("data", () => accept()); server.once("error", reject); server.once("exit", (code) => reject(new Error(`Audit server exited ${code}`))); });
const browser = await chromium.launch({ headless: true });
const results: unknown[] = [];
const report = () => writeFile(`${reportDir}/browser-${mode}.json`, JSON.stringify({ date: new Date().toISOString(), baseURL, mode, axeVersion: require("axe-core/package.json").version, routes, absentSamples: samples.filter((s) => !routes.includes(s)), results }, null, 2));
try {
  for (const job of jobs) {
    const context = await browser.newContext({ viewport: { width: job.width, height: 900 }, reducedMotion: "reduce" });
    // tsx preserves function names with this helper inside serialized callbacks.
    await context.addInitScript("window.__name = (fn) => fn;");
    await context.addInitScript((theme) => {
      if (window !== window.top) return;
      localStorage.setItem("atlas:preferences:v1", JSON.stringify({ theme }));
    }, job.theme);
    const page = await context.newPage();
    const errors: string[] = [];
    const failedAssets: string[] = [];
    const remoteOrigins = new Set<string>();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("404.html")) failedAssets.push(`${r.status()} ${new URL(r.url()).pathname}`); });
    page.on("request", (r) => { const url = new URL(r.url()); if (/^https?:$/.test(url.protocol) && url.origin !== baseURL) remoteOrigins.add(url.origin); });
    const began = Date.now();
    let result: Record<string, unknown> = { ...job };
    try {
      const response = await page.goto(`${baseURL}${job.route}`, { waitUntil: "networkidle", timeout: 45000 });
      if (["/resume/edit/", "/banners/edit/", "/print/resume/"].includes(job.route)) await page.getByText(/No (resume|design) selected/).waitFor();
      else await page.locator("h1").first().waitFor({ state: "visible", timeout: 15000 });
      await page.locator('[aria-label="Loading tool"][aria-busy="true"]').waitFor({ state: "hidden", timeout: 20000 });
      const dom = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const visible = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        return {
          title: document.title,
          h1: Array.from(document.querySelectorAll("h1")).filter(visible).map((e) => e.textContent?.trim()),
          theme: document.documentElement.dataset.theme,
          scrollWidth: document.documentElement.scrollWidth, width,
          overflowing: Array.from(document.querySelectorAll("main *")).filter((e) => visible(e) && (e.getBoundingClientRect().right > width + 2 || e.getBoundingClientRect().left < -2)).slice(0, 12).map((e) => ({ tag: e.tagName, role: e.getAttribute("role"), class: e.className?.toString().slice(0, 120), text: e.textContent?.trim().slice(0, 70) })),
          controls: document.querySelectorAll("button,input,select,textarea,[contenteditable='true']").length,
          internalLinks: Array.from(new Set(Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).map((a) => a.href).filter((href) => href.startsWith(location.origin)).map((href) => new URL(href).pathname))),
          navigation: performance.getEntriesByType("navigation").map((n) => { const t = n as PerformanceNavigationTiming; return { domContentLoaded: t.domContentLoadedEventEnd, load: t.loadEventEnd, transferSize: t.transferSize }; }),
          assets: performance.getEntriesByType("resource").map((r) => { const t = r as PerformanceResourceTiming; return { path: new URL(t.name).pathname, type: t.initiatorType, bytes: t.transferSize, duration: t.duration }; }),
        };
      });
      result = { ...result, status: response?.status(), elapsedMs: Date.now() - began, ...dom };
      if (mode === "accessibility" || (selected.includes(job.route) && (mode === "routes" || job.width === 1440))) {
        await page.addScriptTag({ content: axe });
        result.accessibility = await page.evaluate(async () => {
          const a = (window as unknown as { axe: { run: (o: object) => Promise<{ violations: unknown[]; passes: unknown[]; incomplete: unknown[] }> } }).axe;
          const report = await a.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
          return { violations: report.violations, passes: report.passes.length, incomplete: report.incomplete };
        });
      }
      if (mode === "responsive" && [320, 1440].includes(job.width) && ["/", "/dashboard/"].includes(job.route)) await page.screenshot({ path: `${reportDir}/${job.route === "/" ? "home" : "dashboard"}-${job.width}-${job.theme}.png`, fullPage: true });
    } catch (error) { result.error = error instanceof Error ? error.message : String(error); }
    results.push({ ...result, errors, failedAssets, remoteOrigins: [...remoteOrigins] });
    await report();
    console.log(`${results.length}/${jobs.length} ${job.width} ${job.theme} ${job.route} ${result.error ? "ERROR" : "checked"}`);
    await context.close();
  }
} finally { await report(); await browser.close(); server?.kill(); }
