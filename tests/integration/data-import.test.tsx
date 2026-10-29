import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { router, setSearchParams, Wrapper } from "./helpers";
import { DataImportApp } from "@/features/data/components/data-import-app";
import { createDataset, datasetRepository, datasetSchema } from "@/features/data/schemas/dataset";
import { applyImport, buildBackup, datasetToItem, parseImport } from "@/features/documents/services/library";
import { createMemoryAdapter, type StorageAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";

const CSV = ["Employee ID,Name,Department,Salary", "0001,Ana,Sales,52000", "0002,Bilal,Engineering,88000", ",,,", "0002,Bilal,Engineering,88000", "0004,Dana,Sales,abc"].join("\n");

/** Matches a paragraph by its full text, even when numbers are in <strong> tags. */
const paragraph = (re: RegExp) => (_: string, el: Element | null) => el?.tagName === "P" && re.test(el.textContent ?? "");

const csvFile = (text = CSV, name = "staff.csv") => new File([text], name, { type: "text/csv" });

let adapter: StorageAdapter;
beforeEach(() => {
  adapter = createMemoryAdapter();
  __setStorageForTesting(adapter);
  setSearchParams("");
  router.push.mockClear();
});
afterAll(() => __setStorageForTesting(null));

async function uploadAndGo(user: ReturnType<typeof userEvent.setup>, steps: number) {
  render(<DataImportApp />, { wrapper: Wrapper });
  await user.upload(screen.getByLabelText("Choose a CSV or Excel file"), csvFile());
  await screen.findByText(paragraph(/5\s*data rows/));
  for (let i = 0; i < steps; i++) await user.click(screen.getByRole("button", { name: /^Next:/ }));
}

describe("data import wizard", () => {
  it("parses an upload and previews it without saving anything", async () => {
    const user = userEvent.setup();
    await uploadAndGo(user, 0);
    expect(screen.getByText("staff.csv")).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /0001 Ana Sales 52000/ })).toBeInTheDocument();
    expect(await datasetRepository.list()).toHaveLength(0);
  });

  it("recalculates the result when columns are excluded, renamed or retyped", async () => {
    const user = userEvent.setup();
    await uploadAndGo(user, 2);
    await user.click(screen.getByRole("checkbox", { name: "Import column Department" }));
    expect(screen.getByText("3 of 4 columns will be imported")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Name for column Name"));
    await user.type(screen.getByLabelText("Name for column Name"), "Full name");
    await user.selectOptions(screen.getByLabelText("Type for column Salary"), "decimal");
    await user.click(screen.getByRole("button", { name: /^Next:/ }));
    await waitFor(() => expect(screen.getByRole("columnheader", { name: /Full name/ })).toBeInTheDocument());
    expect(screen.queryByRole("columnheader", { name: /Department/ })).not.toBeInTheDocument();
    // "abc" is not a number once Salary is a decimal column.
    const preview = screen.getByRole("table", { name: "Cleaned data preview" });
    expect(within(preview).getByLabelText("Not a number")).toBeInTheDocument();
  });

  it("applies cleaning options and shows before/after counts", async () => {
    const user = userEvent.setup();
    await uploadAndGo(user, 3);
    expect(screen.getByText(paragraph(/^5\s*→\s*4$/))).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Duplicates"), "exact");
    await waitFor(() => expect(screen.getByText(paragraph(/^5\s*→\s*3$/))).toBeInTheDocument());
  });

  it("requires explicit confirmation, saves once and opens the dataset", async () => {
    const user = userEvent.setup();
    await uploadAndGo(user, 5);
    const importButton = screen.getByRole("button", { name: /^Import 4 rows/ });
    expect(importButton).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: /I have reviewed the summary/ }));
    await user.dblClick(importButton);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/data-import\/\?id=dataset_/)));
    const saved = await datasetRepository.list();
    expect(saved).toHaveLength(1);
    expect(saved[0]!).toMatchObject({ title: "staff", source: { fileName: "staff.csv", format: "csv", sourceRows: 5, sourceColumns: 4 } });
    expect(saved[0]!.rows).toHaveLength(4);
    expect(saved[0]!.rows[0]).toEqual(["0001", "Ana", "Sales", "52000"]);
  });

  it("reports a failed save without claiming success or losing the data", async () => {
    const user = userEvent.setup();
    await uploadAndGo(user, 5);
    __setStorageForTesting({ ...adapter, put: () => Promise.reject(new DOMException("full", "QuotaExceededError")) });
    await user.click(screen.getByRole("checkbox", { name: /I have reviewed the summary/ }));
    await user.click(screen.getByRole("button", { name: /^Import 4 rows/ }));
    expect(await screen.findByText("The dataset was not saved")).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByText("Review before importing")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Import 4 rows/ })).toBeEnabled();
  });

  it("shows an actionable error for unsupported files and recovers on retry", async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<DataImportApp />, { wrapper: Wrapper });
    await user.upload(screen.getByLabelText("Choose a CSV or Excel file"), new File(["%PDF"], "doc.pdf", { type: "application/pdf" }));
    expect(await screen.findByText(/isn't a supported spreadsheet/)).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Choose a CSV or Excel file"), csvFile());
    expect(await screen.findByText(paragraph(/5\s*data rows/))).toBeInTheDocument();
    expect(screen.queryByText(/isn't a supported spreadsheet/)).not.toBeInTheDocument();
  });

  it("opens a saved dataset with insights, data and exports", async () => {
    const doc = await datasetRepository.create(
      createDataset({
        title: "Leads",
        source: { fileName: "leads.xlsx", format: "xlsx", sheet: "Q1", fileSize: 1000, sourceRows: 3, sourceColumns: 2 },
        columns: [
          { id: "c0", name: "Status", originalHeader: "Status", type: "categorical", role: "status", required: false, analyze: true },
          { id: "c1", name: "Value", originalHeader: "Value", type: "decimal", role: "amount", required: false, analyze: true },
        ],
        rows: [["Won", 100], ["Open", 50], ["Won", 25]],
        summary: { steps: ["Removed 1 empty row"], issues: 0, quality: 98, excludedColumns: ["Notes"] },
      }),
    );
    setSearchParams(`id=${doc.id}`);
    render(<DataImportApp />, { wrapper: Wrapper });
    expect(await screen.findByRole("heading", { level: 1, name: "Leads" })).toBeInTheDocument();
    expect(screen.getByText(/3 rows · 2 columns · from leads\.xlsx \(Q1\)/)).toBeInTheDocument();
    const user = userEvent.setup();
    // Auto insights pick the amount by status and describe it.
    expect(screen.getByRole("heading", { name: "Auto insights" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Value by Status" })).toBeInTheDocument();
    expect(screen.getByText("Won leads with 125 Value (71% of the total), followed by Open (50).")).toBeInTheDocument();
    const builder = screen.getByRole("region", { name: "Build your own chart" });
    await user.click(within(builder).getAllByRole("button", { name: "Show table" })[0]!);
    expect(within(builder).getByRole("row", { name: /Won 2/ })).toBeInTheDocument();
  });
});

describe("dataset storage and backups", () => {
  const sample = () =>
    createDataset({
      title: "Staff",
      source: { fileName: "s.csv", format: "csv", sheet: "", fileSize: 10, sourceRows: 1, sourceColumns: 2 },
      columns: [
        { id: "c0", name: "Name", originalHeader: "Name", type: "text", role: "name", required: false, analyze: true },
        { id: "c1", name: "Age", originalHeader: "Age", type: "integer", role: "quantity", required: false, analyze: true },
      ],
      rows: [["Ana", 31]],
      summary: { steps: [], issues: 0, quality: 100, excludedColumns: [] },
    });

  it("validates rows, widths and unique column names", () => {
    expect(datasetSchema.safeParse(sample()).success).toBe(true);
    expect(datasetSchema.safeParse({ ...sample(), rows: [["Ana"]] }).success).toBe(false);
    expect(datasetSchema.safeParse({ ...sample(), rows: [["Ana", { evil: true }]] }).success).toBe(false);
    expect(datasetSchema.safeParse({ ...sample(), rows: [["Ana", Number.NaN]] }).success).toBe(false);
    const dupNames = { ...sample(), columns: sample().columns.map((c) => ({ ...c, name: "X" })) };
    expect(datasetSchema.safeParse(dupNames).success).toBe(false);
  });

  it("quarantines corrupt stored datasets instead of crashing", async () => {
    await adapter.put("datasets", { id: "broken", kind: "dataset", schemaVersion: 1, title: "x", createdAt: 1, updatedAt: 1, rows: "nope" });
    await datasetRepository.create(sample());
    const list = await datasetRepository.list();
    expect(list.map((d) => d.title)).toEqual(["Staff"]);
    expect(await adapter.get("quarantine", "broken")).toBeUndefined();
    expect((await adapter.getAll("quarantine")).length).toBe(1);
  });

  it("rejects datasets from a newer app version", () => {
    expect(datasetRepository.validate({ ...sample(), schemaVersion: 2 }).ok).toBe(false);
  });

  it("round-trips through a workspace backup and appears in My Documents", async () => {
    const doc = await datasetRepository.create(sample());
    const backup = await buildBackup();
    expect(backup.documents.datasets).toHaveLength(1);
    const parsed = parseImport(JSON.stringify(backup), "backup.json");
    expect(parsed.datasets).toHaveLength(1);
    await datasetRepository.clear();
    await applyImport(parsed, "keep-both");
    const restored = await datasetRepository.list();
    expect(restored[0]).toMatchObject({ id: doc.id, title: "Staff", rows: [["Ana", 31]] });
    expect(datasetToItem(restored[0]!)).toMatchObject({ kind: "dataset", href: `/data-import/?id=${encodeURIComponent(doc.id)}`, subtitle: "1 rows · 2 columns · from s.csv" });
  });

  it("still imports backups made before datasets existed", () => {
    const old = { format: "atlas-workspace-backup", version: 1, app: "Atlas Workspace", exportedAt: "2026-01-01", documents: { resumes: [], notes: [], banners: [], snippets: [] }, assets: [] };
    const parsed = parseImport(JSON.stringify(old), "old.json");
    expect(parsed.invalid).toEqual([]);
    expect(parsed.datasets).toEqual([]);
  });
});
