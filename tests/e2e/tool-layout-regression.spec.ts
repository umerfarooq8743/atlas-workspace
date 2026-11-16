import { expect, test } from "@playwright/test";

const paths = [
  "developer/datetime-converter",
  "developer/hash-generator",
  "developer/jwt-decoder",
  "developer/semver-compare",
  "developer/timestamp-converter",
  "developer/url-encoder",
  "developer/url-parser",
  "json/json-array-object",
  "productivity/pomodoro-timer",
  "productivity/stopwatch-timer",
  "text/normalize-line-endings",
  "text/reverse-text",
  "web/box-shadow-generator",
  "web/color-converter",
  "web/flex-grid-helper",
  "web/gradient-generator",
];
for (const width of [320, 1440])
  test(`previously overflowing tools fit ${width}px`, async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(`/tools/${path}/`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page
        .locator('[aria-label="Loading tool"]')
        .waitFor({ state: "hidden" });
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          { message: path },
        )
        .toBe(true);
    }
  });
