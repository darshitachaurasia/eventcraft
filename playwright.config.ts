import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { localDatabaseUrl } from "./backend/prisma/local-target";

const frontend = "http://127.0.0.1:5174";
const backend = "http://127.0.0.1:3100";
const database = localDatabaseUrl("test", process.env.TEST_DATABASE_URL);

export default defineConfig({
  testDir: "./frontend/test",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: {
    baseURL: frontend,
    reducedMotion: "reduce",
    trace: "retain-on-failure",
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
      command: "node --env-file-if-exists=backend/.env backend/src/server.ts",
      url: `${backend}/api/health`,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: database,
        JWT_SECRET: randomBytes(32).toString("hex"),
        HOST: "127.0.0.1",
        PORT: "3100",
      },
    },
    {
      command: "npm run dev -w frontend -- --port 5174",
      url: frontend,
      reuseExistingServer: false,
      env: { API_PROXY_TARGET: backend },
    },
  ],
});
