import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./",
  timeout: 60000,
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    // e2e verify beacon: UA headless di-drop bot-filter server (by design).
    // Override UA = simulasi visitor nyata; anonId tetap qa- (charter §7).
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
