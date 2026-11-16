import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InsightsDashboard } from "@/features/data/components/insights-dashboard";
import type { AnalyzeColumn } from "@/features/data/components/analyze-panel";
import type { CellValue } from "@/features/data/domain/types";

const COLUMNS: AnalyzeColumn[] = [
  { id: "c0", name: "Order ID", type: "text", role: "id", analyze: true },
  { id: "c1", name: "Date", type: "date", role: "date", analyze: true },
  { id: "c2", name: "Region", type: "categorical", role: "location", analyze: true },
  { id: "c3", name: "Total", type: "decimal", role: "amount", analyze: true },
  { id: "c4", name: "Paid", type: "boolean", role: "category", analyze: true },
];

const ROWS: CellValue[][] = [
  ["SO-1", "2026-01-05", "North", 100, true],
  ["SO-2", "2026-01-20", "South", 200, true],
  ["SO-3", "2026-01-28", "North", 50, false],
  ["SO-4", "2026-02-02", "East", 300, true],
  ["SO-5", "2026-02-14", "North", 150, true],
  ["SO-6", "2026-02-20", "South", 100, false],
  ["SO-7", "2026-03-01", "North", 400, true],
  ["SO-8", "2026-03-09", "East", 50, true],
  ["SO-9", "2026-03-15", "South", 250, true],
  ["SO-10", "2026-03-22", "North", 100, true],
  ["SO-11", "2026-03-25", "West", 75, false],
  ["SO-12", "2026-03-30", "North", 25, true],
];

const cards = () => screen.queryAllByRole("article").map((a) => a.getAttribute("aria-label"));

describe("insights dashboard", () => {
  it("picks charts from the data and states findings computed from the rows", () => {
    render(<InsightsDashboard columns={COLUMNS} rows={ROWS} />);
    expect(cards()).toEqual(["Total over time", "Total by Region", "Total by Paid", "Rows by Region", "Rows per month (Date)", "Paid: yes vs no"]);
    const trend = screen.getByRole("article", { name: "Total over time" });
    expect(within(trend).getByText("Highest in Mar 2026 (900). Mar 2026: 900, 157% higher than Jan 2026 (350).")).toBeInTheDocument();
    expect(within(trend).getByText(/Why this chart\?/)).toBeInTheDocument();
    // Headline cards
    expect(screen.getByText("Total Total").closest("div")).toHaveTextContent("Total Total1,80012 values");
    expect(screen.getByText("Largest Region")).toBeInTheDocument();
  });

  it("explains skipped columns and lets the user choose which columns to chart", async () => {
    const user = userEvent.setup();
    render(<InsightsDashboard columns={COLUMNS} rows={ROWS} />);
    const id = screen.getByRole("checkbox", { name: "Chart Order ID" });
    expect(id).toBeDisabled();
    expect(within(id.closest("li")!).getByText(/identifier/)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Chart Date" }));
    expect(cards()).not.toContain("Total over time");
    expect(cards()).not.toContain("Rows per month (Date)");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(cards()).toEqual([]);
    expect(screen.getByText("Select at least one column above to see charts.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reset/ }));
    expect(cards()).toHaveLength(6);
  });

  it("offers only fitting chart styles and switches between them", async () => {
    const user = userEvent.setup();
    render(<InsightsDashboard columns={COLUMNS} rows={ROWS} />);
    const trend = screen.getByRole("article", { name: "Total over time" });
    const styles = within(trend).getAllByRole("radio").map((r) => r.textContent?.trim());
    expect(styles).toEqual(["Line", "Area", "Column"]);
    expect(within(trend).getByRole("radio", { name: /Area/ })).toHaveAttribute("aria-checked", "true");
    await user.click(within(trend).getByRole("radio", { name: /Column/ }));
    expect(within(trend).getByRole("radio", { name: /Column/ })).toHaveAttribute("aria-checked", "true");
    // Region has 4 groups: a share is meaningful, so Donut is offered.
    const region = screen.getByRole("article", { name: "Rows by Region" });
    expect(within(region).getAllByRole("radio").map((r) => r.textContent?.trim())).toEqual(["Bar", "Column", "Donut"]);
    // Table view still has the exact numbers.
    await user.click(within(region).getByRole("button", { name: "Show table" }));
    expect(within(region).getByRole("row", { name: /North 6/ })).toBeInTheDocument();
  });

  it("hides charts, restores them and opens one in the builder", async () => {
    const user = userEvent.setup();
    render(<InsightsDashboard columns={COLUMNS} rows={ROWS} />);
    await user.click(screen.getByRole("button", { name: "Hide “Total by Region”" }));
    expect(cards()).not.toContain("Total by Region");
    await user.click(screen.getByRole("button", { name: "Show hidden charts (1)" }));
    expect(cards()).toContain("Total by Region");
    await user.click(screen.getByRole("button", { name: "Change “Total by Region” in the chart builder" }));
    const builder = screen.getByRole("region", { name: "Build your own chart" });
    const selects = within(builder).getAllByRole("combobox") as HTMLSelectElement[];
    expect(selects.map((s) => s.selectedOptions[0]?.textContent)).toEqual(["Region (categorical)", "Total", "Sum", "Bar"]);
  });

  it("shows a helpful message when there are no rows", () => {
    render(<InsightsDashboard columns={COLUMNS} rows={[]} />);
    expect(screen.getByText("Nothing to analyse")).toBeInTheDocument();
  });
});
