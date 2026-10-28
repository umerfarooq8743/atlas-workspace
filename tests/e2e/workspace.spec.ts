import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { longResume } from "./fixtures";

test.describe("notes, banners and documents", () => {
  test("8. create a note, search it and export Markdown", async ({ page }) => {
    await page.goto("/notes/?new=1");
    await page.waitForURL(/id=/);
    await page.getByLabel("Title", { exact: true }).fill("Interview prep");
    await page.getByLabel("Note content (Markdown)").fill("## Questions\n- Why this team?\n- Biggest *impact*");
    await expect(page.getByRole("status").filter({ hasText: /Saved (just now|.*ago)/ }).first()).toBeVisible({ timeout: 8000 });
    await page.getByLabel("Search notes").fill("impact");
    await expect(page.getByRole("region", { name: "Notes" }).getByText("Interview prep")).toBeVisible();
    await page.getByRole("button", { name: "More note actions" }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "Download Markdown" }).click()]);
    expect(download.suggestedFilename()).toBe("Interview_prep.md");
    expect(fs.readFileSync((await download.path())!, "utf8")).toContain("# Interview prep");
  });

  test("9. create a banner, reopen it and export a PNG at the preset size", async ({ page }) => {
    await page.goto("/banners/?new=1");
    await page.getByLabel("Size", { exact: true }).selectOption("youtube-thumbnail");
    await page.getByRole("radio", { name: /Bold Gradient/ }).click();
    await page.getByRole("button", { name: "Create design" }).click();
    await page.waitForURL(/\/banners\/edit\/\?id=/);
    await page.getByRole("button", { name: "Heading", exact: true }).click();
    await page.getByLabel("Text content").fill("Episode 12");
    await expect(page.getByRole("status").filter({ hasText: /Saved (just now|.*ago)/ }).first()).toBeVisible({ timeout: 8000 });

    await page.reload();
    await expect(page.getByRole("list", { name: "Layers, top first" }).getByText("Episode 12")).toBeVisible();

    await page.getByRole("button", { name: /^Export/ }).click();
    await page.getByRole("menuitem", { name: /PNG, JPEG or WebP/ }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
    const png = fs.readFileSync((await download.path())!);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1280, 720]);

    await page.goto("/banners/");
    await expect(page.locator('img[src^="data:image/jpeg"]').first()).toBeVisible();
  });

  test("10. import a workspace backup and see its contents", async ({ page }, testInfo) => {
    const backup = {
      format: "atlas-workspace-backup",
      version: 1,
      app: "Atlas Workspace",
      exportedAt: new Date().toISOString(),
      documents: {
        resumes: [longResume("imported-resume")],
        notes: [{ id: "imported-note", kind: "note", schemaVersion: 1, title: "Imported note", createdAt: 1, updatedAt: 2, content: "hello" }],
        banners: [],
        snippets: [{ id: "bad", kind: "snippet", schemaVersion: 1 }],
      },
      assets: [],
    };
    const file = testInfo.outputPath("backup.json");
    fs.writeFileSync(file, JSON.stringify(backup));
    await page.goto("/documents/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import" }).click()]);
    await chooser.setFiles(file);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("1 item will be skipped");
    await dialog.getByRole("button", { name: /^Import 2/ }).click();
    const list = page.getByRole("list", { name: "Documents" });
    await expect(list.getByText("E2E long resume")).toBeVisible();
    await expect(list.getByText("Imported note")).toBeVisible();
    await list.getByRole("link", { name: "E2E long resume" }).click();
    await expect(page.getByLabel("Full name")).toHaveValue("Zoë Łukasiewicz-Øster");
  });

  test("12a. invalid import files are rejected with an explanation", async ({ page }, testInfo) => {
    const file = testInfo.outputPath("broken.json");
    fs.writeFileSync(file, "{ this is not json");
    await page.goto("/documents/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import" }).click()]);
    await chooser.setFiles(file);
    await expect(page.getByRole("dialog")).toContainText("Not valid JSON");
    await expect(page.getByRole("dialog").getByRole("button", { name: /^Import/ })).toBeDisabled();
  });

  test("12b. keeps working in memory when IndexedDB is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "indexedDB", { value: { open: () => { throw new DOMException("blocked", "SecurityError"); } } });
    });
    await page.goto("/notes/?new=1");
    await expect(page.getByRole("alert").filter({ hasText: "Storage unavailable" })).toBeVisible();
    await page.getByLabel("Title", { exact: true }).fill("Temporary");
    await expect(page.getByText("Memory only: export to keep").first()).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("11. navigation and the resume editor work on a narrow screen", async ({ page }) => {
    await page.goto("/documents/");
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Resume Builder" }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
    await page.goto("/resume/?new=1");
    await page.getByRole("button", { name: "Create resume" }).click();
    await page.waitForURL(/edit/);
    await page.getByLabel("Full name").fill("Mobile User");
    await page.getByRole("radio", { name: "Preview" }).click();
    await expect(page.getByRole("region", { name: "Resume preview" }).getByText("Mobile User")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("landing page has no horizontal scroll", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
});
