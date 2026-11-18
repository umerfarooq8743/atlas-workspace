import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/* Mutation runs for Invoice Studio and Card Studio domain logic (see stryker.studios.config.json). */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "jsdom", include: ["tests/unit/invoices.test.ts", "tests/unit/cards.test.ts"], maxWorkers: 1 },
});
