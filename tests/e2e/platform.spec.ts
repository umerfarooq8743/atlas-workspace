import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

/* Journeys added with the multi-tool platform release (2026.10). */

test.describe("multi-tool platform", () => {
  test("homepage links to every product category", async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto("/");
    const categories = [
      ["Text & Writing", /\/tools\/text\/$/],
      ["JSON & Data", /\/tools\/json\/$/],
      ["Developer Tools", /\/tools\/developer\/$/],
      ["PDF & Files", /\/tools\/pdf\/$/],
      ["Image & Design", /\/tools\/image\/$/],
      ["Everyday Calculators", /\/tools\/productivity\/$/],
    ] as const;
    for (const [name, url] of categories) {
      await page.goto("/");
      await page.getByRole("region", { name: "Find a tool" }).getByRole("link", { name: new RegExp(name) }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });

  test("homepage search finds a tool that then works", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("combobox", { name: "Search all tools" });
    await search.fill("percentage");
    await expect(page.getByRole("listbox", { name: "Matching tools" })).toBeVisible();
    await search.press("Enter");
    await expect(page).toHaveURL(/\/tools\/productivity\/percentage-calculator\/$/);
    const panel = page.getByRole("region", { name: "X% of Y" });
    await panel.getByLabel("Percent").fill("20");
    await panel.getByLabel("Of value").fill("150");
    await expect(panel.getByText("30", { exact: true })).toBeVisible();
  });

  test("tool categories show new tools with related suggestions", async ({ page }) => {
    await page.goto("/tools/pdf/");
    await expect(page.getByRole("link", { name: /Merge PDFs/ })).toBeVisible();
    await page.getByRole("link", { name: /Merge PDFs/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Merge PDFs");
    await expect(page.getByRole("complementary", { name: "Related tools" }).getByRole("link")).toHaveCount(4);
  });

  test("merges two PDFs in the browser", async ({ page }, testInfo) => {
    const files = await Promise.all(
      [2, 3].map(async (pages, i) => {
        const doc = await PDFDocument.create();
        for (let p = 0; p < pages; p++) doc.addPage([300, 400]);
        const path = testInfo.outputPath(`in-${i}.pdf`);
        fs.writeFileSync(path, await doc.save());
        return path;
      }),
    );
    await page.goto("/tools/pdf/pdf-merge/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: /Drop PDFs or click to add/ }).click();
    await (await chooser).setFiles(files);
    await expect(page.getByText("2 files · 5 pages")).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Merge & download" }).click()]);
    const merged = await PDFDocument.load(fs.readFileSync((await download.path())!));
    expect(merged.getPageCount()).toBe(5);
  });

  test("generates a strong password and converts units", async ({ page }) => {
    await page.goto("/tools/developer/password-generator/");
    const output = page.locator("#pw-output");
    await expect(output).toBeVisible();
    await expect(page.getByText(/bits of entropy/)).toBeVisible();
    await page.goto("/tools/productivity/unit-converter/");
    await page.getByRole("tab", { name: "Temperature" }).click();
    await page.getByLabel("Value").fill("100");
    await page.getByLabel("From").selectOption("c");
    await expect(page.getByText("212", { exact: true })).toBeVisible();
  });

  test("template gallery filters, favourites and opens a template", async ({ page }) => {
    await page.goto("/resume/templates/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("resume templates");
    await page.getByRole("button", { name: /Academic & research/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Ivy" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Terminal" })).toHaveCount(0);
    await page.getByLabel("Search templates").fill("zzz-nothing");
    await expect(page.getByText("No templates match")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByRole("button", { name: "Add Ivy to favourites" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Remove Ivy from favourites" })).toBeVisible();
    await page.getByRole("link", { name: "Use the Ivy template" }).click({ force: true });
    await expect(page).toHaveURL(/template=ivy/);
    await page.getByRole("button", { name: "Create resume" }).click();
    await page.waitForURL(/\/resume\/edit\/\?id=/);
    await expect(page.locator('.rt-page[data-template="ivy"]').first()).toBeVisible();
  });

  test("switching between new templates keeps content and paginates", async ({ page }) => {
    await page.goto("/resume/?new=1");
    await page.getByRole("button", { name: "Create resume" }).click();
    await page.waitForURL(/\/resume\/edit\/\?id=/);
    await page.getByLabel("Full name").fill("Lina Haddad");
    await page.getByRole("button", { name: "Design & template" }).click();
    for (const name of ["Aurora", "Terminal", "Continental", "Summit"]) {
      await page.getByLabel("Search templates").fill(name);
      await page.getByRole("radio", { name: new RegExp(`^${name}`) }).click();
      const preview = page.getByRole("region", { name: "Resume preview" });
      await expect(preview.locator(`.rt-page[data-template="${name.toLowerCase()}"]`).first()).toBeVisible();
      await expect(preview.getByText("Lina Haddad")).toBeVisible();
    }
  });

  test("creates a banner from a catalog template and exports it", async ({ page }) => {
    await page.goto("/banners/?new=1");
    await page.getByRole("button", { name: "Events", exact: true }).click();
    await page.getByRole("radio", { name: /Webinar/ }).click();
    await expect(page.getByLabel("Size", { exact: true })).toHaveValue("og-image");
    await page.getByRole("button", { name: "Create design" }).click();
    await page.waitForURL(/\/banners\/edit\/\?id=/);
    await expect(page.getByRole("list", { name: "Layers, top first" }).getByText("Register button")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Layers, top first" }).getByText("Date block")).toBeVisible();
    await page.getByRole("button", { name: /^Export/ }).click();
    await page.getByRole("menuitem", { name: /PNG, JPEG or WebP/ }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
    const png = fs.readFileSync((await download.path())!);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  test("social size guide opens Banner Studio at the right size", async ({ page }) => {
    await page.goto("/tools/image/social-image-sizes/");
    await page.getByRole("link", { name: "Design a Instagram Story / Reel in Banner Studio" }).click();
    await expect(page.getByLabel("Size", { exact: true })).toHaveValue("instagram-story");
  });

  test("theme choice applies and persists", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Switch to light theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).not.toBe("rgb(255, 255, 255)");
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 375, height: 760 } });

  test("homepage menu, search and tool pages fit a phone screen", async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "PDF" }).click();
    await expect(page).toHaveURL(/\/tools\/pdf\/$/);
    for (const url of ["/tools/productivity/loan-calculator/", "/tools/image/image-cropper/", "/resume/templates/", "/tools/pdf/csv-viewer/"]) {
      await page.goto(url);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), url).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("notepad code mode", () => {
  test("Notepad++-style editing: line numbers, line operations, find, tabs and status bar", async ({ page }) => {
    await page.goto("/notes/");
    await page.getByRole("button", { name: "New code file" }).first().click();
    await page.getByRole("combobox", { name: "Language" }).selectOption("javascript");
    const editor = page.locator(".cm-content");
    await editor.click();
    await page.keyboard.insertText("pear\napple\nfig\napple");
    await expect(page.locator(".cm-lineNumbers .cm-gutterElement").filter({ hasText: /^4$/ })).toBeVisible();
    await expect(page.getByText("Ln 4, Col 6")).toBeVisible();

    await page.getByRole("button", { name: "Line operations" }).click();
    await page.getByRole("menuitem", { name: "Remove duplicate lines" }).click();
    await page.getByRole("button", { name: "Line operations" }).click();
    await page.getByRole("menuitem", { name: "Sort lines A → Z" }).click();
    await expect(editor).toHaveText("applefigpear");

    await page.getByRole("button", { name: "Find and replace" }).click();
    await expect(page.locator(".cm-search input[name=search]")).toBeVisible();

    await page.getByRole("button", { name: "Word wrap" }).click();
    await expect(page.getByRole("button", { name: "Word wrap" })).toHaveAttribute("aria-pressed", "true");

    // The note survives a reload with its mode, language and tab.
    await expect(page.getByRole("status").filter({ hasText: /Saved/ }).first()).toBeVisible({ timeout: 8000 });
    await page.reload();
    await expect(page.getByRole("tab", { name: /untitled\.txt/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("combobox", { name: "Language" })).toHaveValue("javascript");
    await expect(page.locator(".cm-content")).toHaveText("applefigpear");

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Save as/ }).click()]);
    expect(download.suggestedFilename()).toBe("untitled.txt");
  });
});
