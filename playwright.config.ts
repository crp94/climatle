import { defineConfig, devices } from "@playwright/test";

const url = process.env.E2E_URL ?? "http://localhost:4104";

export default defineConfig({
  testDir: "e2e",
  workers: 2,
  fullyParallel: true,
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 740 } } },
  ],
  webServer: process.env.E2E_URL ? undefined : { command: "npm run start -- -p 4104", url, reuseExistingServer: true },
});
