import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PatternDiscovery } from "@/features/data/components/pattern-discovery";
import type { InsightColumn } from "@/features/data/domain/insights";
import { downloadText } from "@/lib/export/download";

vi.mock("@/lib/export/download", () => ({ downloadText: vi.fn() }));

it("discovers on demand, exports evidence and clears stale results when the segment changes", async () => {
  const user = userEvent.setup();
  const columns: InsightColumn[] = [
    { id: "a", name: "Spend", type: "decimal", role: "amount" },
    { id: "b", name: "Revenue", type: "decimal", role: "amount" },
  ];
  const rows = Array.from({ length: 20 }, (_, i) => [i, i * 2]);
  const { rerender } = render(
    <PatternDiscovery columns={columns} rows={rows} />,
  );
  expect(screen.queryByText(/Pearson r =/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Discover patterns" }));
  expect(screen.getByText(/Pearson r = 1.000/)).toBeInTheDocument();
  expect(screen.getByRole("img")).toHaveAccessibleName(/Revenue versus Spend/);
  await user.click(screen.getByRole("button", { name: "Download patterns" }));
  const exported = JSON.parse(vi.mocked(downloadText).mock.calls[0][0]);
  expect(exported).toMatchObject({
    format: "toolnest-pattern-report",
    testedPairs: 1,
    sampledRows: 20,
  });
  rerender(<PatternDiscovery columns={columns} rows={rows.slice(0, 5)} />);
  expect(screen.queryByText(/Pearson r =/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Download patterns" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Discover patterns" }));
  expect(
    screen.getByText(/No strong linear relationships found/),
  ).toBeInTheDocument();
});
