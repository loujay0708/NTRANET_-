import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 35_000,
  expect: {
    timeout: 7_000,
  },
  use: {
    baseURL: "http://127.0.0.1:3456",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 920 },
      },
    },
  ],
  webServer: {
    command: "npx next dev -H 127.0.0.1 -p 3456",
    url: "http://127.0.0.1:3456/login",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
