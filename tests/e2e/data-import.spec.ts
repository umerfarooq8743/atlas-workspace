import fs from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import * as XLSX from "xlsx";

/*
 * Smart Data Import & Insights: end-to-end journeys against the production
 * build, using deterministic fixtures generated per test.
 */

const EMPLOYEES = [
  "Employee ID,Name,Department,Salary,Joined,Active,Email",
  "0001,Ana López,Sales,52000,2024-01-15,yes,ana@example.com",
  "0002,Bilal Ahmed,Engineering,88000,2023-06-01,yes,bilal@example.com",
  "0003,Chen Wei,Engineering,91000,2022-11-20,no,chen@example.com",
  "0004,Dana Okafor,Sales,,2024-03-02,yes,dana@example.com",
  ",,,,,,",
  "0002,Bilal Ahmed,Engineering,88000,2023-06-01,yes,bilal@example.com",
  "0006,Eve Martin,Support,not known,2025-02-10,yes,eve@example.com",
  "0007,علی رضا,Support,47000,2025-05-05,yes,=cmd|' /C calc'!A0",
].join("\n");

function writeFixture(testInfo: TestInfo, name: string, content: string | Uint8Array): string {
  const file = testInfo.outputPath(name);
  fs.writeFileSync(file, content);
  return file;
}

function workbook(testInfo: TestInfo): string {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Quarterly leads report"], ["Lead", "Status", "Value"], ["Acme", "Won", 1200], ["Globex", "Open", 800], ["Initech", "Won", 400]]), "Leads");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Region", "Units"], ["North", 3], ["South", 5]]), "Regions");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), "Empty");
  return writeFixture(testInfo, "leads.xlsx", new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer));
}

async function upload(page: Page, file: string) {
  await page.goto("/data-import/");
  await page.getByLabel("Choose a CSV or Excel file").setInputFiles(file);
}

const next = (page: Page) => page.getByRole("button", { name: /^Next:/ }).click();

async function datasetCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open("atlas-workspace");
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("datasets")) return resolve(0);
          const c = db.transaction("datasets").objectStore("datasets").count();
          c.onsuccess = () => resolve(c.result);
        };
      }),
  );
}

test.describe("Smart Data Import", () => {
  test("1+4. uploads a CSV, previews the original file and profiles known statistics", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
    await expect(page.getByText("employees.csv")).toBeVisible();
    await expect(page.getByText(/8\s+data rows · 7\s+columns/)).toBeVisible();
    await expect(page.getByRole("row", { name: /0001 Ana López Sales/ })).toBeVisible();
    await next(page);
    const stat = (label: string) => page.locator("div", { has: page.getByText(label, { exact: true }) }).last();
    await expect(stat("Data rows")).toContainText("8");
    await expect(stat("Empty rows")).toContainText("1");
    await expect(stat("Duplicate rows")).toContainText("1");
    await expect(stat("Missing cells")).toContainText("14.3%");
    await expect(page.getByText(/leading zeros, so this column is kept as text/)).toBeVisible();
    await expect(page.getByText(/Mixed values: 5 of 6 are numbers/)).toBeVisible();
  });

  test("2. imports the chosen sheet of a multi-sheet XLSX and finds its header row", async ({ page }, testInfo) => {
    await upload(page, workbook(testInfo));
    const sheet = page.getByLabel("Worksheet");
    await expect(sheet).toHaveValue("0");
    await expect(page.getByLabel("Header row")).toHaveValue("1");
    await expect(page.getByText(/3\s+data rows · 3\s+columns/)).toBeVisible();
    await expect(page.locator('option:has-text("Empty (empty)")')).toHaveAttribute("disabled", "");
    await sheet.selectOption({ label: "Regions (3 rows)" });
    await expect(page.getByText(/2\s+data rows · 2\s+columns/)).toBeVisible();
  });

  test("3+5. maps columns (exclude, rename, change type), fixes a value and removes duplicates", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
    await next(page);
    await next(page);
    await page.getByRole("checkbox", { name: "Import column Email" }).click();
    await page.getByLabel("Name for column Department").fill("Team");
    await page.getByLabel("Type for column Salary").selectOption("decimal");
    await expect(page.getByText("6 of 7 columns will be imported")).toBeVisible();
    await page.getByRole("button", { name: "Deselect all" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Select at least one column" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Next:/ })).toBeDisabled();
    await page.getByRole("button", { name: "Select recommended" }).click();
    await page.getByRole("checkbox", { name: "Import column Email" }).click();
    await next(page);

    const stat = (label: string) => page.locator("div", { has: page.getByText(label, { exact: true }) }).last();
    await expect(stat("Values needing attention")).toContainText("1");
    await expect(page.getByRole("columnheader", { name: /Team/ })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: /Email/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Edit Salary, row 8" }).click();
    await page.getByLabel("Edit Salary, row 8").fill("61000");
    await page.keyboard.press("Enter");
    await expect(stat("Values needing attention")).toContainText("0");
    await page.getByRole("button", { name: "Undo edit" }).click();
    await expect(stat("Values needing attention")).toContainText("1");
    await page.getByRole("button", { name: "Edit Salary, row 8" }).click();
    await page.getByLabel("Edit Salary, row 8").fill("61000");
    await page.keyboard.press("Enter");

    await expect(stat("Rows before → after")).toContainText(/8\s*→\s*7/);
    await page.getByLabel("Duplicates").selectOption("exact");
    await expect(stat("Rows before → after")).toContainText(/8\s*→\s*6/);
    await page.getByLabel("Duplicates").selectOption("key");
    await page.getByRole("checkbox", { name: "Team" }).click();
    await expect(stat("Rows before → after")).toContainText(/8\s*→\s*3/);
  });

  test("4. charts use the cleaned data and offer a table view", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
    for (let i = 0; i < 4; i++) await next(page);
    await expect(page.getByLabel("Group by (dimension)")).toHaveValue("c2");
    const chart = page.getByRole("region", { name: "Build your own chart" }).getByRole("figure", { name: "Rows by Department" });
    // Regression: bars once rendered with zero width / no colour.
    const bar = chart.getByRole("button", { name: "Engineering: 3" }).locator("span");
    expect((await bar.boundingBox())!.width).toBeGreaterThan(50);
    // An empty colour token makes the gradient invalid, which computes to "none".
    expect(await bar.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/gradient.*(rgb|oklch|oklab|color)/);
    await chart.getByRole("button", { name: "Show table" }).click();
    await expect(chart.getByRole("row", { name: "Engineering 3" })).toBeVisible();
    await expect(chart.getByRole("row", { name: "Sales 2" })).toBeVisible();
    await expect(chart.getByRole("row", { name: "Support 2" })).toBeVisible();
  });

  test("4b. auto insights pick charts from an Excel sales sheet and let the user steer them", async ({ page }, testInfo) => {
    const wb = XLSX.utils.book_new();
    const regions = ["North", "South", "East", "North", "West", "North"];
    const rows: (string | number | Date)[][] = [["Order ID", "Order date", "Region", "Total"]];
    for (let i = 0; i < 18; i++) rows.push([`SO-${100 + i}`, new Date(2026, Math.floor(i / 6), 3 + i), regions[i % 6]!, 100 + (i % 6) * 50 + Math.floor(i / 6) * 100]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows, { cellDates: true }), "Sales 2026");
    await upload(page, writeFixture(testInfo, "sales.xlsx", new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer)));
    for (let i = 0; i < 4; i++) await next(page);

    await expect(page.getByRole("heading", { name: "Auto insights" })).toBeVisible();
    const trend = page.getByRole("article", { name: "Total over time" });
    await expect(trend).toBeVisible();
    // Jan 3+6 orders = 1,350; Feb = 1,950; Mar = 2,550.
    await expect(trend).toContainText("Highest in Mar 2026 (2,550). Mar 2026: 2,550, 89% higher than Jan 2026 (1,350).");
    // Default style for a trend is a filled area; the user can switch it.
    await expect(trend.getByRole("radio", { name: /Area/ })).toHaveAttribute("aria-checked", "true");
    expect(await trend.locator("svg path[fill^='url(']").count()).toBe(1);
    await trend.getByRole("radio", { name: /Column/ }).click();
    expect(await trend.locator("svg rect[fill^='url(']").count()).toBe(3);

    // The ID column is never charted, and says why.
    await expect(page.getByRole("checkbox", { name: "Chart Order ID" })).toBeDisabled();
    const region = page.getByRole("article", { name: "Total by Region" });
    await expect(region).toContainText("North leads with");
    await region.getByRole("radio", { name: /Donut/ }).click();
    const slice = region.locator("figure svg path").first();
    expect(await slice.evaluate((el) => getComputedStyle(el).fill)).not.toBe("none");

    // Excluding the date column removes its charts.
    await page.getByRole("checkbox", { name: "Chart Order date" }).click();
    await expect(page.getByRole("article", { name: "Total over time" })).toHaveCount(0);
    await page.getByRole("button", { name: /Reset/ }).click();
    await expect(page.getByRole("article", { name: "Total over time" })).toBeVisible();

    // "Change" opens the chart in the builder with matching settings.
    await region.getByRole("button", { name: /in the chart builder/ }).click();
    await expect(page.getByLabel("Group by (dimension)")).toHaveValue("c2");
  });

  test("6. nothing is saved before confirming, and cancelling leaves no dataset", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
    for (let i = 0; i < 5; i++) await next(page);
    const importButton = page.getByRole("button", { name: /^Import \d+ rows/ });
    await expect(importButton).toBeDisabled();
    expect(await datasetCount(page)).toBe(0);
    await page.getByRole("link", { name: "My Documents" }).first().click();
    await expect(page).toHaveURL(/\/documents\//);
    expect(await datasetCount(page)).toBe(0);
  });

  test("7+8. confirms once, persists across reload, appears in My Documents and exports real files", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
    for (let i = 0; i < 5; i++) await next(page);
    await page.getByLabel("Dataset name").fill("Staff list");
    await page.getByRole("checkbox", { name: /I have reviewed the summary/ }).click();
    const importButton = page.getByRole("button", { name: "Import 7 rows" });
    await importButton.dblclick();
    await page.waitForURL(/\/data-import\/\?id=/);
    await expect(page.getByRole("heading", { level: 1, name: "Staff list" })).toBeVisible();
    expect(await datasetCount(page)).toBe(1);

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Staff list" })).toBeVisible();
    await page.getByRole("tab", { name: "Data" }).click();
    await expect(page.getByRole("row", { name: /علی رضا/ })).toBeVisible();

    await page.getByRole("tab", { name: "Export & details" }).click();
    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV" }).click()]);
    expect(csv.suggestedFilename()).toBe("Staff_list.csv");
    const text = fs.readFileSync((await csv.path())!, "utf8");
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const lines = text.slice(1).split("\r\n");
    expect(lines[0]).toBe("Employee ID,Name,Department,Salary,Joined,Active,Email");
    expect(lines).toHaveLength(8);
    expect(lines[1]).toBe("0001,Ana López,Sales,52000,2024-01-15,TRUE,ana@example.com");
    expect(lines[7]).toContain("'=cmd|' /C calc'!A0");

    const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Excel (.xlsx)" }).click()]);
    expect(xlsx.suggestedFilename()).toBe("Staff_list.xlsx");
    const wb = XLSX.read(fs.readFileSync((await xlsx.path())!), { type: "buffer" });
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]!]!, { header: 1 });
    expect(rows[0]).toEqual(["Employee ID", "Name", "Department", "Salary", "Joined", "Active", "Email"]);
    expect(rows).toHaveLength(8);
    expect(rows[1]?.[0]).toBe("0001");
    expect(rows[1]?.[5]).toBe(true);
    expect(rows[7]?.[6]).toBe("=cmd|' /C calc'!A0");
    expect(wb.Sheets[wb.SheetNames[0]!]!.G8?.f).toBeUndefined();

    await page.goto("/documents/?kind=dataset");
    await expect(page.getByText("Staff list")).toBeVisible();
    await expect(page.getByText(/7 rows · 7 columns · from employees\.csv/)).toBeVisible();
  });

  test("9. rejects unsupported, empty and disguised files with a useful message", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "report.pdf", "%PDF-1.7 not a sheet"));
    const problem = page.getByRole("alert").filter({ hasText: "This file couldn't be imported" });
    await expect(problem).toContainText("isn't a supported spreadsheet");
    await page.getByLabel("Choose a CSV or Excel file").setInputFiles(writeFixture(testInfo, "empty.csv", ""));
    await expect(problem).toContainText("empty (0 bytes)");
    await page.getByLabel("Choose a CSV or Excel file").setInputFiles(writeFixture(testInfo, "fake.xlsx", "name,age\nAna,3"));
    await expect(problem).toContainText("fake.xlsx” isn't a supported spreadsheet");
    await page.getByLabel("Choose a CSV or Excel file").setInputFiles(writeFixture(testInfo, "header-only.csv", "a,b,c\n"));
    await expect(page.getByRole("alert").filter({ hasText: "No data rows" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Next:/ })).toBeDisabled();
  });

  test("11. a failed save keeps the working data and says so", async ({ page }, testInfo) => {
    await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
    for (let i = 0; i < 5; i++) await next(page);
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = function () {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      };
    });
    await page.getByRole("checkbox", { name: /I have reviewed the summary/ }).click();
    await page.getByRole("button", { name: /^Import \d+ rows/ }).click();
    await expect(page.getByRole("alert").filter({ hasText: "The dataset was not saved" })).toBeVisible();
    await expect(page).toHaveURL(/\/data-import\/$/);
    await expect(page.getByText("Review before importing")).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV", exact: true }).click()]);
    expect(fs.readFileSync((await download.path())!, "utf8")).toContain("Ana López");
  });
});

test.describe("Smart Data Import on small screens", () => {
  for (const width of [320, 375, 768]) {
    test(`10. full workflow is usable at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      await upload(page, writeFixture(testInfo, "employees.csv", EMPLOYEES));
      for (let step = 0; step < 6; step++) {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `step ${step + 1} overflows`).toBeLessThanOrEqual(1);
        if (step === 2) await expect(page.getByRole("checkbox", { name: "Import column Name" })).toBeVisible();
        if (step < 5) await next(page);
      }
      await page.getByRole("checkbox", { name: /I have reviewed the summary/ }).click();
      await page.getByRole("button", { name: /^Import \d+ rows/ }).click();
      await page.waitForURL(/\?id=/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    });
  }
});
