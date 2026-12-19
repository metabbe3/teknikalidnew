import { configDefaults, defineConfig } from "vitest/config";
import path from "node:path";
import { COVERAGE_EXCLUDE, COVERAGE_INCLUDE } from "./scripts/lib/scope.mjs";

// Unit tests + coverage for production code (T-002). The scope (what counts as production code)
// is defined once in scripts/lib/scope.mjs and shared with the complexity report.
// Run: npm test            (tests only)
//      npm run coverage    (tests + coverage/: text-summary, json-summary, json, lcov; istanbul counts
//                           lines, statements, branches and functions for every in-scope file)
//      npm run coverage:report  (per-area table from coverage/coverage-summary.json)
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["tests/**/*.test.{ts,tsx}", "src/**/*.test.{ts,tsx}"],
    // tests/verify are node:test suites (the verify CLI); npm test runs them with tsx --test, vitest does not collect them
    exclude: [...configDefaults.exclude, "tests/verify/**"],
    environment: "node",
    testTimeout: 30_000,
    coverage: {
      provider: "istanbul",
      enabled: false,
      include: COVERAGE_INCLUDE,
      exclude: COVERAGE_EXCLUDE,
      reporter: ["text-summary", "json-summary", "json", "lcov"],
      reportsDirectory: "coverage",
    },
  },
});
