import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config — M1 boot-page E2E tests.
 *
 * `pnpm run test:e2e` resolves to `playwright test --project=demo`.
 * The "demo" project uses desktop Chromium (headless).
 *
 * webServer: starts `pnpm run dev` (Vite default port 5173).
 * In CI the server is always fresh; locally we reuse an existing instance
 * to speed up iteration (`reuseExistingServer: !process.env.CI`).
 */
export default defineConfig({
  testDir: "e2e",

  // Fail fast on CI; keep retries locally for flake tolerance
  retries: process.env.CI ? 1 : 0,

  // Single worker keeps the webServer shared cleanly
  workers: 1,

  reporter: [["list"], ["html", { open: "never" }]],

  use: {
    baseURL: "http://localhost:5173",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },

  webServer: {
    command: "pnpm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },

  projects: [
    {
      name: "demo",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
