import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/*
 * Mutation runs for Invoice, Card, Certificate, Menu and editor-selection
 * domain logic (see stryker.studios.config.json). Domain tests only, in
 * plain Node, so each mutant runs in seconds.
 */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/unit/invoices.test.ts", "tests/unit/studios-domain.test.ts", "tests/unit/selection.test.ts", "tests/unit/design-studios.test.ts"],
    maxWorkers: 1,
  },
});
