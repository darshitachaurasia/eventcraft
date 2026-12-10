import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./frontend/test",
  testMatch: "**/*.e2e.ts",
  use: { baseURL: "http://127.0.0.1:5173" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev:frontend",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: !process.env.CI,
  },
});
