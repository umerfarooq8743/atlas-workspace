import "./helpers";
import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { useState } from "react";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";
import { __resetPreferencesCacheForTesting, setPreferences } from "@/lib/storage/preferences";
import { useConfirm } from "@/components/ui/confirm";
import { ToolRenderer } from "@/features/tools/components/tool-renderer";
import { ToolShell } from "@/features/tools/components/tool-shell";
import { NotesApp } from "@/features/notes/components/notes-app";
import { createNote, noteRepository } from "@/features/notes/schemas/note";
import { ProfileForm } from "@/features/resume/components/profile-form";
import { EMPTY_PROFILE } from "@/features/resume/services/operations";
import { useCollection } from "@/hooks/use-repository";
import { CommandPaletteProvider } from "@/components/navigation/command-palette";
import { router, setSearchParams, Wrapper } from "./helpers";

beforeEach(() => {
  __setStorageForTesting(createMemoryAdapter());
  localStorage.clear();
  __resetPreferencesCacheForTesting();
  setSearchParams("");
  router.replace.mockReset();
  router.push.mockReset();
});
afterAll(() => __setStorageForTesting(null));

describe("transform tools", () => {
  it("transforms input live and supports clear", async () => {
    const user = userEvent.setup();
    render(
      <ToolShell slug="trim-whitespace">
        <ToolRenderer slug="trim-whitespace" />
      </ToolShell>,
      { wrapper: Wrapper },
    );
    const input = screen.getByRole("textbox", { name: "Input" });
    const output = screen.getByRole("textbox", { name: "Output" });
    await user.clear(input);
    await user.type(input, "   hello    world   ");
    expect(output).toHaveValue("hello world");
    await user.click(screen.getByRole("button", { name: "Clear input" }));
    expect(input).toHaveValue("");
    expect(screen.getByText("Runs locally")).toBeInTheDocument();
  });

  it("shows a clear error for invalid input instead of crashing", async () => {
    const user = userEvent.setup();
    render(
      <ToolShell slug="url-encoder">
        <ToolRenderer slug="url-encoder" />
      </ToolShell>,
      { wrapper: Wrapper },
    );
    await user.click(screen.getByRole("radio", { name: "Decode" }));
    const input = screen.getByRole("textbox", { name: "Input" });
    await user.clear(input);
    await user.type(input, "%E0%A4%A");
    expect(await screen.findByRole("alert")).toHaveTextContent(/Malformed percent-encoding/);
  });

  it("saves the current input as a snippet", async () => {
    const user = userEvent.setup();
    render(
      <ToolShell slug="trim-whitespace">
        <ToolRenderer slug="trim-whitespace" />
      </ToolShell>,
      { wrapper: Wrapper },
    );
    await user.click(screen.getByRole("button", { name: /Save snippet/ }));
    const name = await screen.findByLabelText("Name");
    await user.clear(name);
    await user.type(name, "My whitespace");
    await user.click(screen.getByRole("button", { name: "Save" }));
    const { snippetRepository } = await import("@/features/documents/services/snippets");
    await waitFor(async () => expect((await snippetRepository.list())[0]).toMatchObject({ title: "My whitespace", toolSlug: "trim-whitespace" }));
  });
});

describe("notepad", () => {
  it("creates, autosaves, searches, trashes and restores notes", async () => {
    const user = userEvent.setup();
    await noteRepository.create(createNote({ title: "Groceries", content: "milk, eggs" }));
    const { rerender } = render(<NotesApp />, { wrapper: Wrapper });
    expect(await screen.findByText("Groceries")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "New note" })[0]!);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(expect.stringContaining("/notes/?id="), expect.anything()));
    const newId = decodeURIComponent(String(router.replace.mock.calls.at(-1)?.[0]).split("id=")[1]);
    setSearchParams(`id=${newId}`);
    rerender(<NotesApp />);

    await user.type(await screen.findByLabelText("Title", { exact: true }), "Roadmap");
    await user.type(screen.getByLabelText("Note content (Markdown)"), "Ship the **beta**");
    await waitFor(async () => expect(await noteRepository.get(newId)).toMatchObject({ title: "Roadmap", content: "Ship the **beta**" }), { timeout: 3000 });

    const list = screen.getByRole("region", { name: "Notes" });
    await user.type(within(list).getByLabelText("Search notes"), "beta");
    await waitFor(() => expect(within(list).queryByText("Groceries")).not.toBeInTheDocument());

    // Trash then restore from the Trash filter.
    await user.click(screen.getByRole("button", { name: "More note actions" }));
    await user.click(await screen.findByRole("menuitem", { name: /Move to trash/ }));
    await waitFor(async () => expect((await noteRepository.get(newId))?.trashedAt).not.toBeNull());
    await user.clear(within(list).getByLabelText("Search notes"));
    await user.click(within(list).getByRole("button", { name: /Trash/ }));
    await user.click(await within(list).findByRole("button", { name: /Restore/ }));
    await waitFor(async () => expect((await noteRepository.get(newId))?.trashedAt).toBeNull());
  });
});

describe("resume profile form", () => {
  it("pushes edits to the document and shows inline validation", async () => {
    const user = userEvent.setup();
    const changes: Array<Partial<typeof EMPTY_PROFILE>> = [];
    function Harness() {
      const [profile, setProfile] = useState(EMPTY_PROFILE);
      return (
        <ProfileForm
          profile={profile}
          onChange={(p) => {
            changes.push(p);
            setProfile((cur) => ({ ...cur, ...p }));
          }}
        />
      );
    }
    render(<Harness />, { wrapper: Wrapper });
    await user.type(screen.getByLabelText("Full name"), "Zoë");
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    expect(changes.at(-1)).toMatchObject({ fullName: "Zoë", email: "not-an-email" });
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("live collections", () => {
  it("update when a repository changes", async () => {
    const { result } = renderHook(() => useCollection(noteRepository));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toHaveLength(0);
    await act(async () => {
      await noteRepository.create(createNote({ title: "Live" }));
    });
    await waitFor(() => expect(result.current.items.map((n) => n.title)).toEqual(["Live"]));
  });
});

describe("theme", () => {
  it("applies the saved theme to the document", async () => {
    render(<div />, { wrapper: Wrapper });
    act(() => setPreferences({ theme: "dark" }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
    act(() => setPreferences({ theme: "light", reduceMotion: true }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("light"));
    expect(document.documentElement.dataset.reduceMotion).toBe("true");
  });
});

describe("keyboard interactions", () => {
  it("opens the command palette with Ctrl+K and navigates to a tool", async () => {
    const user = userEvent.setup();
    render(
      <CommandPaletteProvider>
        <p>page</p>
      </CommandPaletteProvider>,
      { wrapper: Wrapper },
    );
    await user.keyboard("{Control>}k{/Control}");
    const input = await screen.findByPlaceholderText(/Search tools, pages/);
    await user.type(input, "JSON Formatter");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(router.push.mock.calls).toEqual([["/tools/json/json-formatter/"]]));
  });

  it("confirm dialogs resolve with the user's choice", async () => {
    const user = userEvent.setup();
    const results: boolean[] = [];
    function Harness() {
      const confirm = useConfirm();
      return (
        <button type="button" onClick={async () => results.push(await confirm({ title: "Delete it?", confirmLabel: "Delete", tone: "destructive", requireText: "DELETE" }))}>
          go
        </button>
      );
    }
    render(<Harness />, { wrapper: Wrapper });
    await user.click(screen.getByText("go"));
    const confirmButton = await screen.findByRole("button", { name: "Delete" });
    expect(confirmButton).toBeDisabled();
    await user.type(screen.getByLabelText(/to confirm/), "DELETE");
    await user.click(confirmButton);
    await user.click(screen.getByText("go"));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(results).toEqual([true, false]));
  });
});
