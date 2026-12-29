import { defineConfig, devices } from "@playwright/test";

const port = 3020;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: {
    command: `bun dev --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      // Tests must never touch a real database: without a URL the app uses an in-memory one
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      NEXT_PUBLIC_APP_URL: baseURL,
      BILLING_MODE: process.env.BILLING_MODE ?? "mock",
      CRON_SECRET: process.env.CRON_SECRET ?? "e2e-cron-secret",
      BILLING_RECONCILE_TOKEN: process.env.BILLING_RECONCILE_TOKEN ?? "e2e-ops-token",
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
