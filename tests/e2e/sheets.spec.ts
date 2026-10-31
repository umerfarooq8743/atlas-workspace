import fs from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import * as XLSX from "xlsx";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/*
 * Sheets, end to end against the production build. Exported files are
 * downloaded and reopened with independent parsers.
 */

const cell = (page: Page, addr: string) => page.locator(`[data-cell="${addr}"]`);
const grid = (page: Page) => page.getByRole("grid");

async function newWorkbook(page: Page) {
  await page.goto("/sheets/");
  await page.getByRole("button", { name: "New workbook" }).first().click();
  await page.waitForURL(/\/sheets\/\?id=/);
  await expect(grid(page)).toBeVisible();
  await expect(cell(page, "A1")).toBeVisible();
}

async function goTo(page: Page, addr: string) {
  const box = page.getByLabel("Cell address");
  await box.fill(addr);
  await box.press("Enter");
  await expect(grid(page)).toBeFocused();
}

/** Types values starting at `addr`, moving down a row after each (Enter). */
async function typeDown(page: Page, addr: string, values: string[]) {
  await goTo(page, addr);
  for (const v of values) {
    // Characters outside US-ASCII are entered after opening the editor (F2), as with an IME.
    if (/[^ -~]/.test(v)) await page.keyboard.press("F2");
    await page.keyboard.type(v);
    await page.keyboard.press("Enter");
  }
}

async function saved(page: Page) {
  await expect(page.getByRole("status").filter({ hasText: /Saved/ }).first()).toBeVisible({ timeout: 10_000 });
}

function fixture(testInfo: TestInfo, name: string, content: string | Uint8Array) {
  const file = testInfo.outputPath(name);
  fs.writeFileSync(file, content);
  return file;
}

test.describe("Sheets", () => {
  test("type values and formulas, recalculate, undo and redo", async ({ page }) => {
    await newWorkbook(page);
    await typeDown(page, "A1", ["10", "20", "007", "=SUM(A1:A2)*2", "=A1/0", "=IF(A1>5,\"big\",\"small\")"]);
    await expect(cell(page, "A4")).toHaveText("60");
    await expect(cell(page, "A3")).toHaveText("007");
    await expect(cell(page, "A5")).toHaveText("#DIV/0!");
    await expect(cell(page, "A6")).toHaveText("big");
    // Editing an input recalculates dependants.
    await typeDown(page, "A1", ["1"]);
    await expect(cell(page, "A4")).toHaveText("42");
    await expect(cell(page, "A6")).toHaveText("small");
    await page.keyboard.press("Control+z");
    await expect(cell(page, "A4")).toHaveText("60");
    await page.keyboard.press("Control+y");
    await expect(cell(page, "A4")).toHaveText("42");
    // The formula bar shows the formula; a bad formula is refused with a message.
    await goTo(page, "A4");
    await expect(page.getByLabel(/Contents of cell A4/)).toHaveValue("=SUM(A1:A2)*2");
    await page.keyboard.type("=SUM(A1");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: /can't be read/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cell(page, "A4")).toHaveText("42");
  });

  test("formatting, number formats and keyboard shortcuts", async ({ page }) => {
    await newWorkbook(page);
    await typeDown(page, "B2", ["1234.5", "15%", "2026-03-04"]);
    await goTo(page, "B2");
    await page.getByLabel("Number format").selectOption("currency");
    await expect(cell(page, "B2")).toHaveText("$1,234.50");
    await page.getByRole("button", { name: "More decimal places" }).click();
    await expect(cell(page, "B2")).toHaveText("$1,234.500");
    await expect(cell(page, "B3")).toHaveText("15%");
    await expect(cell(page, "B4")).toHaveText("2026-03-04");
    await goTo(page, "B3");
    await page.keyboard.press("Control+b");
    await expect(cell(page, "B3")).toHaveCSS("font-weight", "700");
    await page.getByRole("button", { name: "Fill colour" }).click();
    await page.getByRole("menuitem", { name: "#fef9c3" }).click();
    await expect(cell(page, "B3")).toHaveCSS("background-color", "rgb(254, 249, 195)");
  });

  test("sheets: add, rename (formulas follow), duplicate and delete with confirmation", async ({ page }) => {
    await newWorkbook(page);
    await typeDown(page, "A1", ["5"]);
    await page.getByRole("button", { name: "Add sheet" }).click();
    await expect(page.getByRole("tab", { name: "Sheet2" })).toHaveAttribute("aria-selected", "true");
    await typeDown(page, "A1", ["=Sheet1!A1*3"]);
    await expect(cell(page, "A1")).toHaveText("15");
    await page.getByRole("tab", { name: "Sheet1" }).dblclick();
    const rename = page.getByLabel("Rename sheet Sheet1");
    await rename.fill("Q1 Data");
    await rename.press("Enter");
    await page.getByRole("tab", { name: "Sheet2" }).click();
    await goTo(page, "A1");
    await expect(page.getByLabel(/Contents of cell A1/)).toHaveValue("='Q1 Data'!A1*3");
    await page.getByRole("button", { name: "Options for sheet Sheet2" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect(page.getByRole("tab", { name: "Sheet2 copy" })).toBeVisible();
    await page.getByRole("button", { name: "Options for sheet Q1 Data" }).click();
    await page.getByRole("menuitem", { name: "Delete sheet" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Delete sheet “Q1 Data”?");
    await page.getByRole("button", { name: "Delete sheet" }).click();
    await expect(page.getByRole("tab", { name: "Q1 Data" })).toHaveCount(0);
    await page.getByRole("tab", { name: "Sheet2", exact: true }).click();
    await expect(cell(page, "A1")).toHaveText("#REF!");
  });

  test("copy and paste with shifting formulas, and tab-separated text from other apps", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await newWorkbook(page);
    await typeDown(page, "A1", ["2", "3"]);
    await typeDown(page, "B1", ["=A1*10"]);
    await goTo(page, "B1");
    await page.keyboard.press("Control+c");
    await goTo(page, "B2");
    await page.keyboard.press("Control+v");
    await expect(cell(page, "B2")).toHaveText("30");
    await goTo(page, "B2");
    await expect(page.getByLabel(/Contents of cell B2/)).toHaveValue("=A2*10");
    // Text copied from another spreadsheet app: IDs stay text, numbers become numbers.
    await page.evaluate(() => navigator.clipboard.writeText("ID\tAmount\n007\t1,500\n008\t-2"));
    await goTo(page, "D1");
    await page.keyboard.press("Control+v");
    await expect(cell(page, "D2")).toHaveText("007");
    await expect(cell(page, "E2")).toHaveText("1500");
    await expect(cell(page, "E3")).toHaveText("-2");
    // Fill down.
    await goTo(page, "B1:B2");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Control+d");
    await expect(cell(page, "B3")).toHaveText("0");
  });

  test("find, sort and filter by value, blank and type", async ({ page }) => {
    await newWorkbook(page);
    await typeDown(page, "A1", ["Name", "Cara", "ana", "Bob", "Dan"]);
    await typeDown(page, "B1", ["Score", "30", "", "10", "x"]);
    await goTo(page, "A1");
    await page.keyboard.press("Control+f");
    await page.getByLabel("Find", { exact: true }).fill("an");
    await expect(page.getByText("0 of 2")).toBeVisible();
    await page.getByLabel("Find", { exact: true }).press("Enter");
    await expect(page.getByLabel("Cell address")).toHaveValue("A3");
    await page.getByRole("button", { name: "Close find" }).click();
    await goTo(page, "B1");
    await page.getByRole("button", { name: "Sort A to Z" }).click();
    await expect(cell(page, "A2")).toHaveText("Bob");
    await expect(cell(page, "A5")).toHaveText("ana");
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByRole("button", { name: "Filter column B" }).click();
    await page.getByLabel("Show rows where the value").selectOption("type");
    await page.getByLabel("Value type").selectOption("number");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("2 rows hidden by the filter")).toBeVisible();
    await expect(cell(page, "A4")).toHaveCount(0);
    await page.getByRole("button", { name: "Filter column B (filtered)" }).click();
    await page.getByRole("button", { name: "Clear filter" }).click();
    await expect(cell(page, "A4")).toBeVisible();
    await page.getByRole("button", { name: "Remove filter" }).click();
    await expect(page.getByRole("button", { name: "Filter column B" })).toHaveCount(0);
  });

  test("rows, columns, freeze panes and a chart from a selection", async ({ page }) => {
    await newWorkbook(page);
    await typeDown(page, "A1", ["Region", "North", "South"]);
    await typeDown(page, "B1", ["Sales", "120", "80"]);
    await typeDown(page, "C1", ["=SUM(B2:B3)"]);
    await goTo(page, "A2");
    await page.getByRole("button", { name: "Rows", exact: true }).click();
    await page.getByRole("menuitem", { name: "Insert row above" }).click();
    await expect(cell(page, "A3")).toHaveText("North");
    await goTo(page, "C1");
    await expect(page.getByLabel(/Contents of cell C1/)).toHaveValue("=SUM(B3:B4)");
    await expect(cell(page, "C1")).toHaveText("200");
    await page.getByRole("button", { name: "Freeze panes" }).click();
    await page.getByRole("menuitem", { name: "Freeze top row" }).click();
    await goTo(page, "A1:B4");
    await page.getByRole("button", { name: "Chart from selection" }).click();
    await expect(page.getByLabel("Data range")).toHaveValue("A1:B4");
    await page.getByRole("button", { name: "Add chart" }).click();
    const charts = page.getByRole("complementary", { name: "Charts" });
    await expect(charts.getByRole("figure")).toBeVisible();
    await charts.getByRole("button", { name: "Show table" }).click();
    await expect(charts.getByRole("rowheader", { name: "North" })).toBeVisible();
    await expect(charts.getByRole("cell", { name: "120" })).toBeVisible();
    // The blank inserted row is ignored, not reported as a skipped value.
    await expect(charts.getByText(/skipped/)).toHaveCount(0);
  });

  test("autosave survives a reload; workbooks appear in My Documents", async ({ page }) => {
    await newWorkbook(page);
    await page.getByLabel("Workbook name").fill("Budget 2026");
    await typeDown(page, "A1", ["Rent", "=1200*12"]);
    await saved(page);
    await page.reload();
    await expect(page.getByLabel("Workbook name")).toHaveValue("Budget 2026");
    await expect(cell(page, "A2")).toHaveText("14400");
    await page.goto("/documents/");
    await expect(page.getByText("Budget 2026")).toBeVisible();
    await expect(page.getByText(/1 sheet · 2 filled cells/)).toBeVisible();
  });

  test("exports real XLSX, CSV and PDF files", async ({ page }) => {
    await newWorkbook(page);
    await page.getByLabel("Workbook name").fill("Export test");
    await typeDown(page, "A1", ["ID", "007", "=cmd"]);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.type("'=cmd|' /C calc'!A0");
    await page.keyboard.press("Enter");
    await typeDown(page, "B1", ["Total", "100", "=B2*2"]);
    await typeDown(page, "C1", ["Zoë", "Привет"]);
    await page.getByRole("button", { name: "Export" }).click();
    const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "Excel workbook (.xlsx)" }).click()]);
    expect(xlsx.suggestedFilename()).toBe("Export_test.xlsx");
    const ws = XLSX.read(fs.readFileSync((await xlsx.path())!), { type: "buffer", cellFormula: true }).Sheets.Sheet1!;
    expect(ws.A2).toMatchObject({ t: "s", v: "007" });
    expect(ws.B3).toMatchObject({ f: "B2*2", v: 200 });
    expect(ws.C2!.v).toBe("Привет");

    await page.getByRole("button", { name: "Export" }).click();
    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "This sheet as CSV" }).click()]);
    const csvText = fs.readFileSync((await csv.path())!, "utf8");
    expect(csvText).toContain("007");
    expect(csvText).toContain("'=cmd|' /C calc'!A0");
    expect(csvText).toContain("200");

    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "PDF…" }).click();
    const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export PDF" }).click()]);
    const doc = await getDocument({ data: new Uint8Array(fs.readFileSync((await pdf.path())!)) }).promise;
    const text = (await (await doc.getPage(1)).getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ");
    expect(text).toContain("Zoë");
    expect(text).toContain("Привет");
    expect(text).toContain("200");
  });

  test("imports CSV with IDs and Unicode, and refuses a fake spreadsheet", async ({ page }, testInfo) => {
    await page.goto("/sheets/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import CSV or Excel" }).click()]);
    await chooser.setFiles(fixture(testInfo, "staff.csv", "ID;Name;Joined;Salary\n0001;Zoë;2024-01-15;52000\n0002;علی;2023-06-01;=1+1\n"));
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("1 sheet");
    await expect(dialog).toContainText(/start with = are imported as text/);
    await dialog.getByRole("button", { name: "Open as new workbook" }).click();
    await page.waitForURL(/\/sheets\/\?id=/);
    await expect(cell(page, "A2")).toHaveText("0001");
    await expect(cell(page, "B3")).toHaveText("علی");
    await expect(cell(page, "C2")).toHaveText("2024-01-15");
    await expect(cell(page, "D3")).toHaveText("=1+1");

    await page.goto("/sheets/");
    const [chooser2] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import CSV or Excel" }).click()]);
    await chooser2.setFiles(fixture(testInfo, "fake.xlsx", "this is not excel"));
    await expect(page.getByText(/isn't a supported spreadsheet|not an Excel workbook/).first()).toBeVisible();
  });

  test("keyboard-only editing", async ({ page }) => {
    await newWorkbook(page);
    await grid(page).focus();
    await page.keyboard.type("Item");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Qty");
    await page.keyboard.press("Enter");
    await expect(grid(page)).toHaveAttribute("aria-activedescendant", /r1c1$/);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("Pens");
    await page.keyboard.press("Tab");
    await page.keyboard.type("4");
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("F2");
    await page.keyboard.type("0");
    await page.keyboard.press("Enter");
    await expect(cell(page, "A1")).toHaveText("Item");
    await expect(cell(page, "B2")).toHaveText("40");
    // From the empty B3, Ctrl+↑ stops at the nearest filled cell, then jumps to the top of the block.
    await page.keyboard.press("Control+ArrowUp");
    await expect(page.getByLabel("Cell address")).toHaveValue("B2");
    await page.keyboard.press("Control+ArrowUp");
    await expect(page.getByLabel("Cell address")).toHaveValue("B1");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(page.getByLabel("Selection summary")).toContainText("Count: 2");
    await page.keyboard.press("Delete");
    await expect(cell(page, "B2")).toHaveText("");
    await expect(cell(page, "B1")).toHaveText("");
  });

  test("large sheets stay responsive", async ({ page }, testInfo) => {
    const rows = ["ID,Region,Amount,Date", ...Array.from({ length: 20_000 }, (_, i) => `${String(i + 1).padStart(6, "0")},${["North", "South", "East"][i % 3]},${(i * 1.25).toFixed(2)},2026-01-${String((i % 28) + 1).padStart(2, "0")}`)].join("\n");
    await page.goto("/sheets/");
    const t0 = Date.now();
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import CSV or Excel" }).click()]);
    await chooser.setFiles(fixture(testInfo, "big.csv", rows));
    await page.getByRole("button", { name: "Open as new workbook" }).click();
    await page.waitForURL(/\/sheets\/\?id=/);
    await expect(cell(page, "A2")).toHaveText("000001");
    const openMs = Date.now() - t0;
    await goTo(page, "E1");
    const t1 = Date.now();
    await page.keyboard.type("=SUM(C:C)");
    await page.keyboard.press("Enter");
    await expect(cell(page, "E1")).toHaveText(String(Array.from({ length: 20_000 }, (_, i) => i * 1.25).reduce((a, b) => a + b, 0)));
    const sumMs = Date.now() - t1;
    await goTo(page, "A20001");
    await expect(cell(page, "A20001")).toHaveText("020000");
    await saved(page);
    testInfo.annotations.push({ type: "performance", description: `20,000×4 CSV import+open: ${openMs} ms; SUM(C:C) entry+recalc: ${sumMs} ms` });
    console.log(`[perf] 20,000×4 CSV import+open: ${openMs} ms; SUM(C:C): ${sumMs} ms`);
    expect(openMs).toBeLessThan(20_000);
  });
});

test.describe("Sheets on small screens", () => {
  for (const width of [375, 768]) {
    test(`usable at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await newWorkbook(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await expect(page.getByRole("toolbar", { name: "Formatting and editing" })).toBeVisible();
      // Edit through the formula bar, as on a phone.
      await cell(page, "B2").click();
      const bar = page.getByLabel(/Contents of cell B2/);
      await bar.fill("=2+3");
      await bar.press("Enter");
      await expect(cell(page, "B2")).toHaveText("5");
      // The grid scrolls horizontally inside its own area, not the page.
      await goTo(page, "Z1");
      await expect(cell(page, "Z1")).toBeInViewport();
      const after = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(after).toBeLessThanOrEqual(1);
    });
  }
});
