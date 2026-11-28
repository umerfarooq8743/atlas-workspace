import "./helpers";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";
import { __resetPreferencesCacheForTesting } from "@/lib/storage/preferences";
import { ToolShell } from "@/features/tools/components/tool-shell";
import CaseConverterTool from "@/features/tools/components/custom/case-converter";
import TextDiffTool from "@/features/tools/components/custom/text-diff";
import { setSearchParams, Wrapper } from "./helpers";

const downloads = vi.hoisted(() => ({ calls: [] as Array<{ text: string; filename: string }> }));
vi.mock("@/lib/export/download", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/export/download")>();
  return { ...actual, downloadText: (text: string, filename: string) => downloads.calls.push({ text, filename }) };
});

beforeEach(() => {
  __setStorageForTesting(createMemoryAdapter());
  localStorage.clear();
  __resetPreferencesCacheForTesting();
  setSearchParams("");
  downloads.calls = [];
});
afterAll(() => __setStorageForTesting(null));

function renderCase() {
  render(
    <ToolShell slug="case-converter">
      <CaseConverterTool />
    </ToolShell>,
    { wrapper: Wrapper },
  );
  return {
    source: () => screen.getByRole("textbox", { name: "Original text" }) as HTMLTextAreaElement,
    output: () => screen.getByRole("textbox", { name: "Converted text" }) as HTMLTextAreaElement,
  };
}

describe("Case Converter workspace", { timeout: 45_000 }, () => {
  it("converts live as the original text and style change", async () => {
    const user = userEvent.setup();
    const { source, output } = renderCase();
    await user.clear(source());
    await user.paste("hello wonderful world");
    await waitFor(() => expect(output().value).toBe("Hello Wonderful World"));
    await user.click(screen.getByRole("radio", { name: "snake_case" }));
    expect(output().value).toBe("hello_wonderful_world");
    await user.click(screen.getByRole("radio", { name: "SCREAMING-KEBAB-CASE" }));
    expect(output().value).toBe("HELLO-WONDERFUL-WORLD");
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("keeps manual edits when the original changes, then regenerates on request and undoes", async () => {
    const user = userEvent.setup();
    const { source, output } = renderCase();
    await user.clear(source());
    await user.paste("my title");
    await waitFor(() => expect(output().value).toBe("My Title"));

    // Edit the output: place the cursor, type, keep typing.
    await user.click(output());
    output().setSelectionRange(2, 2);
    await user.type(output(), " Great", { initialSelectionStart: 2, initialSelectionEnd: 2 });
    await user.type(output(), "!");
    expect(output().value).toBe("My Great Title!");
    expect(screen.getByText("Edited")).toBeInTheDocument();

    // Unrelated source edits do not overwrite the output.
    await user.click(source());
    await user.paste(" again");
    await new Promise((r) => setTimeout(r, 50));
    expect(output().value).toBe("My Great Title!");
    expect(screen.getByText("Not updated")).toBeInTheDocument();

    // Explicit regeneration replaces it…
    await user.click(screen.getAllByRole("button", { name: /Regenerate/ })[0]!);
    expect(output().value).toBe("My Title Again");
    expect(screen.getByText("Live")).toBeInTheDocument();

    // …and Ctrl+Z inside the output brings the edits back; Ctrl+Shift+Z redoes.
    await user.click(output());
    await user.keyboard("{Control>}z{/Control}");
    expect(output().value).toBe("My Great Title!");
    await user.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(output().value).toBe("My Title Again");
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(output().value).toBe("My Great Title!");
    await user.click(screen.getByRole("button", { name: "Redo" }));
    expect(output().value).toBe("My Title Again");
  });

  it("resets the output and supports select all, replace, clean-up and clear with undo", async () => {
    const user = userEvent.setup();
    const { source, output } = renderCase();
    await user.clear(source());
    await user.paste("a a\nb\na a");
    await user.click(screen.getByRole("radio", { name: "lowercase" }));
    await waitFor(() => expect(output().value).toBe("a a\nb\na a"));

    await user.click(output());
    await user.type(output(), "X");
    await user.click(screen.getByRole("button", { name: "Reset output" }));
    expect(output().value).toBe("a a\nb\na a");

    await user.click(screen.getByRole("button", { name: "Clean up" }));
    await user.click(await screen.findByRole("menuitem", { name: /Remove duplicate lines/ }));
    expect(output().value).toBe("a a\nb");

    await user.click(screen.getByRole("button", { name: "Select all" }));
    expect([output().selectionStart, output().selectionEnd]).toEqual([0, 5]);

    // Apply case to a selection only.
    output().setSelectionRange(4, 5);
    output().dispatchEvent(new Event("select", { bubbles: true }));
    await user.click(screen.getByRole("radio", { name: "UPPERCASE" }));
    expect(output().value).toBe("a a\nb");
    await user.click(screen.getByRole("button", { name: /Apply case/ }));
    expect(output().value).toBe("a a\nB");

    await user.click(screen.getByRole("button", { name: /Replace/ }));
    const form = await screen.findByRole("form", { name: "Find and replace in the output" });
    output().setSelectionRange(0, 0);
    output().dispatchEvent(new Event("select", { bubbles: true }));
    await user.type(within(form).getByLabelText("Find"), "a");
    await user.type(within(form).getByLabelText("Replace with"), "z");
    await user.click(within(form).getByRole("button", { name: "Replace all" }));
    expect(output().value).toBe("z z\nB");
    expect(within(form).getByRole("status")).toHaveTextContent("Replaced 2 matches.");
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Clear output" }));
    expect(output().value).toBe("");
    await user.click(source());
    await user.paste(" more");
    expect(output().value).toBe("");
    // The toast also offers Undo; use the toolbar's.
    await user.click(within(screen.getByRole("toolbar", { name: "Output editing tools" })).getByRole("button", { name: "Undo" }));
    expect(output().value).toBe("z z\nB");
  });

  it("copies the output and moves between styles with the keyboard", async () => {
    const user = userEvent.setup();
    const { output } = renderCase();
    await user.click(screen.getByRole("button", { name: "Copy converted text" }));
    await waitFor(async () => expect(await navigator.clipboard.readText()).toBe(output().value));

    const title = screen.getByRole("radio", { name: "Title Case" });
    title.focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Sentence case" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Sentence case" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("radio", { name: "tOGGLE cASE" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getAllByRole("radio").filter((r) => r.tabIndex === 0)).toHaveLength(1);
  });
});

function renderDiff() {
  render(
    <ToolShell slug="text-diff">
      <TextDiffTool />
    </ToolShell>,
    { wrapper: Wrapper },
  );
  return {
    left: () => screen.getByRole("textbox", { name: "Original text" }) as HTMLTextAreaElement,
    right: () => screen.getByRole("textbox", { name: "Modified text" }) as HTMLTextAreaElement,
    results: () => screen.getByRole("region", { name: /Differences/ }),
  };
}

async function setText(user: ReturnType<typeof userEvent.setup>, el: HTMLTextAreaElement, text: string) {
  await user.clear(el);
  if (text) await user.paste(text);
}

describe("Text Compare & Diff workspace", { timeout: 45_000 }, () => {
  it("compares the sample with statistics and keeps inputs across modes", async () => {
    const user = userEvent.setup();
    const { left, right, results } = renderDiff();
    expect(await screen.findByTestId("similarity")).toHaveTextContent("25.0%");
    expect(within(results()).getByText("2 changes")).toBeInTheDocument();
    const before = [left().value, right().value];

    await user.click(screen.getByRole("radio", { name: "Words" }));
    await waitFor(() => expect(results().querySelectorAll("ins").length).toBeGreaterThan(0));
    expect(within(results()).getAllByText("and notes").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("radio", { name: "Characters" }));
    await waitFor(() => expect(screen.getByText(/Similarity \(characters\)/)).toBeInTheDocument());
    expect([left().value, right().value]).toEqual(before);
  });

  it("highlights line, word and character changes with accessible markers", async () => {
    const user = userEvent.setup();
    const { left, right, results } = renderDiff();
    await setText(user, left(), "one\ncolour");
    await setText(user, right(), "one\ncolor\nthree");
    await waitFor(() => expect(within(results()).getByText("1 change")).toBeInTheDocument());
    expect(within(results()).getAllByText("Removed:").length).toBe(1);
    expect(within(results()).getAllByText("Added:").length).toBe(2);

    await user.click(screen.getByRole("radio", { name: "Characters" }));
    await waitFor(() => expect(results().querySelector("del")?.textContent).toBe("u"));
    expect(screen.getByTestId("similarity")).toHaveTextContent("72.0%");
  });

  it("swaps, ignores case, clears and resets", async () => {
    const user = userEvent.setup();
    const { left, right, results } = renderDiff();
    await setText(user, left(), "Hello");
    await setText(user, right(), "hello");
    await waitFor(() => expect(within(results()).getByText("1 change")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /Swap/ }));
    expect([left().value, right().value]).toEqual(["hello", "Hello"]);

    await user.click(screen.getByRole("switch", { name: /Match case/ }));
    await waitFor(() => expect(within(results()).getByText(/No differences with the current options/)).toBeInTheDocument());
    expect([left().value, right().value]).toEqual(["hello", "Hello"]);

    await user.click(screen.getByRole("button", { name: /^Reset/ }));
    expect(screen.getByRole("switch", { name: /Match case/ })).toBeChecked();
    await waitFor(() => expect(within(results()).getByText("1 change")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /Clear both/ }));
    expect([left().value, right().value]).toEqual(["", ""]);
    expect(within(results()).getByText(/Paste or type text in both panels/)).toBeInTheDocument();
  });

  it("waits for Compare when auto-compare is off", async () => {
    const user = userEvent.setup();
    const { left, results } = renderDiff();
    await screen.findByTestId("similarity");
    await user.click(screen.getByRole("switch", { name: /Auto-compare/ }));
    await user.click(left());
    await user.paste("\nExtra line");
    await new Promise((r) => setTimeout(r, 400));
    expect(within(results()).getByText(/Press Compare to update/)).toBeInTheDocument();
    expect(within(results()).getByText("2 changes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Compare/ }));
    await waitFor(() => expect(within(results()).queryByText(/Press Compare to update/)).toBeNull());
  });

  it("navigates between changes, copies the summary and downloads the report", async () => {
    const user = userEvent.setup();
    const { results } = renderDiff();
    await screen.findByTestId("similarity");
    await user.click(screen.getByRole("button", { name: "Next change" }));
    expect(within(results()).getByText("Change 1 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next change" }));
    expect(within(results()).getByText("Change 2 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous change" }));
    expect(within(results()).getByText("Change 1 of 2")).toBeInTheDocument();
    expect(document.activeElement?.id).toBe("diff-change-0");

    await user.click(screen.getByRole("button", { name: "Copy comparison summary" }));
    await waitFor(async () => expect(await navigator.clipboard.readText()).toContain("Similarity: 25.0%"));

    await user.click(screen.getByRole("button", { name: "Download comparison report" }));
    expect(downloads.calls).toHaveLength(1);
    expect(downloads.calls[0]!.filename).toBe("text-comparison-report");
    expect(downloads.calls[0]!.text).toContain("--- Original");
    expect(downloads.calls[0]!.text).toContain("+Have a great day.");
  });

  it("collapses unchanged lines and expands them on request", async () => {
    const user = userEvent.setup();
    const { left, right, results } = renderDiff();
    const lines = Array.from({ length: 12 }, (_, i) => `line ${i + 1}`);
    await user.click(left());
    await user.clear(left());
    await user.paste(lines.join("\n"));
    await user.click(right());
    await user.clear(right());
    await user.paste(lines.map((l, i) => (i === 6 ? "CHANGED" : l)).join("\n"));
    const expand = await within(results()).findByRole("button", { name: "Show 3 unchanged lines" });
    await user.click(expand);
    expect(within(results()).queryByRole("button", { name: "Show 3 unchanged lines" })).toBeNull();
    expect(within(results()).getByText("line 1")).toBeInTheDocument();
  });
});
