import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { router, setSearchParams, Wrapper } from "./helpers";
import { SheetsApp } from "@/features/sheets/components/sheets-app";
import { WorkbookEditor } from "@/features/sheets/components/workbook-editor";
import { Engine } from "@/features/sheets/domain/formula/evaluate";
import { chartData } from "@/features/sheets/domain/charts";
import { appendSheets } from "@/features/sheets/domain/merge";
import { createWorkbook, getCell, styleOf } from "@/features/sheets/domain/model";
import * as ops from "@/features/sheets/domain/ops";
import { createWorkbookDocument, workbookRepository } from "@/features/sheets/schemas/workbook";
import { createMemoryAdapter, type StorageAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";

let adapter: StorageAdapter;
beforeEach(() => {
  adapter = createMemoryAdapter();
  __setStorageForTesting(adapter);
  setSearchParams("");
  router.push.mockClear();
  router.replace.mockClear();
});
afterAll(() => __setStorageForTesting(null));

const cell = (addr: string) => document.querySelector(`[data-cell="${addr}"]`) as HTMLElement | null;

async function openEditor(doc = createWorkbookDocument("Test")) {
  const saved = await workbookRepository.create(doc);
  const user = userEvent.setup();
  render(<WorkbookEditor doc={saved} />, { wrapper: Wrapper });
  const grid = screen.getByRole("grid");
  grid.focus();
  return { user, grid, saved };
}

describe("workbook editor", () => {
  it("edits cells from the keyboard and recalculates formulas", async () => {
    const { user } = await openEditor();
    await user.keyboard("12{Enter}30{Enter}=SUM(A1:A2){Enter}");
    expect(cell("A3")).toHaveTextContent("42");
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    await user.keyboard("2{Enter}");
    expect(cell("A3")).toHaveTextContent("32");
    expect(screen.getByLabelText(/Contents of cell A2/)).toHaveValue("30");
  });

  it("undoes and redoes edits", async () => {
    const { user } = await openEditor();
    await user.keyboard("5{Enter}");
    expect(cell("A1")).toHaveTextContent("5");
    await user.keyboard("{Control>}z{/Control}");
    expect(cell("A1")).toHaveTextContent("");
    await user.keyboard("{Control>}y{/Control}");
    expect(cell("A1")).toHaveTextContent("5");
  });

  it("refuses unreadable formulas and keeps the editor open with a message", async () => {
    const { user } = await openEditor();
    await user.keyboard("=SUM(A1{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent(/can't be read/);
    expect(screen.getByLabelText("Edit cell A1")).toHaveValue("=SUM(A1");
    await user.keyboard("{Escape}");
    expect(cell("A1")).toHaveTextContent("");
  });

  it("autosaves to storage and restores the workbook when reopened", async () => {
    const { user, saved } = await openEditor();
    await user.keyboard("007{Tab}=2*21{Enter}");
    await waitFor(
      async () => {
        const stored = await workbookRepository.getOrThrow(saved.id);
        expect(getCell(stored.workbook.sheets[0]!, 0, 0)).toEqual({ v: "007" });
        expect(getCell(stored.workbook.sheets[0]!, 0, 1)).toEqual({ f: "2*21" });
      },
      { timeout: 4000 },
    );
    await waitFor(() => expect(screen.getAllByRole("status").some((s) => /Saved/.test(s.textContent ?? ""))).toBe(true));
  });

  it("shows a clear warning and keeps the work when saving fails", async () => {
    const { user } = await openEditor();
    const failing: StorageAdapter = { ...adapter, put: async () => Promise.reject(Object.assign(new Error("full"), { name: "QuotaExceededError" })) };
    __setStorageForTesting(failing);
    await user.keyboard("hello{Enter}");
    expect(await screen.findByText("Your latest changes are not saved", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText(/storage for this site is full/)).toBeInTheDocument();
    expect(cell("A1")).toHaveTextContent("hello");
  });

  it("formats with the toolbar and shows selection statistics", async () => {
    const { user } = await openEditor();
    await user.keyboard("10{Enter}20{Enter}x{Enter}");
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    expect(screen.getByLabelText("Selection summary")).toHaveTextContent("Count: 3 · Sum: 30 · Average: 15");
    await user.click(screen.getByRole("button", { name: "Bold" }));
    expect(cell("A2")).toHaveStyle({ fontWeight: "700" });
    await user.selectOptions(screen.getByLabelText("Number format"), "currency");
    expect(cell("A1")).toHaveTextContent("$10.00");
  });
});

describe("sheets page", () => {
  it("shows an empty state and creates a workbook", async () => {
    render(<SheetsApp />, { wrapper: Wrapper });
    expect(await screen.findByText("No workbooks yet")).toBeInTheDocument();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "New workbook" })[0]!);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/sheets\/\?id=workbook_/)));
    expect(await workbookRepository.list()).toHaveLength(1);
  });

  it("opens a stored workbook by id with its values computed", async () => {
    let wb = createWorkbook();
    wb = ops.setCellInput(wb, 0, 0, 0, "4").wb!;
    wb = ops.setCellInput(wb, 0, 1, 0, "=A1*A1").wb!;
    const doc = await workbookRepository.create(createWorkbookDocument("Squares", wb));
    setSearchParams(`id=${doc.id}`);
    render(<SheetsApp />, { wrapper: Wrapper });
    expect(await screen.findByDisplayValue("Squares")).toBeInTheDocument();
    expect(cell("A2")).toHaveTextContent("16");
  });

  it("explains when a stored workbook is damaged and points to recovery", async () => {
    await adapter.put("workbooks", { id: "bad", kind: "workbook", schemaVersion: 1, title: "x", createdAt: 1, updatedAt: 1, workbook: { sheets: "nope" } });
    setSearchParams("id=bad");
    render(<SheetsApp />, { wrapper: Wrapper });
    expect(await screen.findByText("This workbook can't be opened")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Recovery/ }).getAttribute("href")).toMatch(/^\/documents\/?$/);
  });

  it("reports a missing workbook", async () => {
    setSearchParams("id=missing");
    render(<SheetsApp />, { wrapper: Wrapper });
    expect(await screen.findByText(/does not exist in this browser/)).toBeInTheDocument();
  });
});

describe("charts and merging (domain)", () => {
  it("builds chart data with a header and skips non-numbers", () => {
    let wb = createWorkbook();
    const rows = [["Region", "Sales"], ["North", "120"], ["South", "n/a"], ["East", "=40*2"]];
    rows.forEach((r, i) => r.forEach((v, j) => (wb = ops.setCellInput(wb, 0, i, j, v).wb!)));
    const d = chartData(wb, 0, "A1:B4", new Engine(wb))!;
    expect(d.valueLabel).toBe("Sales");
    expect(d.data).toEqual([{ label: "North", value: 120 }, { label: "East", value: 80 }]);
    expect(d.skipped).toBe(1);
    expect(chartData(wb, 0, "A1:A4", new Engine(wb))).toBeNull();
  });

  it("adds imported sheets without overwriting and remaps styles and references", () => {
    let target = createWorkbook();
    target = ops.setCellInput(target, 0, 0, 0, "keep me").wb!;
    let source = createWorkbook();
    source = ops.addSheet(source, "Data").wb!;
    source = ops.setCellInput(source, 1, 0, 0, "7").wb!;
    source = ops.setCellInput(source, 0, 0, 0, "=Data!A1*2").wb!;
    source = ops.applyStyle(source, 0, { r0: 0, c0: 0, r1: 0, c1: 0 }, { bold: true }).wb!;
    const merged = appendSheets(target, source).wb!;
    expect(merged.sheets.map((s) => s.name)).toEqual(["Sheet1", "Sheet1 (2)", "Data"]);
    expect(getCell(merged.sheets[0]!, 0, 0)?.v).toBe("keep me");
    expect(getCell(merged.sheets[1]!, 0, 0)?.f).toBe("Data!A1*2");
    expect(styleOf(merged, getCell(merged.sheets[1]!, 0, 0)).bold).toBe(true);
    expect(new Engine(merged).value(1, 0, 0)).toBe(14);
  });
});
