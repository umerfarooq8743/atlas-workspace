import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

/* Narrow test run used by Stryker mutation testing (see stryker.config.json). */
export default defineConfig({
  plugins: [react()],
  // Resolve from the working directory: Stryker runs tests inside a sandbox copy,
  // and import.meta.url would point back at the original sources.
  resolve: { alias: { "@": path.resolve(process.cwd(), "src") } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    css: false,
    testTimeout: 30_000,
    include: ["tests/unit/generators-calculators.test.ts", "tests/unit/parsers.test.ts", "tests/unit/pdf-and-registries.test.ts", "tests/unit/notepad.test.ts"],
  },
});
