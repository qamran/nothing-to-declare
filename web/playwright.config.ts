import { defineConfig } from "@playwright/test";

const url = "http://localhost:3100";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  use: { baseURL: url, channel: "chrome" },
  webServer: [
    {
      command: "npm run start -- --port 3100",
      url,
      reuseExistingServer: false,
      env: { API_URL: "http://127.0.0.1:3101" },
    },
    {
      // The real live API with a scripted model, so no test needs a key.
      command: "uv run uvicorn scripted_site:app --app-dir tests --port 3101 --log-level warning",
      cwd: "../api",
      url: "http://127.0.0.1:3101/api/health",
      reuseExistingServer: false,
      env: { PYTHONPATH: "." },
    },
  ],
});
