/**
 * Boot-page E2E spec (AC1 + AC8 — Playwright T-5 layer)
 *
 * Verifies against the running Vite dev server (webServer in playwright.config.ts):
 *   1. The boot page marker "Hello Sponge" is visible in the viewport.
 *   2. The shadcn Button ("Launch demo") is visible.
 *   3. A Tailwind 4 utility is actually applied — proves CSS-first wiring is
 *      live end-to-end (not just compiled but injected).
 *
 * Strategy for #3: the outer wrapper div carries `min-h-screen` which Tailwind 4
 * maps to `min-height: 100vh`. We assert the computed min-height is NOT the
 * browser default ("0px") to confirm utilities resolve at runtime.
 */

import { test, expect } from "@playwright/test";

test.describe("Boot page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/__boot");
  });

  test('marker text "Hello Sponge" is visible', async ({ page }) => {
    await expect(page.getByText("Hello Sponge")).toBeVisible();
  });

  test('shadcn Button "Launch demo" is visible', async ({ page }) => {
    await expect(page.getByRole("button", { name: "Launch demo" })).toBeVisible();
  });

  test("Tailwind 4 utility min-h-screen is applied (AC8 end-to-end)", async ({
    page,
  }) => {
    // The outer div in App.tsx carries `min-h-screen`.
    // Tailwind 4 CSS-first wiring resolves this to `min-height: 100vh`.
    // If Tailwind is NOT wired the computed value would be "0px" (initial).
    const outerDiv = page.locator("div.min-h-screen").first();
    const minHeight = await outerDiv.evaluate(
      (el) => window.getComputedStyle(el).minHeight,
    );
    // 100vh resolves to the viewport height in pixels (never "0px" or "none")
    expect(minHeight).not.toBe("0px");
    expect(minHeight).not.toBe("none");
    expect(minHeight).not.toBe("");
  });
});
