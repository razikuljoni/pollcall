import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      // Plain 360px viewport (no device emulation: combining a device preset
      // with an overridden viewport desyncs layout/visual viewport heights
      // and makes Playwright's hit-target check misfire).
      name: "mobile",
      use: { viewport: { width: 360, height: 800 } },
    },
  ],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120 * 1000,
  },
});
