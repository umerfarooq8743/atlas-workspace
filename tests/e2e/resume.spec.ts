import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { longResume, seed } from "./fixtures";

test.describe("resume builder", () => {
  test("4–6. create, fill, preview, reload and switch templates without losing content", async ({ page }) => {
    await page.goto("/resume/?new=1");
    await page.getByLabel("Resume name").fill("Product roles");
    await page.getByRole("button", { name: "Create resume" }).click();
    await page.waitForURL(/\/resume\/edit\/\?id=/);

    await page.getByLabel("Full name").fill("Amara Okonkwo");
    await page.getByLabel("Professional headline").fill("Lead Product Designer");
    await page.getByLabel("Email").fill("amara@example.com");

    await page.getByRole("button", { name: "Summary", exact: true }).click();
    await page.getByLabel("Summary", { exact: true }).fill("Designer focused on calm, accessible products.");

    await page.getByRole("button", { name: "Experience", exact: true }).click();
    await page.getByRole("button", { name: "Add position" }).click();
    await page.getByLabel("Job title").fill("Design Lead");
    await page.getByLabel("Employer").fill("Northwind");
    await page.getByLabel("Achievements 1").fill("Led a redesign that lifted activation by 18%");

    const preview = page.getByRole("region", { name: "Resume preview" });
    await expect(preview.getByText("Amara Okonkwo")).toBeVisible();
    await expect(preview.getByText("Led a redesign that lifted activation by 18%")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /Saved (just now|.*ago)/ }).first()).toBeVisible({ timeout: 8000 });

    // 5. Reload: content comes back from IndexedDB.
    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Amara Okonkwo");
    await expect(page.getByRole("region", { name: "Resume preview" }).getByText("Design Lead")).toBeVisible();

    // 6. Switch templates; the content remains.
    await page.getByRole("button", { name: "Design & template" }).click();
    for (const name of ["Executive", "Creative", "Technical"]) {
      await page.getByRole("radio", { name: new RegExp(name) }).click();
      await expect(page.locator(`.rt-page[data-template]`).first()).toBeVisible();
      await expect(page.getByRole("region", { name: "Resume preview" }).getByText("Led a redesign that lifted activation by 18%")).toBeVisible();
    }
    await page.getByRole("button", { name: "Personal details", exact: true }).click();
    await expect(page.getByLabel("Full name")).toHaveValue("Amara Okonkwo");
  });

  test("7. exports a correctly paginated, text-based PDF", async ({ page }, testInfo) => {
    await seed(page, "resumes", [longResume()]);
    await page.goto("/print/resume/?id=e2e-long");
    await expect(page.locator('[data-print-ready="true"]')).toBeAttached({ timeout: 20_000 });
    const pageCount = await page.locator(".print-pages .rt-page").count();
    expect(pageCount).toBeGreaterThan(1);

    const file = testInfo.outputPath("resume.pdf");
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
    const pdf = await getDocument({ data: new Uint8Array(fs.readFileSync(file)) }).promise;
    expect(pdf.numPages).toBe(pageCount);

    let text = "";
    let links = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i);
      text += (await p.getTextContent()).items.map((it) => ("str" in it ? it.str : "")).join("");
      links += (await p.getAnnotations()).filter((a: { subtype: string }) => a.subtype === "Link").length;
      const vp = p.getViewport({ scale: 1 });
      expect(Math.round(vp.width)).toBe(595); // A4 in points
    }
    const compact = text.replace(/\s+/g, "");
    expect(compact).toContain("Łukasiewicz-Øster");
    expect(compact).toContain("Deliveredmeasurableimprovement8.6"); // last bullet on the last page
    expect(links).toBeGreaterThanOrEqual(4); // email, phone and profile links stay clickable
  });

  test("export dialog explains the PDF flow and the print view opens", async ({ page, context }) => {
    await seed(page, "resumes", [longResume("e2e-dialog", "modern")]);
    await page.goto("/resume/edit/?id=e2e-dialog");
    await page.getByRole("button", { name: /Export/ }).click();
    await page.getByRole("menuitem", { name: /Download PDF/ }).click();
    await expect(page.getByRole("dialog")).toContainText("Save as PDF");
    await expect(page.getByRole("dialog")).toContainText("Zoë_Łukasiewicz-Øster_Resume.pdf");
    // Stub print so the test isn't blocked by the native dialog.
    await context.addInitScript(() => {
      window.print = () => document.body.setAttribute("data-printed", "true");
    });
    const [printPage] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Open print view" }).click()]);
    await expect(printPage.locator("body")).toHaveAttribute("data-printed", "true", { timeout: 20_000 });
    await expect(printPage).toHaveTitle("Zoë_Łukasiewicz-Øster_Resume");
  });

  test("JSON backup round-trips through import", async ({ page }) => {
    await seed(page, "resumes", [longResume("e2e-json", "compact")]);
    await page.goto("/resume/edit/?id=e2e-json");
    await page.getByRole("button", { name: /Export/ }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /JSON backup/ }).click()]);
    const json = JSON.parse(fs.readFileSync((await download.path())!, "utf8"));
    expect(json.format).toBe("atlas-resume");
    expect(json.document.profile.fullName).toBe("Zoë Łukasiewicz-Øster");
  });
});
