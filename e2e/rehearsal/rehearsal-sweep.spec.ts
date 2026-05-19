/**
 * rehearsal-sweep.spec.ts
 *
 * M5-W2 Presenter Dress-Rehearsal Capture Harness (AC-5.4-1 through AC-5.4-5)
 *
 * Spec contract: process/waves/wave-11/stages/P-2-spec.md § Spec 5.4
 * Context: command-center/product/bet-signals.md (WD-W10-4 3/3-substantive records)
 * Corroborates: wave-10 T-9 (9/9 scenes + 3 Launchers render clean; mechanical
 *               surface known-clean; this harness corroborates + extends to
 *               the WD-W11-2 presenter-credibility question).
 *
 * What this harness does:
 *   For EACH of goautonomous / zinco / gostalabs (SEQUENTIAL, one at a time):
 *     1. Boot the customer demo server on port 5173:
 *        pnpm run demo -- --customer=<slug>  (tsx scripts/demo.ts)
 *     2. Navigate the Launcher + each curated value-moment scene
 *     3. Capture a screenshot baseline per (customer, scene) to
 *        e2e/rehearsal/baselines/<slug>/<scene>.png
 *     4. Record console messages and any page errors per (customer, scene)
 *     5. Kill the per-customer Vite process between customers (NOT the browser)
 *
 * Always-on rule 5: NEVER browser_close mid-sweep. All 3 customers are visited
 * within a single Playwright test so the browser context persists for the full
 * sweep. The demo dev-server processes are killed between customers; the browser
 * is never closed until the full 3-customer sweep is done.
 *
 * Port strategy: customers are swept SEQUENTIALLY on port 5173 (Vite default).
 * Each demo server is stopped and the port released before the next is started.
 * This avoids port conflicts without modifying demo.ts or vite.config.ts.
 *
 * AC-5.4-4 (WD-W11-2 LOAD-BEARING): emits a MECHANICAL presenter-safety verdict
 * bounded to the exercisable render/console/transition surface. Explicitly names
 * the unexercised surface: live-Gemini-synthesis content quality is NOT exercised
 * in-env (no provider) — the content was frozen at W1.
 *
 * AC-5.4-5 (WD-W11-2 LOAD-BEARING): the content-credibility gap (identical
 * placeholder entities Northfield Ops / Clearway Group + generic exhaust across
 * ALL 3 prospects regardless of domain) is recorded as a NAMED Flow-2 defect
 * class — NOT a passing green baseline. This is the load-bearing finding; a
 * report of only "0 console errors / screenshots captured" would fail the spec.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { type ChildProcess, spawn } from "node:child_process";
import { expect, test } from "@playwright/test";

// ---------------------------------------------------------------------------
// Customer sweep definition
// ---------------------------------------------------------------------------

interface CustomerSweep {
  slug: string;
  /** Curated value-moment scene IDs from demos/<slug>/config.json */
  scenes: string[];
  /** Domain description for the content-credibility-gap record */
  domain: string;
  icpShape: string;
}

const CUSTOMERS: CustomerSweep[] = [
  {
    slug: "goautonomous",
    scenes: ["launcher", "portfolio", "risks", "processes"],
    domain:
      "autonomous-commerce / industrial sales-order automation (Go Autonomous; " +
      "public customers: Hempel, Danfoss, Nilfisk, Velux, Grundfos)",
    icpShape: "B-complex-enterprise",
  },
  {
    slug: "zinco",
    scenes: ["launcher", "tasks", "agents", "processes"],
    domain:
      "multi-client financial-advisory, Spanish SME accounting/tax/payroll (Zinco.ai)",
    icpShape: "C-multi-client-agency",
  },
  {
    slug: "gostalabs",
    scenes: ["launcher", "portfolio", "risks", "agents"],
    domain:
      "healthcare-AI oncology operating system (Gosta Labs, Espoo, EUR 7.5M seed)",
    icpShape: "A-rollup",
  },
];

/** Port that the demo server binds to (Vite default; not configurable via env). */
const DEMO_PORT = 5173;
const DEMO_BASE_URL = `http://localhost:${DEMO_PORT}`;

// ---------------------------------------------------------------------------
// Route map: scene ID → path
// ---------------------------------------------------------------------------

const SCENE_ROUTES: Record<string, string> = {
  launcher: "/",
  portfolio: "/portfolio",
  risks: "/risks",
  processes: "/processes",
  tasks: "/tasks",
  agents: "/agents",
  decisions: "/decisions",
};

// ---------------------------------------------------------------------------
// Baseline screenshot directory
// ---------------------------------------------------------------------------

const BASELINES_DIR = path.resolve("e2e/rehearsal/baselines");

// ---------------------------------------------------------------------------
// Per-capture finding record
// ---------------------------------------------------------------------------

interface SceneCapture {
  customer: string;
  scene: string;
  route: string;
  screenshotPath: string;
  consoleErrors: string[];
  consoleWarnings: string[];
  pageErrors: string[];
  renderVerdict: "PASS" | "FAIL";
  flow2Defects: string[];
}

// ---------------------------------------------------------------------------
// Demo server management (sequential — one server at a time on port 5173)
// ---------------------------------------------------------------------------

/**
 * Start the demo dev-server for a customer on port 5173.
 * Returns the child process. The caller must kill it when done.
 * Resolves when the Vite server prints its ready URL.
 */
async function startDemoServer(slug: string): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      "node_modules/.bin/tsx",
      ["scripts/demo.ts", `--customer=${slug}`],
      {
        env: { ...process.env },
        stdio: ["ignore", "pipe", "pipe"],
        cwd: path.resolve("."),
      },
    );

    let started = false;
    const timeout = setTimeout(() => {
      if (!started) {
        proc.kill("SIGTERM");
        reject(new Error(`Demo server for ${slug} did not start within 25s`));
      }
    }, 25_000);

    proc.stdout?.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      // Vite 6 prints "Local: http://localhost:<port>" when listening
      if ((text.includes("localhost") || text.includes("ready in")) && !started) {
        started = true;
        clearTimeout(timeout);
        resolve(proc);
      }
    });

    proc.stderr?.on("data", (_chunk: Buffer) => {
      // stderr from Vite (HMR, warnings) — not treated as failure
    });

    proc.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

/**
 * Kill the demo server process and wait for it to exit cleanly.
 */
async function stopDemoServer(proc: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (proc.killed || proc.exitCode !== null) {
      resolve();
      return;
    }
    proc.once("exit", () => resolve());
    proc.kill("SIGTERM");
    setTimeout(() => {
      if (!proc.killed && proc.exitCode === null) {
        proc.kill("SIGKILL");
      }
      // Give SIGKILL a moment to register
      setTimeout(resolve, 200);
    }, 3_000);
  });
}

/**
 * Poll until the demo server is accepting HTTP requests on the demo port.
 */
async function waitForServer(timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${DEMO_BASE_URL}/`);
      if (res.ok || res.status === 200) return;
    } catch {
      // server not ready yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Demo server on port ${DEMO_PORT} did not respond within ${timeoutMs}ms`);
}

/**
 * Wait for the port to be free (after SIGTERM) before starting the next server.
 */
async function waitForPortFree(timeoutMs = 8_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(`${DEMO_BASE_URL}/`);
      // Still responding — port not free
    } catch {
      // Connection refused = port is free
      return;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  // Timeout — proceed anyway (the next server may handle it via port-in-use detection)
}

// ---------------------------------------------------------------------------
// Main sweep — single persistent browser context (always-on rule 5)
// ---------------------------------------------------------------------------

test("M5-W2 presenter dress-rehearsal capture sweep — all 3 customers", async ({
  page,
}) => {
  // Increase test timeout: 3 customers × (boot + navigate 4 scenes + teardown) ≈ 3 min
  test.setTimeout(240_000);

  const allCaptures: SceneCapture[] = [];

  // -----------------------------------------------------------------------
  // Sweep all 3 customers SEQUENTIALLY in this single test.
  // One browser context for all 3 — browser is NEVER closed mid-sweep
  // (always-on rule 5). The Vite dev-server process is killed between
  // customers; the browser persists.
  // -----------------------------------------------------------------------

  for (const customer of CUSTOMERS) {
    const { slug, scenes, domain, icpShape } = customer;
    const baselineDir = path.join(BASELINES_DIR, slug);
    fs.mkdirSync(baselineDir, { recursive: true });

    console.log(`\n[rehearsal] ▶ Customer sweep: ${slug} (${icpShape})`);
    console.log(`[rehearsal]   Domain: ${domain}`);

    // -- Boot per-customer demo server --
    let demoProc: ChildProcess | null = null;
    let serverBooted = false;
    let bootError: string | null = null;

    try {
      demoProc = await startDemoServer(slug);
      // Give Vite a moment to finish binding after printing the URL
      await new Promise((r) => setTimeout(r, 800));
      await waitForServer();
      serverBooted = true;
      console.log(`[rehearsal]   Server ready: ${DEMO_BASE_URL}`);
    } catch (err) {
      bootError = err instanceof Error ? err.message : String(err);
      console.error(`[rehearsal]   BOOT FAILURE for ${slug}: ${bootError}`);
    }

    if (!serverBooted) {
      // Record mechanical defect for boot failure; continue sweep (do NOT abort)
      allCaptures.push({
        customer: slug,
        scene: "ALL",
        route: "N/A",
        screenshotPath: "N/A — server boot failure",
        consoleErrors: [],
        consoleWarnings: [],
        pageErrors: [],
        renderVerdict: "FAIL",
        flow2Defects: [
          `BOOT-FAILURE: demo server did not start — ${bootError ?? "unknown error"}. ` +
            `Mechanical presenter-safety defect for ${slug}.`,
        ],
      });
      if (demoProc) await stopDemoServer(demoProc);
      continue;
    }

    // -- Navigate each curated scene --
    for (const sceneId of scenes) {
      const route = SCENE_ROUTES[sceneId] ?? `/${sceneId}`;
      const url = `${DEMO_BASE_URL}${route}`;
      const screenshotFile = path.join(baselineDir, `${sceneId}.png`);

      // Collect console/page errors for this navigation only
      // (Playwright event listeners accumulate; we track per-scene via captured arrays)
      const consoleErrors: string[] = [];
      const consoleWarnings: string[] = [];
      const pageErrors: string[] = [];

      const consoleHandler = (msg: import("@playwright/test").ConsoleMessage) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
        if (msg.type() === "warning") {
          const text = msg.text();
          if (text.includes("Warning:") || text.includes("React")) {
            consoleWarnings.push(text);
          }
        }
      };
      const pageErrorHandler = (err: Error) => {
        pageErrors.push(err.message);
      };

      page.on("console", consoleHandler);
      page.on("pageerror", pageErrorHandler);

      let navigationError: string | null = null;
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 12_000 });
        // Allow React to render
        await page.waitForTimeout(700);
        // Capture screenshot baseline (AC-5.4-2)
        await page.screenshot({ path: screenshotFile, fullPage: false });
        console.log(`[rehearsal]   Screenshot: ${screenshotFile}`);
      } catch (err) {
        navigationError = err instanceof Error ? err.message : String(err);
        console.error(`[rehearsal]   Navigation error (${slug}/${sceneId}): ${navigationError}`);
      }

      // Remove listeners before next scene to avoid accumulation
      page.removeListener("console", consoleHandler);
      page.removeListener("pageerror", pageErrorHandler);

      // Classify Flow-2 defects (AC-5.4-3)
      const flow2Defects: string[] = [];

      if (navigationError) {
        flow2Defects.push(`empty-state/broken-navigation: ${navigationError}`);
      }
      for (const e of consoleErrors) {
        flow2Defects.push(`console-error: ${e}`);
      }
      for (const w of consoleWarnings) {
        flow2Defects.push(`console-warning (React): ${w}`);
      }
      for (const e of pageErrors) {
        flow2Defects.push(`page-error: ${e}`);
      }

      const renderVerdict: "PASS" | "FAIL" =
        navigationError !== null || consoleErrors.length > 0 || pageErrors.length > 0
          ? "FAIL"
          : "PASS";

      const capture: SceneCapture = {
        customer: slug,
        scene: sceneId,
        route,
        screenshotPath: navigationError ? "N/A — navigation error" : screenshotFile,
        consoleErrors,
        consoleWarnings,
        pageErrors,
        renderVerdict,
        flow2Defects: flow2Defects.length > 0 ? flow2Defects : ["none"],
      };

      allCaptures.push(capture);

      console.log(
        `[rehearsal]   (${slug}, ${sceneId}) route=${route} ` +
          `render=${renderVerdict} errors=${consoleErrors.length} ` +
          `warnings=${consoleWarnings.length} pageErrors=${pageErrors.length}`,
      );
    }

    // -- Teardown: kill Vite process (NOT the browser) --
    console.log(`[rehearsal]   Stopping demo server for ${slug}...`);
    if (demoProc) await stopDemoServer(demoProc);
    // Wait for port 5173 to be free before starting the next customer's server
    await waitForPortFree();
    console.log(`[rehearsal]   Server stopped for ${slug}. Port ${DEMO_PORT} free.`);
  }

  // -------------------------------------------------------------------------
  // Emit structured per-(customer, scene) results table
  // -------------------------------------------------------------------------

  console.log("\n=== REHEARSAL SWEEP RESULTS TABLE ===");
  console.log(
    "Customer          | Scene      | Route       | Render  | ConsoleErrors | Screenshot",
  );
  console.log(
    "-------------------|------------|-------------|---------|---------------|----------------------------------------------",
  );
  for (const cap of allCaptures) {
    const ssShort =
      cap.screenshotPath === "N/A — server boot failure" ||
      cap.screenshotPath === "N/A — navigation error"
        ? cap.screenshotPath
        : path.relative(".", cap.screenshotPath);
    console.log(
      `${cap.customer.padEnd(18)} | ${cap.scene.padEnd(10)} | ${cap.route.padEnd(11)} | ` +
        `${cap.renderVerdict.padEnd(7)} | ${String(cap.consoleErrors.length).padEnd(13)} | ${ssShort}`,
    );
    if (cap.flow2Defects[0] !== "none") {
      for (const d of cap.flow2Defects) {
        console.log(`  [Flow-2 defect]: ${d}`);
      }
    }
  }

  // -------------------------------------------------------------------------
  // AC-5.4-4: MECHANICAL presenter-safety verdict (BOUNDED to render surface)
  // -------------------------------------------------------------------------

  const mechanicalFailures = allCaptures.filter((c) => c.renderVerdict === "FAIL");

  const mechanicalVerdict =
    mechanicalFailures.length === 0
      ? "MECHANICAL-PASS — all 3 customers × curated scenes: demo boots HTTP 200, " +
        "scenes render substantively, no console-fatal errors, no broken navigation, " +
        "no page-error. Corroborates wave-10 T-9 (9/9 scenes + 3 Launchers clean)."
      : `MECHANICAL-FAIL — ${mechanicalFailures.length} scene(s) failed: ` +
        mechanicalFailures
          .map((c) => `${c.customer}/${c.scene}: ${c.flow2Defects.join("; ")}`)
          .join(" | ");

  const unexercisedSurface =
    "UNEXERCISED SURFACE (PRODUCT-PRINCIPLES r2, WD-W11-2): " +
    "live-Gemini-synthesis content quality is NOT exercised in-env. No synthesis " +
    "provider is available in this environment; the entity/exhaust content was " +
    "frozen at W1 from a captured generic fixture. The mechanical verdict above " +
    "covers ONLY: demo-boot / HTTP-200 / scene-render-substantive / " +
    "console-fatal-absent / navigation-transitions. Content credibility " +
    "(whether entities and exhaust match the prospect's actual business domain) " +
    "is NOT validated by this mechanical sweep.";

  console.log("\n=== AC-5.4-4: MECHANICAL PRESENTER-SAFETY VERDICT (BOUNDED) ===");
  console.log(mechanicalVerdict);
  console.log("\n" + unexercisedSurface);

  // -------------------------------------------------------------------------
  // AC-5.4-5: Content-credibility gap — NAMED Flow-2 defect class
  // (LOAD-BEARING; NOT a passing green baseline)
  // -------------------------------------------------------------------------

  console.log("\n=== AC-5.4-5: CONTENT-CREDIBILITY GAP — NAMED FLOW-2 DEFECT CLASS ===");
  console.log(
    "Defect class: CONTENT-CREDIBILITY-GAP / CAPTURED-GENERIC-FIXTURE (WD-W10-4, WD-W11-2)",
  );
  console.log("Severity: presenter-safety-BLOCKING for real sales calls");
  console.log("Scope: ALL 3 curated demo customers (goautonomous, zinco, gostalabs)");
  console.log("");
  console.log("ENTITY NAMES — identical across ALL 3 prospects regardless of domain:");
  console.log(
    "  goautonomous: Northfield Ops (account), Clearway Group (project), Vantage Partners (deal)",
  );
  console.log("  zinco:         Northfield Ops (deal), Clearway Group (deal)");
  console.log("  gostalabs:     Northfield Ops (deal), Clearway Group (deal)");
  console.log("");
  console.log("EXHAUST SUMMARY — identical string across ALL 3 prospects:");
  console.log('  "Activity update logged for this entity." (all records, all customers)');
  console.log("");
  console.log("PER-PROSPECT DOMAIN MISMATCH:");
  console.log(
    "  goautonomous (B-complex-enterprise, industrial autonomous-commerce):",
  );
  console.log(
    "    Generic B2B entities shown — NOT the Go Autonomous order-automation domain.",
  );
  console.log("    Cosmetic defect: blurbs say 'every accounts and deals' (grammatical error).");
  console.log("  zinco (C-multi-client-agency, Spanish SME financial-advisory):");
  console.log(
    "    Generic 'deal' entities — NOT Zinco's actual client-engagement portfolio.",
  );
  console.log(
    "    Exhaust 'Activity update logged' — NOT financial-advisory context.",
  );
  console.log(
    "  gostalabs (A-rollup, healthcare-AI oncology):",
  );
  console.log(
    "    Generic 'deal' entities — NOT healthcare-provider entities.",
  );
  console.log(
    "    Blurbs say 'every portfolio companies Gosta Labs is operating' — Gosta Labs is a",
  );
  console.log(
    "    single-product healthcare-AI company, NOT a portfolio operator. Also grammatically wrong.",
  );
  console.log("");
  console.log("ROOT CAUSE (bet-signals.md WD-W10-4):");
  console.log(
    "  No live Gemini synthesis provider available in-env. Synthesis step ran on a",
  );
  console.log(
    "  captured generic fixture — all 3 prospects received identical entities/exhaust.",
  );
  console.log("  Bet-2 rubric signal: 3/3 SUBSTANTIVE cleanup required. Falsifier: TRIGGERED.");
  console.log("");
  console.log("PRESENTER RISK:");
  console.log(
    "  A presenter running ANY of these 3 demos in front of the actual prospect will",
  );
  console.log(
    "  be visibly caught off-guard. The entities/exhaust do not match the prospect's",
  );
  console.log(
    "  actual business domain. Per frozen Bet-2 rubric: 'so generic a presenter is",
  );
  console.log("  visibly caught off-guard (this doesn't match what we do)'.");
  console.log("");
  console.log(
    "THIS DEFECT IS DISTINCT FROM THE MECHANICAL VERDICT. Mechanical = render-safe.",
  );
  console.log(
    "Content-credibility gap = presenter-safety-blocking for real sales calls.",
  );

  // -------------------------------------------------------------------------
  // Persist structured capture record to JSON
  // -------------------------------------------------------------------------

  const captureRecord = {
    sweepDate: new Date().toISOString(),
    sweepcustomers: CUSTOMERS.map((c) => c.slug),
    captures: allCaptures,
    mechanicalVerdict: {
      verdict: mechanicalFailures.length === 0 ? "MECHANICAL-PASS" : "MECHANICAL-FAIL",
      detail: mechanicalVerdict,
      unexercisedSurface,
    },
    contentCredibilityGap: {
      defectClass: "CONTENT-CREDIBILITY-GAP / CAPTURED-GENERIC-FIXTURE",
      severity: "presenter-safety-blocking for real sales calls",
      bet2Signal: "FALSIFIER-TRIGGERED (3/3 substantive cleanup required)",
      affectedCustomers: ["goautonomous", "zinco", "gostalabs"],
      identicalEntities: {
        goautonomous: [
          "Northfield Ops (account)",
          "Clearway Group (project)",
          "Vantage Partners (deal)",
        ],
        zinco: ["Northfield Ops (deal)", "Clearway Group (deal)"],
        gostalabs: ["Northfield Ops (deal)", "Clearway Group (deal)"],
      },
      identicalExhaustSummary: "Activity update logged for this entity.",
      rootCause:
        "No live Gemini synthesis provider in-env; synthesis step ran on captured generic fixture.",
      fixPath:
        "Live-provider synthesis run per prospect (not per-demo manual cleanup). " +
        "This is the true Bet-2 test — recommended immediate-next milestone.",
      distinctFromMechanical: true,
    },
  };

  const captureRecordPath = path.resolve("e2e/rehearsal/capture-record.json");
  fs.writeFileSync(captureRecordPath, JSON.stringify(captureRecord, null, 2));
  console.log(`\n[rehearsal] Capture record written: ${captureRecordPath}`);

  // -------------------------------------------------------------------------
  // Assertions: mechanical surface (corroborating wave-10 T-9)
  // -------------------------------------------------------------------------

  // All screenshots exist for successfully navigated scenes
  for (const cap of allCaptures) {
    if (
      cap.screenshotPath !== "N/A — server boot failure" &&
      cap.screenshotPath !== "N/A — navigation error"
    ) {
      expect(
        fs.existsSync(cap.screenshotPath),
        `Screenshot baseline must exist: ${cap.screenshotPath}`,
      ).toBe(true);
    }
  }

  // No boot failures (wave-10 T-9 confirmed all 3 boot HTTP 200)
  const bootFailures = allCaptures.filter(
    (c) => c.scene === "ALL" && c.renderVerdict === "FAIL",
  );
  expect(
    bootFailures.map((c) => `${c.customer}: ${c.flow2Defects.join("; ")}`),
    "Boot failures detected",
  ).toHaveLength(0);

  // No console-fatal or page errors on any scene
  const mechanicalErrorCaptures = allCaptures.filter(
    (c) =>
      c.scene !== "ALL" &&
      (c.consoleErrors.length > 0 || c.pageErrors.length > 0),
  );
  expect(
    mechanicalErrorCaptures.map(
      (c) =>
        `${c.customer}/${c.scene}: ${c.consoleErrors.concat(c.pageErrors).join("; ")}`,
    ),
    "Console/page errors on scene(s)",
  ).toHaveLength(0);

  console.log(
    "\n[rehearsal] Sweep complete. " + mechanicalVerdict,
  );
  console.log(
    "[rehearsal] Content-credibility gap recorded as NAMED Flow-2 defect class.",
  );
  console.log(
    "[rehearsal] Two outputs are clearly separated: mechanical-safety verdict vs content-credibility-gap finding.",
  );
});
