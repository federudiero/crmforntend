import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "chatbotManagement.visual.spec.js",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-artifacts/chatbot/results",
  use: {
    baseURL: "http://127.0.0.1:5275",
    trace: "off",
    video: "off",
    screenshot: "off",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "tablet", use: { ...devices["iPad Pro 11"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  webServer: {
    command: "npx vite tests/chatbot-preview --config tests/chatbot-preview/vite.config.js --host 127.0.0.1 --port 5275 --strictPort",
    url: "http://127.0.0.1:5275",
    reuseExistingServer: true,
  },
});
