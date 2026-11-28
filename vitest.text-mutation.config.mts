import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/*
 * Mutation runs for the Case Converter workspace, case conversion and the
 * Text Compare engine (see stryker.text-tools.config.json). Domain tests only,
 * in plain Node, so each mutant runs in seconds.
 */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/unit/case-converter.test.ts", "tests/unit/text-diff.test.ts", "tests/unit/text-transformations.test.ts"],
    maxWorkers: 1,
  },
});
