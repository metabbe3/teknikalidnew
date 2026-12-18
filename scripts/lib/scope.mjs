// Single definition of what counts as production code for T-002 (coverage + complexity use the same scope).
// Coverage: vitest.config.ts imports COVERAGE_INCLUDE / COVERAGE_EXCLUDE.
// Complexity: scripts/complexity-report.mjs runs lizard over SCOPE_TARGETS.
// Excluded everywhere: generated code, Prisma client, e2e, config files, type declarations, the tests themselves.

export const SCOPE_TARGETS = ["src/app", "src/components", "src/lib", "src/domains", "src/hooks", "src/worker", "src/proxy.ts", "scripts"];

export const COVERAGE_INCLUDE = [
  "src/app/**/*.{ts,tsx}",
  "src/components/**/*.{ts,tsx}",
  "src/lib/**/*.{ts,tsx}",
  "src/domains/**/*.{ts,tsx}",
  "src/hooks/**/*.{ts,tsx}",
  "src/worker/**/*.{ts,tsx}",
  "src/proxy.ts",
  "scripts/**/*.{ts,tsx}",
];

export const COVERAGE_EXCLUDE = [
  "src/generated/**",
  "src/types/**",
  "src/config/**",
  "**/*.d.ts",
  "**/__tests__/**",
  "**/*.test.*",
  "scripts/selftest/**",
  "scripts/selftest-*.ts",
  "scripts/selftest-*.tsx",
  "scripts/tmp/**",
];

// Complexity excludes the same test files (lizard has no glob negation, so they are filtered after parsing).
export const COMPLEXITY_EXCLUDE_PATTERNS = [
  /\.test\.tsx?$/,
  /\/__tests__\//,
  /\/selftest(-|\/)/,
  /\.d\.ts$/,
  /^src\/generated\//,
  /^src\/types\//,
  /^src\/config\//,
];
