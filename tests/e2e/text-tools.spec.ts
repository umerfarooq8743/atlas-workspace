import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const setTheme = (page: Page, theme: "light" | "dark") =>
  page.addInitScript((t) => localStorage.setItem("atlas:preferences:v1", JSON.stringify({ theme: t, reduceMotion: true })), theme);

const noHorizontalOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("Case Converter workspace", () => {
  test("convert, edit the output by hand, keep the edits, regenerate, undo and copy", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/tools/text/case-converter/");
    const source = page.getByRole("textbox", { name: "Original text" });
    const output = page.getByRole("textbox", { name: "Converted text" });

    await source.fill("the lord of the rings\nreturn of the king");
    await page.getByRole("radio", { name: "Title Case" }).click();
    await expect(output).toHaveValue("The Lord of the Rings\nReturn of the King");
    await expect(page.getByText("Live", { exact: true })).toBeVisible();

    // Edit inside the output: cursor placement, typing, deleting, continuing.
    await output.click();
    await page.keyboard.press("Control+Home");
    await page.keyboard.press("End");
    await page.keyboard.type(" (Book)");
    await page.keyboard.press("Control+End");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("g: Part Three");
    await expect(output).toHaveValue("The Lord of the Rings (Book)\nReturn of the King: Part Three");
    await expect(page.getByText("Edited", { exact: true })).toBeVisible();

    // Changing the original no longer overwrites the edits.
    await source.fill("a completely different text");
    await expect(page.getByText("Not updated", { exact: true })).toBeVisible();
    await expect(output).toHaveValue("The Lord of the Rings (Book)\nReturn of the King: Part Three");

    // Regenerate on purpose (Ctrl+Enter), then undo inside the output.
    await page.keyboard.press("Control+Enter");
    await expect(output).toHaveValue("A Completely Different Text");
    await output.click();
    await page.keyboard.press("Control+z");
    await expect(output).toHaveValue("The Lord of the Rings (Book)\nReturn of the King: Part Three");

    await page.getByRole("region", { name: "Converted text" }).getByRole("button", { name: "Copy converted text" }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("The Lord of the Rings (Book)\nReturn of the King: Part Three");
  });

  test("keyboard users can pick a style and reach the editable output", async ({ page }) => {
    await page.goto("/tools/text/case-converter/");
    await page.getByRole("radio", { name: "Title Case" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "Sentence case" })).toBeFocused();
    await expect(page.getByRole("radio", { name: "Sentence case" })).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("End");
    await expect(page.getByRole("radio", { name: "tOGGLE cASE" })).toBeFocused();
    const output = page.getByRole("textbox", { name: "Converted text" });
    await output.focus();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("replaced by hand");
    await expect(output).toHaveValue("replaced by hand");
  });
});

test.describe("Text Compare & Diff workspace", () => {
  test("compare by lines, words and characters, swap, normalise and download the report", async ({ page }) => {
    await page.goto("/tools/text/text-diff/");
    const left = page.getByRole("textbox", { name: "Original text" });
    const right = page.getByRole("textbox", { name: "Modified text" });
    const results = page.getByRole("region", { name: /Differences/ });
    await left.fill("Hello World\nThe colour is blue\nGoodbye");
    await right.fill("hello world\nThe color is blue!\nGoodbye\nNew line");

    await expect(results.getByText("2 changes")).toBeVisible();
    await expect(results.getByText("Removed:")).toHaveCount(2);
    await expect(results.getByText("Added:")).toHaveCount(3);

    await page.getByRole("radio", { name: "Words" }).click();
    await expect(results.locator("ins").first()).toBeVisible();
    await page.getByRole("radio", { name: "Characters" }).click();
    await expect(results.locator("del", { hasText: /^u$/ })).toBeVisible();
    await expect(page.getByText(/Similarity \(characters\)/)).toBeVisible();
    await expect(left).toHaveValue("Hello World\nThe colour is blue\nGoodbye");

    await page.getByRole("button", { name: "Swap" }).click();
    await expect(left).toHaveValue("hello world\nThe color is blue!\nGoodbye\nNew line");
    await expect(right).toHaveValue("Hello World\nThe colour is blue\nGoodbye");

    await left.fill("Hello   World");
    await right.fill("hello world");
    await page.getByRole("switch", { name: "Match case" }).click();
    await page.getByRole("switch", { name: "Ignore all whitespace" }).click();
    await expect(results.getByText(/No differences with the current options/)).toBeVisible();
    await expect(left).toHaveValue("Hello   World");

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(results.getByText("1 change")).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download comparison report" }).click()]);
    expect(download.suggestedFilename()).toBe("text-comparison-report.txt");
    const report = await readFile((await download.path())!, "utf8");
    expect(report).toContain("--- Original");
    expect(report).toContain("-Hello   World");
    expect(report).toContain("+hello world");
  });

  test("F7 moves between changes and large texts are compared in a worker", async ({ page }) => {
    await page.goto("/tools/text/text-diff/");
    await expect(page.getByTestId("similarity")).toHaveText("25.0%");
    await page.keyboard.press("F7");
    await expect(page.getByText("Change 1 of 2")).toBeVisible();
    await expect(page.locator("#diff-change-0")).toBeFocused();
    await page.keyboard.press("F7");
    await expect(page.locator("#diff-change-1")).toBeFocused();

    const base = Array.from({ length: 4_000 }, (_, i) => `Line number ${i} of the large document`).join("\n");
    await page.getByRole("textbox", { name: "Original text" }).fill(base);
    await page.getByRole("textbox", { name: "Modified text" }).fill(base.replace("Line number 2000 ", "Line number 2000 (edited) "));
    await expect(page.getByRole("region", { name: /Differences/ }).getByText("1 change")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("similarity")).toHaveText("99.9%");
  });
});

for (const width of [375, 768, 1440]) {
  for (const theme of ["light", "dark"] as const) {
    test(`case converter and text compare fit ${width}px in ${theme}`, async ({ page }) => {
      await setTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/tools/text/case-converter/");
      await expect(page.getByRole("textbox", { name: "Converted text" })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(await noHorizontalOverflow(page)).toBe(0);

      await page.goto("/tools/text/text-diff/");
      await expect(page.getByTestId("similarity")).toBeVisible();
      await page.getByRole("radio", { name: "Characters" }).click();
      await expect(page.getByRole("region", { name: /Differences/ }).locator("ins").first()).toBeVisible();
      expect(await noHorizontalOverflow(page)).toBe(0);
    });
  }
}
