import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(process.cwd(), "src") } },
  test: { environment: "node", include: ["tests/unit/file-tools.test.ts", "tests/unit/csv-export-safety.test.ts"], maxWorkers: 1 },
});
