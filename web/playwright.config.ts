import { defineConfig } from "@playwright/test";

// LIVE_URL runs the tests against a published site instead of the local build.
const live = process.env.LIVE_URL;
const url = live ?? "http://localhost:3100";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  use: { baseURL: url, channel: "chrome" },
  webServer: live
    ? undefined
    : {
        command: "npm run start -- --port 3100",
        url,
        reuseExistingServer: false,
      },
});
