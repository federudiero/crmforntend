import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "marketingPerformance.visual.spec.js",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-artifacts/marketing/results",
  use: { baseURL: "http://127.0.0.1:5277", trace: "off", video: "off", screenshot: "off" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
});
