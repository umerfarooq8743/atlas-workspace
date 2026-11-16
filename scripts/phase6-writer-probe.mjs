import { chromium, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const page = await browser.newPage();
const states = [];
const body = page.getByRole("textbox", { name: "Document text" });
async function record(step) {
  states.push(await page.evaluate((step) => {
    const el = document.querySelector('[aria-label="Document text"]');
    const s = window.getSelection();
    return { step, html: el?.innerHTML, active: document.activeElement?.getAttribute("aria-label"), selection: { text: s?.toString(), anchor: s?.anchorOffset, focus: s?.focusOffset, node: s?.anchorNode?.textContent } };
  }, step));
}
try {
  await page.goto("http://localhost:4180/writer/");
  await page.getByRole("button", { name: "New document" }).first().click();
  await body.waitFor(); await body.click();
  await page.keyboard.type("Visit our site for the cat report.");
  await page.keyboard.press("Shift+Home");
  await page.getByRole("button", { name: "Insert link" }).click();
  await page.getByLabel("Address").fill("example.com");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(body).toBeFocused(); await record("link-applied");
  await page.keyboard.press("End"); await record("end");
  await page.keyboard.press("Enter"); await record("enter");
  await page.getByRole("button", { name: "Insert table", exact: true }).click(); await record("table-dialog");
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await expect(body).toBeFocused(); await record("table-inserted");
} finally { await writeFile("reports/phase6/writer-probe.json", JSON.stringify(states, null, 2)); await browser.close(); }
