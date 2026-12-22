import { defineConfig } from "@playwright/test";

const url = "http://localhost:3100";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  use: { baseURL: url, channel: "chrome" },
  webServer: {
    command: "npm run start -- --port 3100",
    url,
    reuseExistingServer: false,
  },
});
