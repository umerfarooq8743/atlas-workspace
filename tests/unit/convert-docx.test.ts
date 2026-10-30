import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { readDocx, htmlToModel, mergeRuns } from "@/features/convert/domain/docx-read";
import { modelToDocx, stripXmlInvalid } from "@/features/convert/domain/docx-write";
import { modelToText, imageSize, type DocModel } from "@/features/convert/domain/model";
import { ConversionError } from "@/features/convert/domain/errors";
import { textToModel } from "@/features/convert/domain/text";

// 2×3 red PNG.
export const PNG_2x3 = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAVBQEDHGxMBwAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

const SAMPLE: DocModel = {
  title: "Quarterly report",
  warnings: [],
  blocks: [
    { kind: "heading", level: 1, runs: [{ text: "Quarterly report" }] },
    { kind: "paragraph", runs: [{ text: "Revenue grew " }, { text: "18%", bold: true }, { text: " in Zürich, 東京 and Москва 🚀." }] },
    { kind: "heading", level: 2, runs: [{ text: "Highlights" }] },
    { kind: "list", ordered: false, items: [{ runs: [{ text: "First bullet" }], level: 0 }, { runs: [{ text: "Nested bullet" }], level: 1 }] },
    { kind: "list", ordered: true, items: [{ runs: [{ text: "Step one" }], level: 0 }, { runs: [{ text: "Step two" }], level: 0 }] },
    { kind: "table", rows: [[[{ text: "Name" }], [{ text: "Amount" }]], [[{ text: "Café, \"quoted\"" }], [{ text: "1,200" }]]] },
    { kind: "paragraph", runs: [{ text: "Visit " }, { text: "our site", link: "https://example.com/" }] },
    { kind: "image", mime: "image/png", data: PNG_2x3, width: 2, height: 3, alt: "red" },
  ],
};

async function roundTrip(model: DocModel) {
  const { bytes } = await modelToDocx(model);
  return readDocx({ name: "out.docx", bytes });
}

describe("DOCX writer and reader", () => {
  it("writes a real DOCX that reopens with headings, lists, tables, links and images", async () => {
    const { model } = await roundTrip(SAMPLE);
    const kinds = model.blocks.map((b) => b.kind);
    expect(kinds).toEqual(["heading", "paragraph", "heading", "list", "list", "table", "paragraph", "image"]);
    const [h1, p, h2, ul, ol, table, link, img] = model.blocks;
    expect(h1).toMatchObject({ kind: "heading", level: 1 });
    expect(h2).toMatchObject({ kind: "heading", level: 2 });
    expect(p && p.kind === "paragraph" && p.runs.find((r) => r.bold)?.text).toBe("18%");
    expect(modelToText({ blocks: [p!], warnings: [] })).toBe("Revenue grew 18% in Zürich, 東京 and Москва 🚀.");
    expect(ul).toMatchObject({ ordered: false, items: [{ level: 0 }, { level: 1 }] });
    expect(ol).toMatchObject({ ordered: true });
    expect(table && table.kind === "table" && table.rows[1]![0]![0]!.text).toBe('Café, "quoted"');
    expect(link && link.kind === "paragraph" && link.runs.find((r) => r.link)?.link).toBe("https://example.com/");
    expect(img).toMatchObject({ kind: "image", width: 2, height: 3 });
  });

  it("removes characters that XML cannot store and reports them", async () => {
    expect(stripXmlInvalid("a\u0000b\u0007c\uD800d")).toEqual({ text: "abcd", removed: 3 });
    const { bytes, removedCharacters } = await modelToDocx({ blocks: [{ kind: "paragraph", runs: [{ text: "bad\u0001text" }] }], warnings: [] });
    expect(removedCharacters).toBe(1);
    const back = await readDocx({ name: "x.docx", bytes });
    expect(modelToText(back.model)).toBe("badtext");
  });

  it("rejects non-DOCX content, empty files and renamed files", async () => {
    await expect(readDocx({ name: "a.docx", bytes: new Uint8Array() })).rejects.toMatchObject({ code: "empty" });
    await expect(readDocx({ name: "a.docx", bytes: strToU8("%PDF-1.7 hello") })).rejects.toThrow(/not a Word document.*PDF document/);
    const plainZip = zipSync({ "hello.txt": strToU8("hi") });
    await expect(readDocx({ name: "a.docx", bytes: plainZip })).rejects.toBeInstanceOf(ConversionError);
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    await expect(readDocx({ name: "old.doc", bytes: ole })).rejects.toThrow(/legacy Office file/);
  });

  it("rejects a corrupt DOCX with a clear error", async () => {
    const { bytes } = await modelToDocx(SAMPLE);
    const truncated = bytes.slice(0, Math.floor(bytes.length / 2));
    await expect(readDocx({ name: "broken.docx", bytes: truncated })).rejects.toBeInstanceOf(ConversionError);
  });

  it("reports and ignores macros", async () => {
    const { bytes } = await modelToDocx(SAMPLE);
    const { unzipSync } = await import("fflate");
    const files = unzipSync(bytes);
    files["word/vbaProject.bin"] = strToU8("Sub AutoOpen(): Shell \"calc\": End Sub");
    const res = await readDocx({ name: "macro.docm", bytes: zipSync(files) });
    expect(res.hasMacros).toBe(true);
    expect(res.model.warnings[0]).toMatch(/macros.*never run/);
  });
});

describe("HTML to model (hostile content)", () => {
  it("never keeps scripts, event handlers, javascript: links or SVG images", () => {
    const html = `<p onclick="alert(1)">Hi <a href="javascript:alert(1)">bad</a> <a href="https://ok.test">good</a><script>alert(1)</script></p>
      <img src="data:image/svg+xml;base64,PHN2Zy8+" alt="x"><img src="https://evil.test/track.png">`;
    const model = htmlToModel(html);
    expect(model.blocks).toHaveLength(1);
    const p = model.blocks[0]!;
    expect(p.kind).toBe("paragraph");
    if (p.kind !== "paragraph") return;
    expect(p.runs.find((r) => r.text.includes("bad"))?.link).toBeUndefined();
    expect(p.runs.find((r) => r.text.includes("good"))?.link).toBe("https://ok.test");
    expect(model.warnings[0]).toMatch(/2 images.*left out/);
  });

  it("merges runs with identical formatting", () => {
    expect(mergeRuns([{ text: "a" }, { text: "b" }, { text: "c", bold: true }])).toEqual([{ text: "ab" }, { text: "c", bold: true }]);
  });
});

describe("image headers", () => {
  it("reads PNG, GIF and JPEG sizes and rejects junk", () => {
    expect(imageSize(PNG_2x3, "image/png")).toEqual({ width: 2, height: 3 });
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 5, 0, 7, 0]);
    expect(imageSize(gif, "image/gif")).toEqual({ width: 5, height: 7 });
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x09, 0x00, 0x0a, 0, 0, 0]);
    expect(imageSize(jpeg, "image/jpeg")).toEqual({ width: 10, height: 9 });
    expect(imageSize(new Uint8Array([1, 2, 3]), "image/jpeg")).toBeNull();
  });
});

describe("TXT to model", () => {
  it("keeps every line, Unicode and blank-line paragraphs", () => {
    const model = textToModel("Title line\r\nsecond line\n\nNew para — ünïcødé 😀", { markdownLite: false });
    expect(modelToText(model)).toBe("Title line\nsecond line\n\nNew para — ünïcødé 😀");
  });
  it("optionally reads # headings and - bullets", () => {
    const model = textToModel("# Heading\n- one\n- two\n1. first\nplain", { markdownLite: true });
    expect(model.blocks.map((b) => b.kind)).toEqual(["heading", "list", "list", "paragraph"]);
  });
});
