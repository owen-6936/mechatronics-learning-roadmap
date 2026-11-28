import fs from "node:fs";
import { defineConfig } from "@playwright/test";

const localChrome = "/usr/bin/google-chrome";
const useLocalChrome = !process.env.CI && fs.existsSync(localChrome);

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:5174",
    trace: "retain-on-failure",
    ...(useLocalChrome
      ? { launchOptions: { executablePath: localChrome } }
      : {}),
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        browserName: "chromium",
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-chromium",
      use: {
        browserName: "chromium",
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  webServer: [
    {
      command:
        "pnpm --filter @mechatronics/api exec tsx src/db/seed.ts && pnpm --filter @mechatronics/api exec tsx src/server.ts",
      cwd: "../..",
      url: "http://127.0.0.1:4010/api/health",
      reuseExistingServer: false,
      timeout: 45_000,
      env: {
        NODE_ENV: "test",
        PORT: "4010",
        HOST: "127.0.0.1",
        CORS_ORIGIN: "http://127.0.0.1:5174",
        MONGODB_URI:
          process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_e2e",
        MONGODB_DB_NAME: "mechatronics_e2e",
        JWT_SECRET: "e2e-test-jwt-secret-at-least-32-chars",
        APP_PASSWORD: "e2e-bench-password",
        AI_PROVIDER: "deterministic",
      },
    },
    {
      command:
        "pnpm --filter @mechatronics/web exec vite --host 127.0.0.1 --port 5174 --strictPort --bypass-lock",
      cwd: "../..",
      url: "http://127.0.0.1:5174",
      reuseExistingServer: false,
      timeout: 45_000,
      env: {
        VITE_DEV_API_TARGET: "http://127.0.0.1:4010",
      },
    },
  ],
});
