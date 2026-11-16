import { expect, test, type Page } from "@playwright/test";

async function editCode(page: Page, id: string, text: string) {
  const content = page.locator(`#${id}`);
  await content.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText(text);
}

test("exported segment prefetches exist and client navigation works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const failed: string[] = [];
  page.on("response", (r) => { if (r.url().includes("__next.") && r.status() >= 400) failed.push(r.url()); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Explore all tools" }).first().click();
  await expect(page).toHaveURL(/\/tools\/$/);
  await page.waitForLoadState("networkidle");
  expect(failed).toEqual([]);
});

test("JSONPath stops expensive filters, keeps the page responsive and recovers", async ({ page }) => {
  await page.goto("/tools/json/json-path/");
  await expect(page.locator("#jp-status")).toContainText("3 matches");
  await editCode(page, "jp-input", JSON.stringify([{ name: `${"a".repeat(40)}!` }]));
  await page.getByLabel("JSONPath expression").fill("$[?(@.name =~ /(a+)+$/)]");
  expect(await page.evaluate(() => 6 * 7)).toBe(42);
  await expect(page.locator("#jp-status")).toContainText("took too long");
  await page.getByLabel("JSONPath expression").fill("$[*].name");
  await expect(page.locator("#jp-status")).toContainText("1 match");
  await expect(page.getByRole("region", { name: "Matches", exact: true })).toContainText("a".repeat(40));
});

test("schema regexes run in a bounded worker and validation recovers", async ({ page }) => {
  await page.goto("/tools/json/json-schema-validator/");
  await expect(page.getByText(/validation errors/)).toBeVisible();
  await editCode(page, "js-data", JSON.stringify(`${"a".repeat(40)}!`));
  await editCode(page, "js-schema", '{"type":"string","pattern":"(a+)+$"}');
  expect(await page.evaluate(() => 6 * 7)).toBe(42);
  await expect(page.getByText(/Processing took too long/)).toBeVisible();
  await editCode(page, "js-schema", '{"type":"string","pattern":"^a"}');
  await expect(page.getByText("The data is valid against the schema.")).toBeVisible();
  await editCode(page, "js-data", '"bbb"');
  await expect(page.getByText("1 validation error", { exact: true })).toBeVisible();
});

test("Markdown previews block remote image and CSS requests", async ({ page }) => {
  const remoteRequests: string[] = [];
  await page.route("https://example.invalid/**", (route) => { remoteRequests.push(route.request().url()); return route.fulfill({ status: 200, body: "" }); });
  await page.goto("/tools/developer/markdown-preview/");
  await editCode(page, "md-input", 'phase6 privacy marker\n\n![remote](https://example.invalid/image.png)\n\n<span style="background-image:url(https://example.invalid/style.png)">styled text</span><video src="https://example.invalid/video.mp4"></video>');
  await expect(page.locator(".prose-atlas")).toContainText("phase6 privacy marker");
  await page.waitForLoadState("networkidle");
  expect(remoteRequests).toEqual([]);
});

test("image preview URLs are released when leaving tools", async ({ page }) => {
  await page.addInitScript(() => {
    const active = new Set<string>();
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { const url = create(blob); active.add(url); return url; };
    URL.revokeObjectURL = (url) => { active.delete(url); revoke(url); };
    Object.assign(window, { phase6BlobUrls: active });
  });
  const count = () => page.evaluate(() => (window as unknown as { phase6BlobUrls: Set<string> }).phase6BlobUrls.size);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAVBQEDHGxMBwAAAABJRU5ErkJggg==", "base64");
  await page.goto("/tools/image/image-converter/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /Drop an image or click to choose/ }).click();
  await (await chooser).setFiles({ name: "local.png", mimeType: "image/png", buffer: png });
  await expect(page.locator('img[src^="blob:"]').first()).toBeVisible();
  await expect.poll(count).toBeGreaterThan(0);
  await page.getByRole("link", { name: "Dashboard", exact: true }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/$/);
  await expect.poll(count).toBe(0);
});
