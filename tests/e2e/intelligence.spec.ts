import { expect, test } from "@playwright/test";
import { seed, longResume } from "./fixtures";

const now = Date.now();
const note = (id: string) => ({
  id,
  kind: "note",
  schemaVersion: 1,
  title: `Review ${id}`,
  content: "Review review this text.   It needs attention.",
  createdAt: now,
  updatedAt: now,
});
const dataset = {
  id: "intelligence-sales",
  kind: "dataset",
  schemaVersion: 1,
  title: "Intelligence sales",
  createdAt: now,
  updatedAt: now,
  source: {
    fileName: "sales.csv",
    format: "csv",
    sourceRows: 4,
    sourceColumns: 2,
  },
  columns: [
    { id: "a", name: "Region", type: "text", role: "category" },
    { id: "b", name: "Sales", type: "decimal", role: "amount" },
  ],
  rows: [
    ["North", 10],
    ["North", 10],
    ["South", 20],
    ["South", null],
  ],
};

test("scan, evidence, persisted decisions and deterministic command clarification", async ({
  page,
}) => {
  await seed(page, "notes", [note("a"), note("b")]);
  await seed(page, "resumes", [
    longResume("resume-one"),
    longResume("resume-two"),
  ]);
  const remote: string[] = [];
  page.on("request", (r) => {
    if (!new URL(r.url()).hostname.match(/^(localhost|127\.0\.0\.1)$/))
      remote.push(r.url());
  });
  await page.goto("/intelligence/");
  await page
    .getByRole("button", { name: "Scan workspace", exact: true })
    .click();
  await expect(
    page.getByText("Matching normalized content").first(),
  ).toBeVisible({ timeout: 60000 });
  const finding = page
    .getByRole("listitem")
    .filter({
      has: page.getByRole("heading", {
        name: "Matching normalized content",
        exact: true,
      }),
    })
    .first();
  await finding.getByText("Why this was flagged").click();
  await expect(finding.getByText(/Normalized content equality/)).toBeVisible();
  await finding.getByRole("button", { name: "Ignore", exact: true }).click();
  await page.getByLabel("Finding status").selectOption("ignored");
  await expect(
    page.getByRole("heading", { name: "Matching normalized content" }).first(),
  ).toBeVisible();
  await page.reload();
  await page.getByLabel("Finding status").selectOption("ignored");
  await expect(
    page.getByRole("heading", { name: "Matching normalized content" }).first(),
  ).toBeVisible();
  await page.goto("/intelligence/ask/");
  await page
    .getByRole("textbox", { name: "Workspace command" })
    .fill("Check my resume");
  await page.getByRole("button", { name: "Run command" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({
        hasText: "I found 2 matching saved items. Choose the one to review.",
      }),
  ).toBeVisible({ timeout: 60000 });
  await page.getByRole("button", { name: /resume-one/ }).click();
  await expect(
    page.getByRole("heading", { name: "Review: E2E long resume", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Education needs attention",
      exact: true,
    }),
  ).toBeVisible();
  expect(remote).toEqual([]);
});

test("workbook audit uses live formula results and contextual IDs are validated", async ({
  page,
}) => {
  await seed(page, "workbooks", [
    {
      id: "audit-book",
      kind: "workbook",
      schemaVersion: 1,
      title: "Audit workbook",
      createdAt: now,
      updatedAt: now,
      workbook: {
        activeSheet: 0,
        styles: [{}],
        sheets: [
          {
            id: "s1",
            name: "Sales",
            rowCount: 20,
            colCount: 5,
            cells: { "0": { "0": { f: "1/0" } } },
          },
        ],
      },
    },
  ]);
  await page.goto("/intelligence/?kind=workbook&id=audit-book");
  await expect(
    page.getByRole("heading", { name: "Review: Audit workbook", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.getByText(/A1: #DIV\/0!/)).toBeVisible();
  await page.goto("/intelligence/?kind=workbook&id=missing");
  await expect(page.getByText(/This record no longer exists/)).toBeVisible();
});

test("storage fallback and failed history saves are disclosed without changing sources", async ({
  page,
  context,
}) => {
  const fallback = await context.newPage();
  await fallback.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", { value: undefined }),
  );
  await fallback.goto("/intelligence/");
  await expect(
    fallback.getByText("Temporary browser storage", { exact: true }),
  ).toBeVisible();
  await fallback.close();
  await seed(page, "notes", [note("quota-source")]);
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "intelligence")
        throw new DOMException("Simulated quota failure", "QuotaExceededError");
      return original.apply(this, args);
    };
  });
  await page.goto("/intelligence/");
  await page
    .getByRole("button", { name: "Scan workspace", exact: true })
    .click();
  await expect(
    page.getByText(/Your browser's storage for this site is full/),
  ).toBeVisible({ timeout: 30000 });
  await expect(
    page.getByRole("heading", {
      name: "Consecutive repeated words",
      exact: true,
    }),
  ).toBeVisible();
});

test("dataset automation previews, approves and verifies a separate copy and business report", async ({
  page,
}) => {
  await seed(page, "datasets", [dataset]);
  await page.goto("/intelligence/automations/");
  await page
    .getByRole("button", { name: "Scan workspace", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Rescan workspace" }),
  ).toBeEnabled({ timeout: 60000 });
  await page.getByRole("button", { name: /Clean My Dataset/ }).click();
  await page
    .getByRole("combobox", { name: "Saved item", exact: true })
    .selectOption("dataset:intelligence-sales");
  await page.getByRole("button", { name: "Analyze recipe" }).click();
  await expect(page.getByText("Rows: 4 → 3")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "Approve changes" }).click();
  await page.getByRole("button", { name: "Approve and create copy" }).click();
  await expect(
    page.getByRole("link", { name: /Open verified copy/ }),
  ).toBeVisible();
  const rows = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("atlas-workspace");
      r.onsuccess = () => resolve(r.result);
    });
    const values = await new Promise<Array<{ id: string; rows: unknown[] }>>(
      (resolve) => {
        const r = db.transaction("datasets").objectStore("datasets").getAll();
        r.onsuccess = () => resolve(r.result);
      },
    );
    db.close();
    return values.map((v) => ({ id: v.id, length: v.rows.length }));
  });
  expect(rows.find((r) => r.id === dataset.id)?.length).toBe(4);
  expect(rows.find((r) => r.id !== dataset.id)?.length).toBe(3);
  await page.getByRole("button", { name: /Business Data Report/ }).click();
  await page
    .getByRole("combobox", { name: "Saved item", exact: true })
    .selectOption("dataset:intelligence-sales");
  await page.getByRole("button", { name: "Analyze recipe" }).click();
  await expect(
    page.getByText(
      "Business Data Report complete. Review and download the report below.",
    ),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download review", exact: true })
    .click();
  expect((await download).suggestedFilename()).toContain("intelligence-review");
});

test("empty workspace and mobile themes have honest states and fit the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  for (const theme of ["light", "dark"]) {
    await page.goto("/intelligence/");
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, theme);
    await expect(
      page.getByRole("heading", { name: "Toolnest Intelligence", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: /^(Re)?[Ss]can workspace$/ })
      .click();
    await expect(page.getByText("No findings match this view")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
