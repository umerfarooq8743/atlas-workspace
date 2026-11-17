import { expect, test } from "@playwright/test";

for (const width of [320, 1440]) {
  for (const theme of ["dark", "light"] as const) {
    test(`card decoration stays behind content at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((theme) => {
        localStorage.setItem("atlas:preferences:v1", JSON.stringify({ theme, reduceMotion: true }));
      }, theme);
      for (const route of ["/", "/dashboard/"]) {
        await page.goto(route);
        const decorations = page.locator("[data-decorative-icon]");
        // Dashboard includes the Intelligence quick start; home retains six product areas.
        await expect(decorations).toHaveCount(route === "/" ? 6 : 7);
        const geometry = await decorations.evaluateAll((nodes) => nodes.map((node) => {
          const style = getComputedStyle(node);
          const card = node.closest("a")!;
          const tile = card.querySelector(".icon-tile")!;
          return {
            position: style.position,
            opacity: Number(style.opacity),
            width: parseFloat(style.width),
            pointerEvents: style.pointerEvents,
            cardPosition: getComputedStyle(card).position,
            clipping: getComputedStyle(card).overflow,
            tileOffset: tile.getBoundingClientRect().top - card.getBoundingClientRect().top,
          };
        }));
        for (const icon of geometry) {
          expect(icon.position).toBe("absolute");
          expect(icon.opacity).toBeLessThan(0.1);
          expect(icon.width).toBe(96);
          expect(icon.pointerEvents).toBe("none");
          expect(icon.cardPosition).toBe("relative");
          expect(icon.clipping).toBe("hidden");
          expect(icon.tileOffset).toBeLessThan(26);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        if (width === 1440) await page.screenshot({ path: `reports/ui/icon-fix-${route === "/" ? "home" : "dashboard"}-${theme}.png` });
      }
    });
  }
}
