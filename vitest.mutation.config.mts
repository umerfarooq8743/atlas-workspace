import path from "node:path";
import { defineConfig } from "vitest/config";

/*
 * Lightweight config for Stryker mutation testing: Node environment (no
 * jsdom) and only the pure-logic test files, so each mutant run is fast.
 * The alias resolves from the working directory because Stryker runs tests
 * inside a sandbox copy of the project.
 */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(process.cwd(), "src") } },
  test: {
    environment: "node",
    include: ["tests/unit/notepad.test.ts", "tests/unit/generators-calculators.test.ts"],
  },
});
