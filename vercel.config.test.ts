/**
 * vercel.config.test.ts — contract tests for vercel.json (AC-6.5-1, obs-1539).
 *
 * Wave-14 S8 (B-5). Declarative config surface; no live Vercel runtime.
 *
 * Test inventory:
 *
 * CSP header contract (AC-6.5-1):
 *   V-1. CSP header is present in the headers array (source "/demos/(.*)").
 *   V-2. CSP value contains "default-src 'self'".
 *   V-3. CSP value does NOT contain "unsafe-eval".
 *   V-4. CSP value does NOT contain "unsafe-inline".
 *   V-5. CSP value contains "script-src 'self'".
 *   V-6. CSP value contains "style-src 'self'".
 *   V-7. CSP value contains "font-src 'self'".
 *   V-8. CSP value contains "img-src 'self'".
 *   V-9. CSP value contains "connect-src 'self'".
 *
 * obs-1539 rewrite ordering (obs-1539 binding; B-6 machine-asserted gate):
 *   R-1. /demos/:slug/config.json passthrough rewrite exists.
 *   R-2. /demos/:slug/data/:file passthrough rewrite exists.
 *   R-3. /demos/:slug/config.json passthrough is ORDERED BEFORE the catch-all "/(.*)" rewrite.
 *   R-4. /demos/:slug/data/:file passthrough is ORDERED BEFORE the catch-all "/(.*)" rewrite.
 *   R-5. The catch-all "/(.*)" -> "/index.html" SPA fallback rewrite is present (AC-6.2-3).
 *
 * S7-matcher ⇄ S8-rewrite consistency (obs-1539):
 *   R-6. The set of data-path sources in vercel.json rewrites is consistent with S7
 *        GATED_PATHS data-path entries (/demos/:slug/config.json, /demos/:slug/data/:file).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// GATED_PATHS from S7 middleware.ts (source of truth for matcher ⇄ rewrite consistency).
// These are the data-path entries that S8 rewrites MUST match exactly.
// ---------------------------------------------------------------------------
const S7_DATA_PATHS = ["/demos/:slug/config.json", "/demos/:slug/data/:file"] as const;

// ---------------------------------------------------------------------------
// Load vercel.json (repo root)
// ---------------------------------------------------------------------------

interface VercelRewrite {
  source: string;
  destination: string;
}

interface VercelHeader {
  key: string;
  value: string;
}

interface VercelHeaderRule {
  source: string;
  headers: VercelHeader[];
}

interface VercelConfig {
  version: number;
  rewrites: VercelRewrite[];
  headers: VercelHeaderRule[];
}

const vercelConfigPath = resolve(__dirname, "vercel.json");
const vercelConfig: VercelConfig = JSON.parse(
  readFileSync(vercelConfigPath, "utf-8"),
) as VercelConfig;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function findCspHeader(): string | undefined {
  for (const rule of vercelConfig.headers) {
    for (const header of rule.headers) {
      if (header.key === "Content-Security-Policy") {
        return header.value;
      }
    }
  }
  return undefined;
}

function findRewriteIndex(source: string): number {
  return vercelConfig.rewrites.findIndex((r) => r.source === source);
}

// ---------------------------------------------------------------------------
// CSP header contract (AC-6.5-1)
// ---------------------------------------------------------------------------

describe("vercel.json CSP header (AC-6.5-1)", () => {
  it("V-1: CSP header is present in the headers array", () => {
    const csp = findCspHeader();
    expect(
      csp,
      "Content-Security-Policy header must be present in vercel.json headers",
    ).toBeDefined();
  });

  it("V-2: CSP value contains default-src 'self'", () => {
    const csp = findCspHeader();
    expect(csp).toContain("default-src 'self'");
  });

  it("V-3: CSP value does NOT contain unsafe-eval (hard security constraint)", () => {
    const csp = findCspHeader();
    expect(csp).not.toContain("unsafe-eval");
  });

  it("V-4: CSP value does NOT contain unsafe-inline (not required by the Vite production build)", () => {
    const csp = findCspHeader();
    expect(csp).not.toContain("unsafe-inline");
  });

  it("V-5: CSP value contains script-src 'self' (same-origin module script /assets/index-*.js)", () => {
    const csp = findCspHeader();
    expect(csp).toContain("script-src 'self'");
  });

  it("V-6: CSP value contains style-src 'self' (linked same-origin stylesheet /assets/index-*.css)", () => {
    const csp = findCspHeader();
    expect(csp).toContain("style-src 'self'");
  });

  it("V-7: CSP value contains font-src 'self' (same-origin Satoshi fonts /fonts/*.woff2)", () => {
    const csp = findCspHeader();
    expect(csp).toContain("font-src 'self'");
  });

  it("V-8: CSP value contains img-src 'self' (same-origin favicon.svg; no external images)", () => {
    const csp = findCspHeader();
    expect(csp).toContain("img-src 'self'");
  });

  it("V-9: CSP value contains connect-src 'self' (hosting-glue same-origin fetch for /demos/:slug/*)", () => {
    const csp = findCspHeader();
    expect(csp).toContain("connect-src 'self'");
  });
});

// ---------------------------------------------------------------------------
// obs-1539 rewrite ordering contract (obs-1539 binding; machine-asserted)
// ---------------------------------------------------------------------------

describe("vercel.json rewrite ordering (obs-1539)", () => {
  const catchAllSource = "/(.*)";

  it("R-1: /demos/:slug/config.json passthrough rewrite exists", () => {
    const idx = findRewriteIndex("/demos/:slug/config.json");
    expect(idx, "/demos/:slug/config.json rewrite must be present").toBeGreaterThanOrEqual(0);
  });

  it("R-2: /demos/:slug/data/:file passthrough rewrite exists", () => {
    const idx = findRewriteIndex("/demos/:slug/data/:file");
    expect(idx, "/demos/:slug/data/:file rewrite must be present").toBeGreaterThanOrEqual(0);
  });

  it("R-3: /demos/:slug/config.json passthrough is ORDERED BEFORE the catch-all (obs-1539)", () => {
    const configJsonIdx = findRewriteIndex("/demos/:slug/config.json");
    const catchAllIdx = findRewriteIndex(catchAllSource);
    expect(configJsonIdx, "/demos/:slug/config.json rewrite missing").toBeGreaterThanOrEqual(0);
    expect(catchAllIdx, "catch-all rewrite missing").toBeGreaterThanOrEqual(0);
    expect(
      configJsonIdx,
      `/demos/:slug/config.json passthrough (index ${configJsonIdx}) must be BEFORE catch-all (index ${catchAllIdx})`,
    ).toBeLessThan(catchAllIdx);
  });

  it("R-4: /demos/:slug/data/:file passthrough is ORDERED BEFORE the catch-all (obs-1539)", () => {
    const dataFileIdx = findRewriteIndex("/demos/:slug/data/:file");
    const catchAllIdx = findRewriteIndex(catchAllSource);
    expect(dataFileIdx, "/demos/:slug/data/:file rewrite missing").toBeGreaterThanOrEqual(0);
    expect(catchAllIdx, "catch-all rewrite missing").toBeGreaterThanOrEqual(0);
    expect(
      dataFileIdx,
      `/demos/:slug/data/:file passthrough (index ${dataFileIdx}) must be BEFORE catch-all (index ${catchAllIdx})`,
    ).toBeLessThan(catchAllIdx);
  });

  it("R-5: catch-all '/(.*)'→'/index.html' SPA fallback rewrite is present (AC-6.2-3)", () => {
    const catchAll = vercelConfig.rewrites.find(
      (r) => r.source === catchAllSource && r.destination === "/index.html",
    );
    expect(catchAll, "'/(.*)'→'/index.html' SPA fallback rewrite must be present").toBeDefined();
  });

  it("R-7: /api/telemetry passthrough rewrite exists (obs-1539-class, wave-15 S6)", () => {
    const idx = findRewriteIndex("/api/telemetry");
    expect(idx, "/api/telemetry passthrough rewrite must be present").toBeGreaterThanOrEqual(0);
  });

  it("R-8: /api/telemetry passthrough is ORDERED BEFORE the catch-all (obs-1539-class, wave-15 S6)", () => {
    const telemetryIdx = findRewriteIndex("/api/telemetry");
    const catchAllIdx = findRewriteIndex(catchAllSource);
    expect(telemetryIdx, "/api/telemetry rewrite missing").toBeGreaterThanOrEqual(0);
    expect(catchAllIdx, "catch-all rewrite missing").toBeGreaterThanOrEqual(0);
    expect(
      telemetryIdx,
      `/api/telemetry passthrough (index ${telemetryIdx}) must be BEFORE catch-all (index ${catchAllIdx}) — without this, Vercel rewrites the POST to index.html and the Edge fn never runs`,
    ).toBeLessThan(catchAllIdx);
  });
});

// ---------------------------------------------------------------------------
// S7-matcher ⇄ S8-rewrite consistency (obs-1539)
// ---------------------------------------------------------------------------

describe("S7 matcher ⇄ S8 rewrite consistency (obs-1539)", () => {
  it("R-6: vercel.json passthrough sources match the S7 GATED_PATHS data-path entries exactly", () => {
    for (const gatedPath of S7_DATA_PATHS) {
      const idx = findRewriteIndex(gatedPath);
      expect(
        idx,
        `S7 GATED_PATH "${gatedPath}" must have a corresponding passthrough rewrite in vercel.json`,
      ).toBeGreaterThanOrEqual(0);
    }

    // Assert no extra data-path rewrites beyond what S7 declares
    const dataPaths = vercelConfig.rewrites
      .map((r) => r.source)
      .filter((s) => s.startsWith("/demos/") && s !== "/(.*)");
    const s7Set = new Set<string>(S7_DATA_PATHS);
    for (const source of dataPaths) {
      expect(
        s7Set.has(source),
        `vercel.json rewrite source "${source}" is not in S7 GATED_PATHS — scope mismatch`,
      ).toBe(true);
    }
  });
});
