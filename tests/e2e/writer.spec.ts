import fs from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import mammoth from "mammoth";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { strToU8, unzipSync, zipSync } from "fflate";

/*
 * Writer, end to end against the production build. Exports are downloaded
 * and reopened with independent parsers.
 */

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAVBQEDHGxMBwAAAABJRU5ErkJggg==", "base64");

const body = (page: Page) => page.getByRole("textbox", { name: "Document text" });

function fixture(testInfo: TestInfo, name: string, content: string | Uint8Array) {
  const file = testInfo.outputPath(name);
  fs.writeFileSync(file, content);
  return file;
}

async function newDocument(page: Page) {
  await page.goto("/writer/");
  await page.getByRole("button", { name: "New document" }).first().click();
  await page.waitForURL(/\/writer\/\?id=/);
  await expect(body(page)).toBeVisible();
  await body(page).click();
}

async function saved(page: Page) {
  await expect(page.getByRole("status").filter({ hasText: /Saved/ }).first()).toBeVisible({ timeout: 10_000 });
}

async function download(page: Page, item: string) {
  await page.getByRole("button", { name: "Export" }).click();
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: item }).click()]);
  return { name: d.suggestedFilename(), path: (await d.path())! };
}

async function pdfText(path: string) {
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(path)) }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) pages.push((await (await doc.getPage(i)).getTextContent()).items.map((it) => ("str" in it ? it.str : "")).join(" "));
  return pages;
}

async function docxFixture(): Promise<Uint8Array> {
  const d = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Imported Plan")] }),
          new Paragraph({ children: [new TextRun("Owner: "), new TextRun({ text: "Zoë Ångström", bold: true })] }),
          new Paragraph({ bullet: { level: 0 }, children: [new TextRun("Design")] }),
          new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Phase")] }), new TableCell({ children: [new Paragraph("Weeks")] })] }), new TableRow({ children: [new TableCell({ children: [new Paragraph("Alpha")] }), new TableCell({ children: [new Paragraph("3")] })] })] }),
        ],
      },
    ],
  });
  const files = unzipSync(new Uint8Array(await Packer.toBuffer(d)));
  files["word/comments.xml"] = strToU8("<w:comments/>");
  return zipSync(files);
}

test.describe("Writer", () => {
  test("write and format text with the toolbar and shortcuts", async ({ page }) => {
    await newDocument(page);
    await page.keyboard.type("Quarterly Report");
    await page.getByLabel("Paragraph style").selectOption("h1");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Revenue grew ");
    await page.keyboard.press("Control+b");
    await page.keyboard.type("18%");
    await page.keyboard.press("Control+b");
    await page.keyboard.type(" this year.");
    await page.keyboard.press("Enter");
    await page.keyboard.type("- First point");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Second point");
    await expect(body(page).locator("h1")).toHaveText("Quarterly Report");
    await expect(body(page).locator("strong")).toHaveText("18%");
    await expect(body(page).locator("ul li")).toHaveCount(2);
    await expect(page.getByText(/^\d+ words$/)).toHaveText("11 words");
    await page.keyboard.press("Control+z");
    await expect(body(page)).not.toContainText("Second point");
    await page.keyboard.press("Control+y");
    await expect(body(page)).toContainText("Second point");
  });

  test("tables, images, links and find & replace", async ({ page }, testInfo) => {
    await newDocument(page);
    await page.keyboard.type("Visit our site for the cat report.");
    await page.keyboard.press("Shift+Home");
    await page.getByRole("button", { name: "Insert link" }).click();
    await page.getByLabel("Address").fill("javascript:alert(1)");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /blocked for safety/ })).toBeVisible();
    await page.getByLabel("Address").fill("example.com");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(body(page).locator('a[href="https://example.com/"]')).toBeVisible();
    await expect(body(page)).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.getSelection()?.isCollapsed)).toBe(true);
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(body(page)).toContainText("Visit our site for the cat report.");
    await page.getByRole("button", { name: "Insert table" }).click();
    await page.getByRole("button", { name: "Insert" }).click();
    await expect(body(page)).toBeFocused();
    await expect(body(page)).toContainText("Visit our site for the cat report.");
    await page.keyboard.type("Region");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Units");
    await page.getByRole("button", { name: "Row below" }).click();
    await expect(body(page).locator("table tr")).toHaveCount(4);
    await page.getByRole("button", { name: "Column right" }).click();
    await expect(body(page).locator("table tr").first().locator("th, td")).toHaveCount(4);
    // Put the cursor after the text (clicking the link alone would select it, and an image replaces a selection).
    await body(page).locator("p").first().click();
    await page.keyboard.press("End");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Insert image" }).click()]);
    await chooser.setFiles(fixture(testInfo, "red.png", PNG));
    await expect(body(page).locator('img[src^="data:image/png"]')).toBeVisible();
    await expect(body(page)).toContainText("Visit our site for the cat report.");
    const [bad] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Insert image" }).click()]);
    await bad.setFiles(fixture(testInfo, "evil.png", "<svg onload=alert(1)></svg>"));
    await expect(page.getByText(/isn't a PNG, JPEG, GIF or WebP image/)).toBeVisible();
    await page.keyboard.press("Control+f");
    await page.getByRole("textbox", { name: "Find" }).fill("cat");
    await expect(page.getByText("0 of 1")).toBeVisible();
    await page.getByLabel("Replace with").fill("dog");
    await page.getByRole("button", { name: "Replace all" }).click();
    await expect(body(page)).toContainText("dog report");
  });

  test("autosave survives reload; documents appear in My Documents", async ({ page }) => {
    await newDocument(page);
    await page.getByLabel("Document name").fill("Board memo");
    await body(page).click();
    await page.keyboard.type("Confidential notes for the board.");
    await expect(page.getByRole("status").filter({ hasText: /Unsaved|Saving/ })).toHaveCount(0, { timeout: 10_000 });
    await saved(page);
    await page.reload();
    await expect(page.getByLabel("Document name")).toHaveValue("Board memo");
    await expect(body(page)).toContainText("Confidential notes for the board.");
    await page.goto("/documents/");
    await expect(page.getByText("Board memo")).toBeVisible();
    await expect(page.getByText(/5 words/)).toBeVisible();
  });

  test("exports real DOCX, PDF and text with page setup, header and page numbers", async ({ page }) => {
    await newDocument(page);
    await page.getByLabel("Document name").fill("Export test");
    await body(page).click();
    await page.keyboard.type("Report Title");
    await page.getByLabel("Paragraph style").selectOption("h1");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Zoë writes Привет.");
    await page.keyboard.press("Control+Enter");
    await page.keyboard.type("Second page text");
    await page.getByRole("button", { name: "Page setup" }).click();
    const panel = page.getByRole("complementary", { name: "Page setup" });
    await panel.getByLabel("Orientation").selectOption("landscape");
    await panel.getByLabel("Header text").fill("Atlas Inc.");
    await panel.getByRole("switch", { name: "Show page numbers" }).click();
    await expect(page.getByLabel("Footer preview")).toContainText("Page 1 of N");

    const docx = await download(page, "Word document (.docx)");
    expect(docx.name).toBe("Export_test.docx");
    const html = (await mammoth.convertToHtml({ path: docx.path })).value;
    expect(html).toContain("<h1>Report Title</h1>");
    expect(html).toContain("Zoë writes Привет.");
    const files = unzipSync(new Uint8Array(fs.readFileSync(docx.path)));
    expect(new TextDecoder().decode(files["word/document.xml"]!)).toMatch(/w:orient="landscape"/);
    expect(Object.keys(files).some((k) => /header\d+\.xml/.test(k) && new TextDecoder().decode(files[k]!).includes("Atlas Inc."))).toBe(true);

    const pdf = await download(page, "PDF");
    const pages = await pdfText(pdf.path);
    expect(pages).toHaveLength(2);
    expect(pages[0]).toContain("Report Title");
    expect(pages[0]).toContain("Привет");
    expect(pages[0]).toContain("Atlas Inc.");
    expect(pages[0]).toContain("Page 1 of 2");
    expect(pages[1]).toContain("Second page text");

    const txt = await download(page, "Plain text (.txt)");
    expect(fs.readFileSync(txt.path, "utf8")).toContain("Zoë writes Привет.");
  });

  test("imports a Word file with an honest report, and rejects bad files", async ({ page }, testInfo) => {
    await page.goto("/writer/");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import Word or text" }).click()]);
    await chooser.setFiles(fixture(testInfo, "plan.docx", await docxFixture()));
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Comments are not imported");
    await dialog.getByRole("button", { name: "Open as new document" }).click();
    await page.waitForURL(/\/writer\/\?id=/);
    await expect(body(page).locator("h1")).toHaveText("Imported Plan");
    await expect(body(page).locator("strong")).toHaveText("Zoë Ångström");
    await expect(body(page).locator("table td").filter({ hasText: "Alpha" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Page setup" })).toContainText("Import report");

    await page.goto("/writer/");
    const [chooser2] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import Word or text" }).click()]);
    await chooser2.setFiles(fixture(testInfo, "fake.docx", "this is not a word file"));
    await expect(page.getByText(/not a Word document/).first()).toBeVisible();
  });

  test("keyboard-only editing and the shortcuts help", async ({ page }) => {
    await newDocument(page);
    await page.keyboard.press("Control+Alt+2");
    await page.keyboard.type("Section");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Control+Shift+7");
    await page.keyboard.type("one");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.type("nested");
    await expect(body(page).locator("h2")).toHaveText("Section");
    await expect(body(page).locator("ol ol li")).toHaveText("nested");
    await page.keyboard.press("Control+/");
    await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
    await page.keyboard.press("Escape");
    // Tab from the toolbar reaches controls, each with a label.
    await page.getByRole("button", { name: "Undo" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveAccessibleName(/.+/);
  });
});

test.describe("Writer on small screens", () => {
  for (const width of [375, 768]) {
    test(`usable at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await newDocument(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await page.keyboard.type("Typing on a small screen");
      await expect(body(page)).toContainText("Typing on a small screen");
      if (width < 768) {
        await expect(page.getByRole("button", { name: "Align centre" })).toBeHidden();
        await page.getByRole("button", { name: "More tools" }).click();
        await expect(page.getByRole("button", { name: "Align centre" })).toBeVisible();
      }
      const after = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(after).toBeLessThanOrEqual(1);
    });
  }
});
