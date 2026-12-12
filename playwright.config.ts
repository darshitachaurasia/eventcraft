import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { localDatabaseUrl } from "./backend/prisma/local-target";

const frontendPort = 45174;
const backendPort = 43100;
const frontend = `http://127.0.0.1:${frontendPort}`;
const backend = `http://127.0.0.1:${backendPort}`;
const database = localDatabaseUrl("test", process.env.TEST_DATABASE_URL);

const production = process.env.E2E_PRODUCTION === "1";

export default defineConfig({
  testDir: "./frontend/test",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  reporter: [
    ["list"],
    ["junit", { outputFile: "test-results/playwright.xml" }],
    ["html", { open: "never" }],
  ],
  use: {
    baseURL: frontend,
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.PLAYWRIGHT_CHANNEL,
      },
    },
  ],
  webServer: [
    {
      command: production
        ? "npm run start:backend"
        : "node --env-file-if-exists=backend/.env backend/src/server.ts",
      url: `${backend}/api/health`,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: database,
        JWT_SECRET: randomBytes(32).toString("hex"),
        HOST: "127.0.0.1",
        PORT: String(backendPort),
      },
    },
    {
      command: production
        ? `npm run preview -w frontend -- --port ${frontendPort}`
        : `npm run dev -w frontend -- --port ${frontendPort}`,
      url: frontend,
      reuseExistingServer: false,
      env: { API_PROXY_TARGET: backend },
    },
  ],
});
