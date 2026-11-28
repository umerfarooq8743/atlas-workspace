import { expect, test } from "@playwright/test";
import { seed } from "./fixtures";

test("homepage intro skips with Escape and stays dismissed for the session", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const clockStart = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: clockStart });
  await page.clock.pauseAt(new Date(clockStart.getTime() + 60000));
  await page.goto("/");
  await page.clock.runFor(100);
  await expect(page.getByRole("dialog", { name: "Toolnest" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.clock.runFor(100);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One workspace for everything you make.");
});

test("reduced motion bypasses the intro", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("toolnest.home-intro.seen"))).toBeNull();
});

test("intro does not appear on workspace routes", async ({ page }) => {
  await page.goto("/dashboard/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Workspace overview" })).toContainText("Saved documents");
});

for (const width of [320, 768, 1440, 1920]) {
  for (const theme of ["light", "dark"] as const) {
    test(`premium layouts fit ${width}px in ${theme} mode`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((theme) => {
        localStorage.setItem("atlas:preferences:v1", JSON.stringify({ theme, reduceMotion: true }));
      }, theme);
      for (const route of ["/", "/dashboard/", "/tools/", "/resume/", "/settings/"]) {
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), route).toBe(true);
        if ((width === 320 || width === 1440) && (route === "/" || route === "/dashboard/")) {
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: `reports/ui/${route === "/" ? "homepage" : "dashboard"}-${theme}-${width}.png` });
        }
      }
    });
  }
}

test("sidebar collapse persists and keeps navigation accessible", async ({ page }) => {
  await page.goto("/dashboard/");
  const sidebar = page.getByRole("complementary", { name: "Workspace sidebar" });
  await sidebar.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");
  await expect(sidebar.getByRole("link", { name: "Writer", exact: true })).toBeVisible();
  await page.reload();
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");
  await sidebar.getByRole("button", { name: "Expand sidebar", exact: true }).click();
  await expect(sidebar).toHaveAttribute("data-collapsed", "false");
  await sidebar.getByRole("button", { name: "Explore tools", exact: true }).click();
  await sidebar.getByRole("link", { name: /JSON & Data/ }).click();
  await expect(page).toHaveURL(/\/tools\/json\/$/);
  await expect(sidebar.getByRole("button", { name: "Search workspace", exact: true })).toHaveCount(0);
  await expect(sidebar.getByText("Your personal workspace", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
});

test("intro covers the page before delayed hydration and never opens late", async ({ page }) => {
  // Keep the independent auto-dismiss timer from expiring while screenshots
  // or delayed hydration run slowly. Duration behavior has separate tests.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("dialog", { name: "Toolnest", exact: true })).toBeVisible();
  await expect(page.locator("[data-home-intro-target]").first()).toBeHidden();
  await page.screenshot({ path: "reports/ui/toolnest-intro.png" });
  await page.getByRole("button", { name: /Skip intro/ }).click();
  await page.clock.resume();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Toolnest", exact: true })).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("dialog", { name: "Toolnest", exact: true })).toHaveCount(0);
});

test("Toolnest branding and SEO metadata are consistent", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page).toHaveTitle(/^Toolnest:/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "Toolnest");
  await expect(page.locator('meta[name="application-name"]')).toHaveAttribute("content", "Toolnest");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.name).toBe("Toolnest");
  expect(manifest.short_name).toBe("Toolnest");
  expect(manifest.background_color).toBe("#0f121c");
  expect(manifest.theme_color).toBe("#0f121c");
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(schemas.join(" ")).toContain('"name":"Toolnest"');
  await expect(page.getByRole("banner").getByRole("link", { name: "Toolnest home" })).toBeVisible();
});

test("first homepage visit from the workspace shows the intro once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const clockStart = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: clockStart });
  await page.clock.pauseAt(new Date(clockStart.getTime() + 60000));
  await page.goto("/dashboard/");
  await page.getByRole("complementary", { name: "Workspace sidebar" }).getByRole("link", { name: "Toolnest home", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Toolnest", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("dark is the default and a single click switches themes without a menu", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme", exact: true }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("intro remains visible for the longer duration before revealing content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const clockStart = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: clockStart });
  await page.clock.pauseAt(new Date(clockStart.getTime() + 60000));
  await page.goto("/");
  await page.clock.runFor(3000);
  await expect(page.getByRole("dialog", { name: "Toolnest", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeHidden();
  await page.clock.runFor(600);
  await expect(page.getByRole("dialog", { name: "Toolnest", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("no painted homepage frame appears before the first splash", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const trace = { sawSplash: false, flashedBeforeSplash: false };
    (window as unknown as { introPaintTrace: typeof trace }).introPaintTrace = trace;
    const start = Date.now();
    const sample = () => {
      const dialog = document.getElementById("toolnest-home-intro") as HTMLDialogElement | null;
      const hero = document.querySelector(".home-hero");
      if (dialog?.open && getComputedStyle(dialog).visibility === "visible") trace.sawSplash = true;
      if (hero && !trace.sawSplash && getComputedStyle(hero).visibility === "visible" && hero.getBoundingClientRect().height > 0) trace.flashedBeforeSplash = true;
      if (Date.now() - start < 6000) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const trace = await page.evaluate(() => (window as unknown as { introPaintTrace: { sawSplash: boolean; flashedBeforeSplash: boolean } }).introPaintTrace);
  expect(trace).toEqual({ sawSplash: true, flashedBeforeSplash: false });
});

test("server boot scripts work before hydration on every route without page errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  for (const route of ["/", "/dashboard/", "/tools/", "/settings/"]) {
    await page.goto(route);
    await expect(page.locator("html")).not.toHaveAttribute("data-intro-boot", "pending");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("dashboard continues a real saved document and reports its actual count", async ({ page }) => {
  await seed(page, "notes", [{ id: "dashboard-real-note", kind: "note", schemaVersion: 1, title: "Project brief", content: "A real saved note for dashboard verification.", createdAt: Date.now(), updatedAt: Date.now() }]);
  await page.goto("/dashboard/");
  const latest = page.locator(".dashboard-continue");
  await expect(latest).toContainText("Project brief");
  await expect(latest).toContainText("Continue editing");
  await expect(page.getByRole("region", { name: "Workspace overview" }).getByRole("link", { name: /Saved documents/ })).toContainText("1");
  await latest.click();
  await expect(page).toHaveURL(/notes\/\?id=dashboard-real-note/);
});
