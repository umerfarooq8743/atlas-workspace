import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { strToU8, unzipSync, zipSync } from "fflate";

const inputs = [{ name: "report.txt", mimeType: "text/plain", buffer: Buffer.from("Hello \u{1f30d}") }, { name: "REPORT.txt", mimeType: "text/plain", buffer: Buffer.from("Second report") }];
async function choose(page: Page, title: string, files: Parameters<import("@playwright/test").FileChooser["setFiles"]>[0]) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: new RegExp(title) }).click();
  await (await chooser).setFiles(files);
}

test("batch renamer previews names, copies, downloads real bytes and resets", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tools/pdf/batch-file-renamer/");
  await choose(page, "Drop files or click", inputs);
  await page.getByLabel("New base name (optional)").fill("Trip");
  await page.getByLabel("Add sequence numbers").check();
  const preview = page.getByRole("region", { name: "Filename preview" });
  await expect(preview).toContainText("Trip_001.txt");
  await expect(preview).toContainText("Trip_002.txt");
  await page.getByRole("button", { name: "Copy filenames" }).click();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe("Trip_001.txt\nTrip_002.txt");
  await page.getByRole("button", { name: "Prepare renamed ZIP" }).click();
  const result = page.getByRole("region", { name: "ZIP result" });
  await expect(result).toContainText("ZIP ready: 2 files");
  const pending = page.waitForEvent("download");
  await result.getByRole("button", { name: "Download ZIP" }).click();
  const download = await pending;
  const decoded = unzipSync(fs.readFileSync((await download.path())!));
  expect(Object.keys(decoded)).toEqual(["Trip_001.txt", "Trip_002.txt"]);
  expect(new TextDecoder().decode(decoded["Trip_001.txt"])).toBe(inputs[0]!.buffer.toString());
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByRole("button", { name: "Prepare renamed ZIP" })).toBeDisabled();
  await expect(result).toHaveCount(0);
});

test("ZIP tool creates a bundle, then extracts an individual file", async ({ page }) => {
  await page.goto("/tools/pdf/zip-archive/");
  await choose(page, "Drop files or click", inputs);
  await page.getByRole("button", { name: "Create ZIP", exact: true }).last().click();
  const ready = page.getByRole("region", { name: "ZIP result" });
  const pending = page.waitForEvent("download");
  await ready.getByRole("button", { name: "Download ZIP" }).click();
  const download = await pending;
  const bytes = fs.readFileSync((await download.path())!);
  expect(Object.keys(unzipSync(bytes))).toEqual(["report.txt", "REPORT (2).txt"]);
  await page.getByRole("button", { name: "Open & extract ZIP", exact: true }).click();
  await choose(page, "Drop a ZIP", { name: "bundle.zip", mimeType: "application/zip", buffer: bytes });
  const contents = page.getByRole("region", { name: "Archive contents" });
  await expect(contents).toContainText("2 files");
  await page.getByLabel("Filter archive files").fill("(2)");
  const extracted = page.waitForEvent("download");
  await contents.getByRole("button", { name: "Download REPORT (2).txt", exact: true }).click();
  expect(fs.readFileSync((await (await extracted).path())!, "utf8")).toBe("Second report");
});

test("ZIP inspection refuses unsafe and invalid archives", async ({ page }) => {
  await page.goto("/tools/pdf/zip-archive/");
  await page.getByRole("button", { name: "Open & extract ZIP", exact: true }).click();
  await choose(page, "Drop a ZIP", { name: "unsafe.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync({ "../bad.txt": strToU8("bad") })) });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("unsafe path");
  await expect(page.getByRole("region", { name: "Archive contents" })).toHaveCount(0);
  await choose(page, "Drop a ZIP", { name: "fake.zip", mimeType: "application/zip", buffer: Buffer.from("not ZIP") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("not a ZIP");
});

test("batch renamer works offline after its worker loads without uploading files", async ({ page, context }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const workerPromise = page.waitForEvent("worker");
  await page.goto("/tools/pdf/batch-file-renamer/");
  const worker = await workerPromise;
  await expect.poll(() => worker.evaluate(() => typeof self.onmessage)).toBe("function");
  await choose(page, "Drop files or click", inputs);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Prepare renamed ZIP" }).click();
  await expect(page.getByRole("region", { name: "ZIP result" })).toContainText("ZIP ready: 2 files");
  expect(requests.every((url) => url.startsWith("http://localhost:") || url.startsWith("blob:"))).toBe(true);
});

for (const width of [320, 768]) {
  test(`file tools fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of ["batch-file-renamer", "zip-archive"]) {
      await page.goto(`/tools/pdf/${slug}/`);
      await choose(page, "Drop files or click", [{ ...inputs[0]!, name: "a-very-long-file-name-".repeat(5) + ".txt" }]);
      await expect(page.getByRole("region", { name: "Filename preview" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
  });
}

test("expensive Find & Replace regex is stopped and the next pattern still works", async ({ page }) => {
  await page.goto("/tools/text/find-replace/");
  await page.getByLabel("Regular expression", { exact: true }).click();
  await page.getByLabel("Find", { exact: true }).fill("(a+)+$");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open a local file" }).click();
  await (await chooser).setFiles({ name: "regex.txt", mimeType: "text/plain", buffer: Buffer.from("a".repeat(100) + "!") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Pattern took too long");
  await page.getByLabel("Find", { exact: true }).fill("a+");
  await expect(page.getByText("1 match replaced", { exact: true })).toBeVisible();
});
