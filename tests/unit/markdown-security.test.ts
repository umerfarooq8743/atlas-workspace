import { describe, expect, it } from "vitest";
import { renderMarkdown } from "@/lib/markdown";

describe("private Markdown rendering", () => {
  it("removes scripts, event handlers, CSS and automatic remote assets", async () => {
    const html = await renderMarkdown('<script>alert(1)</script><img src="https://example.invalid/a" onerror="alert(1)" alt="blocked image"><span style="background:url(https://example.invalid/b)">text</span><video src="https://example.invalid/c"></video>');
    const root = document.createElement("div"); root.innerHTML = html;
    expect(root.querySelector("script,img,video,[onerror],[style]")).toBeNull();
    expect(root.textContent).toContain("blocked image");
    expect(html).not.toContain("example.invalid");
  });
  it("keeps explicit web links and embedded raster images", async () => {
    const html = await renderMarkdown('[Site](https://example.com)\n\n![local](data:image/png;base64,iVBORw0KGgo=)\n\n![svg](data:image/svg+xml;base64,PHN2Zy8+)');
    const root = document.createElement("div"); root.innerHTML = html;
    expect(root.querySelector("a")?.getAttribute("href")).toBe("https://example.com");
    expect(root.querySelectorAll("img")).toHaveLength(1);
    expect(root.querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/png/);
  });
  it("preserves GFM checkboxes while disabling interaction", async () => {
    const html = await renderMarkdown("- [x] Done\n- [ ] Pending");
    const root = document.createElement("div"); root.innerHTML = html;
    expect(root.querySelectorAll("input:disabled")).toHaveLength(2);
    expect(root.querySelectorAll("input:checked")).toHaveLength(1);
  });
});
