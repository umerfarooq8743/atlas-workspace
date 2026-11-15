import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Editor } from "@tiptap/core";
import { router, setSearchParams, Wrapper } from "./helpers";
import { WriterEditor } from "@/features/writer/components/writer-editor";
import { WriterApp } from "@/features/writer/components/writer-app";
import { sanitizePastedHtml } from "@/features/writer/components/extensions";
import { checkImage } from "@/features/writer/components/images";
import { createWriterDocument, writerRepository } from "@/features/writer/schemas/document";
import type { PMNode } from "@/features/writer/domain/content";
import { createMemoryAdapter, type StorageAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";

/* jsdom lacks layout APIs ProseMirror calls when scrolling selections into view. */
beforeAll(() => {
  const rect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0, toJSON: () => ({}) });
  Range.prototype.getBoundingClientRect = rect as never;
  Range.prototype.getClientRects = (() => ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} })) as never;
  if (!document.elementFromPoint) document.elementFromPoint = () => null;
});

let adapter: StorageAdapter;
beforeEach(() => {
  adapter = createMemoryAdapter();
  __setStorageForTesting(adapter);
  setSearchParams("");
  router.push.mockClear();
  localStorage.clear();
});
afterAll(() => __setStorageForTesting(null));

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAVBQEDHGxMBwAAAABJRU5ErkJggg==";
const content = (...paragraphs: string[]): PMNode => ({ type: "doc", content: paragraphs.map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })) });

/** The Tiptap instance behind the rendered editor. */
function editorOf(): Editor {
  const el = screen.getByRole("textbox", { name: "Document text" }) as HTMLElement & { editor?: Editor };
  const ed = el.editor ?? (el.closest(".tiptap") as unknown as { editor?: Editor } | null)?.editor;
  if (!ed) throw new Error("Editor instance not found");
  return ed;
}

async function open(doc = createWriterDocument("Test", content("Hello world"))) {
  const saved = await writerRepository.create(doc);
  const user = userEvent.setup();
  render(<WriterEditor doc={saved} />, { wrapper: Wrapper });
  await screen.findByRole("textbox", { name: "Document text" });
  return { user, saved, editor: editorOf() };
}

describe("Writer editor", () => {
  it("applies formatting from the toolbar to the selection and reflects it in the toolbar", async () => {
    const { user, editor } = await open();
    act(() => void editor.commands.setTextSelection({ from: 1, to: 6 }));
    await user.click(screen.getByRole("button", { name: "Bold" }));
    await user.click(screen.getByRole("button", { name: "Italic" }));
    await user.selectOptions(screen.getByLabelText("Paragraph style"), "h2");
    await user.selectOptions(screen.getByLabelText("Font size"), "18pt");
    const json = JSON.stringify((editor.getJSON() as PMNode));
    expect(json).toContain('"level":2');
    expect(json).toContain('"type":"bold"');
    expect(json).toContain('"fontSize":"18pt"');
    act(() => void editor.commands.setTextSelection({ from: 2, to: 3 }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true"));
    await user.click(screen.getByRole("button", { name: "Align centre" }));
    expect(JSON.stringify((editor.getJSON() as PMNode))).toContain('"textAlign":"center"');
  });

  it("inserts and edits tables", async () => {
    const { user, editor } = await open();
    await user.click(screen.getByRole("button", { name: "Insert table" }));
    await user.clear(screen.getByLabelText("Rows"));
    await user.type(screen.getByLabelText("Rows"), "2");
    await user.click(screen.getByRole("button", { name: "Insert" }));
    const table = () => (editor.getJSON() as PMNode).content!.find((n) => n.type === "table")!;
    expect(table().content).toHaveLength(2);
    await user.click(await screen.findByRole("button", { name: "Row below" }));
    expect(table().content).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Column right" }));
    expect(table().content![0]!.content).toHaveLength(4);
    await user.click(screen.getByRole("button", { name: "Delete table" }));
    expect((editor.getJSON() as PMNode).content!.some((n) => n.type === "table")).toBe(false);
  });

  it("resizes images from the image toolbar", async () => {
    const { user, editor } = await open();
    act(() => void editor.chain().focus().setImage({ src: PNG, alt: "block", width: 2, height: 3 }).run());
    act(() => void editor.commands.setNodeSelection((editor.getJSON() as PMNode).content!.findIndex((n) => n.type === "image") >= 0 ? findPos(editor, "image") : 0));
    await user.click(await screen.findByRole("button", { name: "50% width" }));
    const img = (editor.getJSON() as PMNode).content!.find((n) => n.type === "image")!;
    expect(img.attrs?.width).toBeGreaterThan(250);
  });

  it("refuses unsafe links and applies safe ones", async () => {
    const { user, editor } = await open();
    act(() => void editor.commands.setTextSelection({ from: 1, to: 6 }));
    await user.click(screen.getByRole("button", { name: "Insert link" }));
    await user.type(screen.getByLabelText("Address"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/blocked for safety/);
    await user.clear(screen.getByLabelText("Address"));
    await user.type(screen.getByLabelText("Address"), "example.com");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(JSON.stringify((editor.getJSON() as PMNode))).toContain('"href":"https://example.com/"');
    expect(JSON.stringify((editor.getJSON() as PMNode))).not.toContain("javascript");
  });

  it("finds and replaces text across formatting", async () => {
    const { user, editor } = await open(createWriterDocument("F", { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "cat " }, { type: "text", text: "ca", marks: [{ type: "bold" }] }, { type: "text", text: "t cat" }] }] }));
    await user.click(screen.getByRole("button", { name: "Find and replace" }));
    await user.type(screen.getByLabelText("Find"), "cat");
    await waitFor(() => expect(screen.getByText(/of 3/)).toBeInTheDocument());
    await user.type(screen.getByLabelText("Replace with"), "dog");
    await user.click(screen.getByRole("button", { name: "Replace all" }));
    expect(editor.getText()).toBe("dog dog dog");
  });

  it("autosaves the content and title to storage", async () => {
    const { user, editor, saved } = await open();
    act(() => void editor.chain().focus().insertContentAt(editor.state.doc.content.size - 1, " again").run());
    const name = screen.getByLabelText("Document name") as HTMLInputElement;
    // Type over the selected title (an emptied title resets to "Untitled document" on blur).
    await user.type(name, "Renamed", { initialSelectionStart: 0, initialSelectionEnd: name.value.length });
    await waitFor(
      async () => {
        const stored = await writerRepository.getOrThrow(saved.id);
        expect(stored.title).toBe("Renamed");
        expect(JSON.stringify(stored.content)).toContain("Hello world again");
      },
      { timeout: 4000 },
    );
    expect(screen.getByText(/3 words/)).toBeInTheDocument();
  });

  it("keeps unsaved work when saving fails and offers to restore it later", async () => {
    const { editor, saved } = await open();
    __setStorageForTesting({ ...adapter, put: () => Promise.reject(Object.assign(new Error("full"), { name: "QuotaExceededError" })) });
    act(() => void editor.chain().focus().insertContentAt(editor.state.doc.content.size - 1, " unsaved words").run());
    expect(await screen.findByText("Your latest changes are not saved", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(localStorage.getItem(`atlas-writer-draft:${saved.id}`)).toContain("unsaved words");
  });

  it("restores a draft left by a failed save", async () => {
    const doc = await writerRepository.create(createWriterDocument("Draft test", content("old text")));
    localStorage.setItem(`atlas-writer-draft:${doc.id}`, JSON.stringify({ savedAt: Date.now() + 10_000, doc: { ...doc, content: content("recovered text") } }));
    const user = userEvent.setup();
    render(<WriterEditor doc={doc} />, { wrapper: Wrapper });
    await user.click(await screen.findByRole("button", { name: "Restore them" }));
    expect(editorOf().getText()).toBe("recovered text");
  });
});

function findPos(editor: Editor, type: string): number {
  let pos = 0;
  editor.state.doc.descendants((n, p) => {
    if (n.type.name === type) {
      pos = p;
      return false;
    }
    return true;
  });
  return pos;
}

describe("Writer page", () => {
  it("shows an empty state and creates a document", async () => {
    render(<WriterApp />, { wrapper: Wrapper });
    expect(await screen.findByText("No documents yet")).toBeInTheDocument();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "New document" })[0]!);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/writer\/\?id=doc_/)));
  });
  it("explains when a stored document is damaged", async () => {
    await adapter.put("documents", { id: "bad", kind: "document", schemaVersion: 1, title: "x", createdAt: 1, updatedAt: 1, content: "nope" });
    setSearchParams("id=bad");
    render(<WriterApp />, { wrapper: Wrapper });
    expect(await screen.findByText("This document can't be opened")).toBeInTheDocument();
  });
});

describe("pasted content and images", () => {
  it("strips scripts, handlers and unsafe links, and never loads remote images", () => {
    const report = { removedImages: 0 };
    const out = sanitizePastedHtml('<p onclick="x()">Hi <a href="javascript:alert(1)">bad</a> <a href="https://ok.test">ok</a></p><script>alert(1)</script><img src="https://evil.test/p.gif" alt="logo"><img src="' + PNG + '"><iframe src="https://evil.test"></iframe>', report);
    expect(out).not.toMatch(/onclick|script|javascript|evil|iframe/);
    expect(out).toContain('href="https://ok.test"');
    expect(out).toContain("[Image not loaded: logo]");
    expect(out).toContain(PNG);
    expect(report.removedImages).toBe(1);
  });
  it("validates inserted images by content and size", () => {
    const bytes = Uint8Array.from(atob(PNG.split(",")[1]!), (c) => c.charCodeAt(0));
    expect(checkImage("a.png", bytes)).toMatchObject({ ok: true, width: 2, height: 3 });
    expect(checkImage("fake.png", new TextEncoder().encode("<svg onload=alert(1)>"))).toMatchObject({ ok: false, error: expect.stringMatching(/SVG/) });
    expect(checkImage("big.png", new Uint8Array(6 * 1024 * 1024))).toMatchObject({ ok: false, error: expect.stringMatching(/up to 5 MB/) });
    expect(checkImage("empty.png", new Uint8Array())).toMatchObject({ ok: false });
  });
});
