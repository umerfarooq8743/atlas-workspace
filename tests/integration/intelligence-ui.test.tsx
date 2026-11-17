import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Wrapper, setSearchParams } from "./helpers";
import { IntelligenceApp } from "@/features/intelligence/components/intelligence-app";
import {
  scanWorkspace,
  workerReview,
} from "@/features/intelligence/services/scanner";
import { __setStorageForTesting } from "@/lib/storage/database";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { loadHistory } from "@/features/intelligence/repositories/history";

vi.mock("@/features/intelligence/services/scanner", () => ({
  scanWorkspace: vi.fn(),
  workerReview: vi.fn(),
  clearReviewCache: vi.fn(),
}));
it("records a cancelled workspace recipe without reporting a completed automation", async () => {
  __setStorageForTesting(createMemoryAdapter());
  setSearchParams("");
  vi.mocked(scanWorkspace).mockResolvedValue({
    run: {
      id: "cancelled-recipe",
      at: 1,
      status: "cancelled",
      label: "Workspace scan",
      scanned: 0,
      datasets: 0,
      findings: [],
      notChecked: [],
      duration: 1,
    },
    records: [],
    storage: { usage: null, quota: null, persisted: null },
  });
  const user = userEvent.setup();
  render(<IntelligenceApp mode="automations" />, { wrapper: Wrapper });
  await user.click(screen.getByRole("button", { name: /Workspace Cleanup/ }));
  await user.click(screen.getByRole("button", { name: "Analyze recipe" }));
  expect(
    await screen.findByText(
      "Workspace Cleanup cancelled: 0 findings. No content changed.",
    ),
  ).toBeInTheDocument();
  const saved = await loadHistory();
  expect(saved.automations[0]).toMatchObject({
    recipe: "workspace-cleanup",
    status: "cancelled",
  });
});
beforeEach(() => {
  __setStorageForTesting(createMemoryAdapter());
  setSearchParams("");
  vi.clearAllMocks();
});
it("does not execute a review command from an incomplete cancelled scan", async () => {
  vi.mocked(scanWorkspace).mockResolvedValue({
    run: {
      id: "cancelled",
      at: 1,
      status: "cancelled",
      label: "Workspace scan",
      scanned: 1,
      datasets: 0,
      findings: [],
      notChecked: [],
      duration: 1,
    },
    records: [
      {
        id: "partial-resume",
        kind: "resume",
        title: "Only partial coverage",
        createdAt: 1,
        updatedAt: 1,
        bytes: 1,
      },
    ],
    storage: { usage: null, quota: null, persisted: null },
  });
  const user = userEvent.setup();
  render(<IntelligenceApp mode="ask" />, { wrapper: Wrapper });
  await user.type(
    screen.getByRole("textbox", { name: "Workspace command" }),
    "Check my resume",
  );
  await user.click(screen.getByRole("button", { name: "Run command" }));
  expect(
    await screen.findByText(
      "Workspace analysis cancelled. No command action was executed.",
    ),
  ).toBeInTheDocument();
  expect(workerReview).not.toHaveBeenCalled();
});
