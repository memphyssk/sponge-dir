/**
 * rehearsal.config.ts
 *
 * Playwright config for the M5-W2 presenter dress-rehearsal capture harness.
 *
 * Design:
 * - testDir: "e2e/rehearsal" (consistent with ALL other Playwright specs in this
 *   repo which live under e2e/; vitest excludes e2e/** so vitest never collects
 *   this spec).
 * - NO webServer block: the rehearsal spec manages per-customer demo dev-server
 *   processes programmatically via Node child_process (each customer requires a
 *   distinct VITE_DEMO_CUSTOMER env var — a single webServer block cannot serve
 *   all 3). The spec boots, captures, and kills each server in turn, reusing the
 *   same browser context across all 3 customers (always-on rule 5: never
 *   browser_close mid-sweep).
 * - Single worker (sequential sweep — one persistent MCP/browser session).
 * - Screenshots saved to e2e/rehearsal/baselines/<slug>/<scene>.png.
 *
 * Run: pnpm exec playwright test --config=e2e/rehearsal/rehearsal.config.ts
 */
import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";

// testDir must be absolute — this config lives in e2e/rehearsal/, so we
// walk up two levels to the repo root, then point at the spec directory.
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, "../..");

export default defineConfig({
  testDir: resolve(REPO_ROOT, "e2e/rehearsal"),

  // Sequential: one browser context for the full 3-customer sweep
  workers: 1,
  retries: 0,

  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report/rehearsal" }],
  ],

  use: {
    headless: true,
    screenshot: "on",
    trace: "retain-on-failure",
  },

  projects: [
    {
      name: "rehearsal",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
