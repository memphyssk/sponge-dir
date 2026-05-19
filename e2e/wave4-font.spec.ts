/**
 * wave4-font.spec.ts — AC-B1 brand-font regression test (Wave-4 B-5, hardened B-6;
 * re-targeted Satoshi → Geist Mono on the 2026-05-19 spon.ge brand alignment)
 *
 * Permanent regression guard ensuring the Geist Mono brand typeface actually loads:
 *
 *   1. document.fonts.ready + document.fonts.check() per used weight
 *      (400/500/600/700) — proves real font binary is loaded, not just that the
 *      CSS variable is set. The 600 check also guards finding #1 regression
 *      (variable-font wght-axis fix). (Replaces the hollow computed-fontFamily
 *      check that matched even when every woff2 404'd — finding #3.)
 *
 *   2. Each vendored woff2 asset responds HTTP 200 AND is a real woff2 file:
 *      content-type must be font/woff2 | application/octet-stream |
 *      application/font-woff2, OR the first 4 bytes are the wOF2 magic
 *      `0x77 0x4F 0x46 0x32`. An HTML body (Vite SPA fallback) is rejected.
 *      (Fixes finding #4 — Vite SPA fallback returns index.html @ HTTP 200.)
 *
 *   3. Console-error listener registered ONCE before navigation (no per-route
 *      re-add handler leak — finding #5). ADDITIONALLY a page.on("requestfailed")
 *      listener tracks failed requests so a 404'd woff2 that surfaces as a
 *      network failure (not a console.error) is caught. A response check also
 *      verifies no woff2 request resolves to a non-200 or HTML response.
 *      (Fixes finding #5 — broken woff2 could 404-as-requestfailed with zero
 *      captured console.error messages, causing a false-green test.)
 */

import { expect, test } from "@playwright/test";

// The vendored Geist Mono variable woff2 (public/fonts/, served by Vite) —
// the Sponge brand typeface (spon.ge). ONE variable file registered with
// font-weight: 100 900 in the @font-face rule covers the full axis, so all
// four scene weights (400/500/600/700) resolve from this single asset
// (same single-variable-rule pattern as the prior Satoshi-Variable; replaces
// it on the 2026-05-19 brand alignment).
const FONT_ASSETS = ["/fonts/GeistMono-Variable.woff2"];

// The four CSS font-weight values used across scenes (Geist Mono variable
// answers every value across its 100–900 axis).
const FONT_WEIGHTS_USED = ["400", "500", "600", "700"] as const;

/**
 * wOF2 magic bytes: `wOF2` == 0x77 0x4F 0x46 0x32
 * A response whose first 4 bytes match this is definitely a woff2 binary.
 */
const WOFF2_MAGIC = [0x77, 0x4f, 0x46, 0x32] as const;

/** Allowed content-type values for a woff2 font response. */
const WOFF2_CONTENT_TYPES = new Set([
  "font/woff2",
  "application/octet-stream",
  "application/font-woff2",
]);

/**
 * Returns true if the response looks like a genuine woff2 file:
 *   - content-type is in WOFF2_CONTENT_TYPES, OR
 *   - first 4 bytes of the body are the wOF2 magic bytes.
 * Rejects an HTML body (Vite SPA fallback).
 */
async function isRealWoff2(
  body: Buffer,
  contentType: string,
): Promise<{ ok: boolean; reason: string }> {
  const ct = contentType.toLowerCase().split(";")[0].trim();

  // Reject HTML (Vite SPA fallback always starts with <!doctype or <html)
  const bodyStart = body.slice(0, 15).toString("utf8").toLowerCase();
  if (bodyStart.startsWith("<!doctype") || bodyStart.startsWith("<html")) {
    return { ok: false, reason: `response body is HTML (SPA fallback), content-type: ${ct}` };
  }

  // Accept recognised content-type
  if (WOFF2_CONTENT_TYPES.has(ct)) {
    return { ok: true, reason: `content-type: ${ct}` };
  }

  // Accept wOF2 magic bytes
  if (
    body.length >= 4 &&
    body[0] === WOFF2_MAGIC[0] &&
    body[1] === WOFF2_MAGIC[1] &&
    body[2] === WOFF2_MAGIC[2] &&
    body[3] === WOFF2_MAGIC[3]
  ) {
    return { ok: true, reason: `wOF2 magic bytes present (content-type was: ${ct})` };
  }

  return {
    ok: false,
    reason: `unexpected content-type "${ct}" and no wOF2 magic bytes (first 4 bytes: ${Array.from(body.slice(0, 4))
      .map((b) => `0x${b.toString(16).padStart(2, "0")}`)
      .join(" ")})`,
  };
}

test.describe("AC-B1 — Geist Mono brand font actually loads", () => {
  // -------------------------------------------------------------------------
  // Test 1 — document.fonts.ready + document.fonts.check() per used weight
  // (Finding #3 fix: replaces hollow computed-fontFamily check)
  // -------------------------------------------------------------------------
  test("document.fonts.check() confirms Geist Mono loaded for each used weight (400/500/600/700)", async ({
    page,
  }) => {
    // Register console-error + pageerror listeners ONCE before navigation (#5 fix)
    const fontErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          text.toLowerCase().includes("font") ||
          text.toLowerCase().includes("woff") ||
          text.toLowerCase().includes("satoshi")
        ) {
          fontErrors.push(`console.error: ${text}`);
        }
      }
    });
    page.on("pageerror", (err) => {
      fontErrors.push(`pageerror: ${err.message}`);
    });

    // Track any woff2 request failures (#5 requestfailed fix)
    const failedFontRequests: string[] = [];
    page.on("requestfailed", (req) => {
      if (req.url().includes(".woff2")) {
        failedFontRequests.push(
          `requestfailed: ${req.url()} — ${req.failure()?.errorText ?? "unknown error"}`,
        );
      }
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Wait for fonts subsystem to finish loading, THEN check each weight
    await page.evaluate(() => document.fonts.ready);

    for (const weight of FONT_WEIGHTS_USED) {
      const fontSpec = `${weight} 16px "Geist Mono"`;
      const isLoaded = await page.evaluate(
        (spec: string) => document.fonts.check(spec),
        fontSpec,
      );
      expect(
        isLoaded,
        `AC-B1 FAIL: document.fonts.check('${fontSpec}') returned false — ` +
          `Geist Mono weight ${weight} did not load. ` +
          (weight === "600"
            ? "This may indicate finding #1 (variable-font wght-axis) is unresolved — " +
              "correct true-fail: do NOT weaken the assertion. "
            : "") +
          "Ensure woff2 files exist in public/fonts/ and @font-face rules cover this weight.",
      ).toBe(true);
    }

    // No font-related console errors
    expect(
      fontErrors,
      `AC-B1 FAIL: Font-related console errors encountered:\n${fontErrors.join("\n")}`,
    ).toHaveLength(0);

    // No woff2 request failures
    expect(
      failedFontRequests,
      `AC-B1 FAIL: One or more woff2 font requests failed:\n${failedFontRequests.join("\n")}`,
    ).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // Test 2 — woff2 asset check: HTTP 200 + real woff2 body (not SPA fallback)
  // (Finding #4 fix: Vite SPA fallback returns index.html @ HTTP 200)
  // -------------------------------------------------------------------------
  test("all Satoshi woff2 assets: HTTP 200 + real woff2 binary (not SPA HTML fallback)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    for (const assetPath of FONT_ASSETS) {
      const response = await page.request.get(assetPath);

      // Must be HTTP 200
      expect(
        response.status(),
        `AC-B1 FAIL: Font asset ${assetPath} returned HTTP ${response.status()} — expected 200. ` +
          "The woff2 file may be missing from public/fonts/ or mispathed.",
      ).toBe(200);

      // Must be a real woff2 binary, not an HTML SPA-fallback response
      const body = await response.body();
      const contentType = response.headers()["content-type"] ?? "";
      const { ok, reason } = await isRealWoff2(body, contentType);

      expect(
        ok,
        `AC-B1 FAIL: Font asset ${assetPath} is not a real woff2 file: ${reason}. ` +
          "Vite's SPA fallback returns index.html for unknown paths — ensure the woff2 " +
          "file is present in public/fonts/ so Vite serves it directly.",
      ).toBe(true);
    }
  });

  // -------------------------------------------------------------------------
  // Test 3 — no font-related console errors on integration routes
  // (Finding #5 fix: console listener registered once, no per-iteration re-add;
  // requestfailed listener added for woff2 failures that bypass console.error)
  // -------------------------------------------------------------------------
  test("no font-related errors or failed woff2 requests on integration routes", async ({
    page,
  }) => {
    const routes = ["/portfolio", "/integrations/crm", "/integrations/email"];
    const allErrors: string[] = [];
    const allFailedFontRequests: string[] = [];

    // Register ALL listeners ONCE before any navigation (#5: no per-route re-add)
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          text.toLowerCase().includes("font") ||
          text.toLowerCase().includes("woff") ||
          text.toLowerCase().includes("satoshi")
        ) {
          allErrors.push(`console.error: ${text}`);
        }
      }
    });
    page.on("pageerror", (err) => {
      allErrors.push(`pageerror: ${err.message}`);
    });

    // requestfailed listener for woff2 (#5 fix: woff2 404 surfaces as requestfailed)
    page.on("requestfailed", (req) => {
      if (req.url().includes(".woff2")) {
        allFailedFontRequests.push(
          `[requestfailed] ${req.url()} — ${req.failure()?.errorText ?? "unknown error"}`,
        );
      }
    });

    // Catch woff2 responses that return a real error status.
    // HTTP 304 (Not Modified / cached) is valid and MUST be allowed — the browser
    // reuses the cached binary from the first successful request. Only 4xx/5xx are failures.
    page.on("response", async (resp) => {
      if (resp.url().includes(".woff2")) {
        const status = resp.status();
        if (status !== 200 && status !== 304) {
          allFailedFontRequests.push(
            `[non-200 response] ${resp.url()} — HTTP ${status}`,
          );
        }
      }
    });

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
    }

    expect(
      allErrors,
      `AC-B1 FAIL: Font-related console errors found across routes:\n${allErrors.join("\n")}`,
    ).toHaveLength(0);

    expect(
      allFailedFontRequests,
      `AC-B1 FAIL: woff2 font requests failed or returned non-200 across routes:\n${allFailedFontRequests.join("\n")}`,
    ).toHaveLength(0);
  });
});
