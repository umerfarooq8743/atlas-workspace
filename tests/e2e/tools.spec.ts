import { expect, test } from "@playwright/test";

test.describe("discovery and tools", () => {
  test("1. discover a tool from the home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("One workspace for everything you make");
    await page.getByRole("link", { name: "Explore all tools" }).first().click();
    await expect(page).toHaveURL(/\/tools\/$/);
    await page.getByLabel("Search tools").fill("camel");
    await page.getByRole("link", { name: /Case Converter/ }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Case Converter" })).toBeVisible();
  });

  test("command palette opens with Ctrl+K and navigates", async ({ page }) => {
    await page.goto("/tools/");
    await page.keyboard.press("Control+k");
    await page.getByPlaceholder(/Search tools, pages/).fill("regex");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/tools\/developer\/regex-tester\/$/);
  });

  test("2. convert text and copy the result", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/tools/text/case-converter/");
    const input = page.getByRole("textbox", { name: "Original text" });
    await input.fill("hello wonderful world");
    await page.getByRole("radio", { name: "snake_case" }).click();
    await expect(page.getByRole("textbox", { name: "Converted text" })).toHaveValue("hello_wonderful_world");
    await page.getByRole("region", { name: "Converted text" }).getByRole("button", { name: "Copy converted text" }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("hello_wonderful_world");
  });

  test("3. format valid JSON and report invalid JSON with a location", async ({ page }) => {
    await page.goto("/tools/json/json-formatter/");
    const editor = page.locator("#json-formatter-input");
    await editor.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText('{"b":1,"a":[1,2]}');
    await expect(page.locator('section[aria-labelledby="json-formatter-output-label"] .cm-content')).toContainText('"a": [');
    await expect(page.getByText("Valid JSON")).toBeVisible();

    await editor.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText('{\n  "a": 1,\n  "b": }');
    const alert = page.getByRole("alert").filter({ hasText: /Line 3/ });
    await expect(alert).toBeVisible();
  });

  test("regex tester stops catastrophic patterns without freezing", async ({ page }) => {
    await page.goto("/tools/developer/regex-tester/");
    await expect(page.locator("mark").first()).toBeVisible();
    await page.locator("#rx-pattern").fill("(a+)+$");
    await page.getByRole("textbox", { name: "Test string" }).fill(`${"a".repeat(40)}b`);
    await expect(page.getByText(/took longer than/)).toBeVisible();
    expect(await page.evaluate(() => 21 * 2)).toBe(42);
  });

  test("HTML preview never executes scripts", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    await page.goto("/tools/web/html-preview/");
    const frame = page.frameLocator('iframe[title="HTML preview"]');
    await expect(frame.getByRole("heading", { name: "Sandboxed preview" })).toBeVisible();
    await frame.getByRole("button", { name: "Try me" }).click();
    expect(dialogs).toEqual([]);
    await expect(frame.getByText("scripts are disabled")).toHaveCount(0);
  });
});
