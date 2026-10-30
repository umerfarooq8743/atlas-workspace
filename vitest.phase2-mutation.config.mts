import path from "node:path";
import { defineConfig } from "vitest/config";
// Temporary: scoped Stryker run for Phase 2 (deleted after the run).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(process.cwd(), "src") } },
  test: { environment: "node", include: ["tests/unit/convert-sheets-security.test.ts"], testNamePattern: "ZIP safety|file detection", testTimeout: 30000 },
});
