import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const csv = [
  "Region,Revenue,Order ID",
  ...Array.from(
    { length: 12 },
    (_, i) =>
      `${i < 6 ? "North" : "South"},${i === 11 ? 9999 : 10 + i},SO-${100 + i}`,
  ),
].join("\n");
async function analyse(page: Page) {
  await page.goto("/data-import/");
  await page.getByLabel("Choose a CSV or Excel file").setInputFiles({
    name: "sales-review.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await page.getByRole("button", { name: /^Next:/ }).click();
  await expect(
    page.getByRole("heading", { name: "A strong starting point", exact: true }),
  ).toBeVisible();
  for (let i = 0; i < 3; i++)
    await page.getByRole("button", { name: /^Next:/ }).click();
  await expect(
    page.getByRole("heading", { name: "Auto insights" }),
  ).toBeVisible();
}

test("segments change findings and the downloaded report, without saving data", async ({
  page,
}) => {
  await analyse(page);
  const review = page.getByRole("region", { name: "Unusual values to review" });
  await expect(review).toContainText("1 row stands outside");
  await expect(review).toContainText("9,999");
  await page
    .getByRole("combobox", { name: "Group by", exact: true })
    .selectOption({ label: "Region" });
  await page
    .getByRole("combobox", { name: "Show group", exact: true })
    .selectOption({ label: "North · 6 rows" });
  await expect(
    page.getByRole("status").filter({ hasText: "Viewing 6 of 12 rows" }),
  ).toBeVisible();
  await expect(review).toContainText("at least 8 finite numeric values");
  const [report] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download insight report" }).click(),
  ]);
  const payload = JSON.parse(fs.readFileSync((await report.path())!, "utf8"));
  expect(payload).toMatchObject({
    format: "toolnest-insight-report",
    sourceRows: 12,
    analysedRows: 6,
    segment: { column: "Region", value: "North" },
  });
  expect(payload.findings.length).toBeGreaterThan(0);
  expect(payload.outlierReview.flaggedRows).toBe(0);
  expect(report.suggestedFilename()).toBe("data-insight-report.json");
  await page.getByRole("button", { name: "Clear segment" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Viewing 12 of 12 rows" }),
  ).toBeVisible();
  await expect(review).toContainText("1 row stands outside");
  const saved = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open("atlas-workspace");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const count = db
            .transaction("datasets")
            .objectStore("datasets")
            .count();
          count.onsuccess = () => {
            resolve(count.result);
            db.close();
          };
        };
      }),
  );
  expect(saved).toBe(0);
});

test("large unusual-value reviews use a worker and update after filtering", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    Object.assign(window, { dataReviewWorkers: 0 });
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        const counter = window as unknown as { dataReviewWorkers: number };
        counter.dataReviewWorkers++;
      }
    };
  });
  await page.goto("/data-import/");
  const large = [
    "Region,Revenue",
    ...Array.from(
      { length: 3000 },
      (_, i) => `${i < 1500 ? "North" : "South"},${i === 2999 ? 9999 : 10}`,
    ),
  ].join("\n");
  await page
    .getByLabel("Choose a CSV or Excel file")
    .setInputFiles({
      name: "large-review.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(large),
    });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: /^Next:/ }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { dataReviewWorkers: number })
            .dataReviewWorkers,
      ),
    )
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => 6 * 7)).toBe(42);
  const review = page.getByRole("region", { name: "Unusual values to review" });
  await expect(review).toContainText("1 row stands outside");
  await page
    .getByRole("combobox", { name: "Group by", exact: true })
    .selectOption({ label: "Region" });
  await page
    .getByRole("combobox", { name: "Show group", exact: true })
    .selectOption({ label: "North · 1,500 rows" });
  await expect(review).toContainText("0 rows stand outside");
  await expect(
    page.getByRole("status").filter({ hasText: "Viewing 1,500 of 3,000 rows" }),
  ).toBeVisible();
});

for (const width of [320, 768, 1440, 1920])
  for (const theme of ["dark", "light"]) {
    test(`data workbench and populated insights fit ${width}px in ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((theme) => {
        if (window === window.top)
          localStorage.setItem(
            "atlas:preferences:v1",
            JSON.stringify({ theme }),
          );
      }, theme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/data-import/");
      await expect(
        page.getByRole("heading", { name: /From messy spreadsheets/ }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if ([320, 1440].includes(width))
        await page.screenshot({
          path: `reports/phase6/data-welcome-${width}-${theme}.png`,
          fullPage: true,
        });
      await analyse(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page.getByRole("combobox", { name: "Group by", exact: true })).toBeVisible();
      if ([320, 1440].includes(width))
        await page.screenshot({
          path: `reports/phase6/data-insights-${width}-${theme}.png`,
          fullPage: true,
        });
    });
  }
