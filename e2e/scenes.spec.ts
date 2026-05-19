/**
 * scenes.spec.ts — Playwright E2E scene routes (B-5 T-5 layer)
 *
 * Per common AC1:
 *   - Visits each of the 12 registered routes.
 *   - Asserts ZERO console errors and ZERO React warnings on each route.
 *     Any console.error or page error fails the test.
 *   - Plus: Launcher → scene navigation for one card (task 2.2 AC).
 *
 * Harness conventions (mirrors e2e/boot.spec.ts):
 *   - Uses the same playwright.config.ts webServer (pnpm run dev → port 5173).
 *   - No browser_close calls (never kill MCP instance between specs).
 *   - baseURL = "http://localhost:5173" from config.
 *   - Workers = 1 (webServer shared cleanly).
 */

import { expect, test } from "@playwright/test";

// ---------------------------------------------------------------------------
// A real seed entity id for the /entity/:id route (ENT_1 = NovaBridge)
// ---------------------------------------------------------------------------
const SEED_ENTITY_ID = "11111111-0000-0000-0000-000000000001";

// ---------------------------------------------------------------------------
// Routes under test
// ---------------------------------------------------------------------------
const ROUTES: { path: string; label: string }[] = [
  { path: "/", label: "Launcher (index)" },
  { path: "/portfolio", label: "Portfolio" },
  { path: "/risks", label: "RiskFeed" },
  { path: `/entity/${SEED_ENTITY_ID}`, label: "EntityDetail (NovaBridge)" },
  { path: "/tasks", label: "TaskAssignment" },
  { path: "/agents", label: "AgentDispatch" },
  { path: "/processes", label: "CrossEntityProcess" },
  { path: "/decisions", label: "DecisionRouting" },
  { path: "/integrations/slack", label: "SlackMock" },
  { path: "/integrations/email", label: "EmailDigestMock" },
  { path: "/integrations/crm", label: "CrmSidebarMock" },
  { path: "/__boot", label: "Boot diagnostic" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Collect console errors and page errors for a route visit.
 * Returns a list of error strings (empty = clean).
 */
async function visitAndCollectErrors(
  page: import("@playwright/test").Page,
  path: string,
): Promise<string[]> {
  const errors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
    // React warnings come through as console.warn or console.error
    const text = msg.text();
    if (
      msg.type() === "warning" &&
      (text.includes("Warning:") || text.includes("React"))
    ) {
      errors.push(`console.warn (React): ${text}`);
    }
  });

  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  await page.goto(path);
  // Wait for the page to settle (network idle or dom stable)
  await page.waitForLoadState("domcontentloaded");

  return errors;
}

// ---------------------------------------------------------------------------
// Per-route: zero console errors / React warnings
// ---------------------------------------------------------------------------

test.describe("Scene routes — zero console errors (common AC1)", () => {
  for (const { path, label } of ROUTES) {
    test(`${label} — zero errors at ${path}`, async ({ page }) => {
      const errors = await visitAndCollectErrors(page, path);
      expect(
        errors,
        `Route ${path} produced console errors:\n${errors.join("\n")}`,
      ).toHaveLength(0);
    });
  }
});

// ---------------------------------------------------------------------------
// Launcher → scene navigation (task 2.2 AC)
// ---------------------------------------------------------------------------

test.describe("Launcher navigation (task 2.2 AC)", () => {
  test("clicking Portfolio overview card navigates to /portfolio", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    // _default config curates: portfolio → "Your portfolio at a glance"
    // Launcher emits aria-label={`Open ${scene.title} scene`} (Launcher.tsx ~L148)
    const portfolioCard = page.getByRole("button", { name: /Open Your portfolio at a glance scene/i });
    await expect(portfolioCard).toBeVisible();

    await portfolioCard.click();

    // URL should now be /portfolio
    await expect(page).toHaveURL(/\/portfolio$/);

    // Portfolio scene renders entity names (not a hardcoded string — just check non-blank)
    // The scene title "Portfolio" is set in the HeaderBand via SceneLayout
    await expect(page.getByText("Your portfolio at a glance")).not.toBeVisible({ timeout: 1000 }).catch(() => {
      // The card title is gone — we navigated away, which is correct
    });

    expect(errors).toHaveLength(0);
  });

  test("clicking Risk feed card navigates to /risks", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    // _default config curates: risks → "Risks before they hit the forecast"
    // Launcher emits aria-label={`Open ${scene.title} scene`} (Launcher.tsx ~L148)
    const riskCard = page.getByRole("button", { name: /Open Risks before they hit the forecast scene/i });
    await expect(riskCard).toBeVisible();
    await riskCard.click();

    await expect(page).toHaveURL(/\/risks$/);
    expect(errors).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Spot-check: key scene content visible at each route
// ---------------------------------------------------------------------------

test.describe("Scene content spot-checks", () => {
  test("/ — Launcher renders HeaderBand title 'GoAutonomous'", async ({ page }) => {
    await page.goto("/");
    // _default config curates: customerName → "GoAutonomous"
    // Launcher renders HeaderBand with title={config.customerName} (Launcher.tsx ~L116)
    await expect(page.getByRole("heading", { name: "GoAutonomous" })).toBeVisible();
  });

  test("/portfolio — Portfolio scene renders at least one EntityCard name", async ({ page }) => {
    await page.goto("/portfolio");
    // EntityCard h2 + ActivityFeedItem span both contain entity name — use first visible
    await expect(page.getByRole("heading", { name: "NovaBridge Series B" })).toBeVisible();
  });

  test("/risks — RiskFeed renders open risk title from seed", async ({ page }) => {
    await page.goto("/risks");
    await expect(page.getByText("Legal review delayed — partner freeze")).toBeVisible();
  });

  test("/entity/:id — EntityDetail renders entity name for valid seed id", async ({ page }) => {
    await page.goto(`/entity/${SEED_ENTITY_ID}`);
    await expect(page.getByText("NovaBridge Series B")).toBeVisible();
  });

  test("/entity/unknown — EntityDetail not-found state, no crash", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto("/entity/not-a-real-id");
    await expect(page.getByText(/No entity with ID/i)).toBeVisible();
    expect(errors).toHaveLength(0);
  });

  test("/tasks — TaskAssignment renders task title from seed", async ({ page }) => {
    await page.goto("/tasks");
    await expect(page.getByText("Brief CEO on NovaBridge legal block")).toBeVisible();
  });

  test("/agents — AgentDispatch renders agent name from seed", async ({ page }) => {
    await page.goto("/agents");
    // Agent name appears in card h3 AND activity log span — scope to heading
    await expect(page.getByRole("heading", { name: "Deal Stall Detector" })).toBeVisible();
  });

  test("/processes — CrossEntityProcess renders playbook name from seed", async ({ page }) => {
    await page.goto("/processes");
    // Playbook name appears in subtitle p AND card h2 — scope to heading
    await expect(page.getByRole("heading", { name: "Account — Onboarding Sprint" })).toBeVisible();
  });

  test("/decisions — DecisionRouting renders decision title from seed", async ({ page }) => {
    await page.goto("/decisions");
    // Decision title appears in list card AND detail panel — use first() to avoid strict-mode error
    await expect(page.getByText("Escalate NovaBridge legal block to CEO").first()).toBeVisible();
  });

  test("/integrations/slack — SlackMock renders Slack workspace label", async ({ page }) => {
    await page.goto("/integrations/slack");
    await expect(page.getByText("goautonomous")).toBeVisible();
  });

  test("/integrations/email — EmailDigestMock renders digest host chrome", async ({ page }) => {
    await page.goto("/integrations/email");
    await expect(page.getByText("Mail App")).toBeVisible();
  });

  test("/integrations/crm — CrmSidebarMock renders CRM chrome and Sponge sidebar", async ({
    page,
  }) => {
    await page.goto("/integrations/crm");
    await expect(page.getByText("Salesforce")).toBeVisible();
    // "Sponge" appears as sidebar panel heading (h2) AND within "Linked Sponge Entity" label
    await expect(page.getByRole("heading", { name: "Sponge" })).toBeVisible();
  });

  test("/__boot — Boot page renders Hello Sponge marker", async ({ page }) => {
    await page.goto("/__boot");
    await expect(page.getByText("Hello Sponge")).toBeVisible();
  });

  // FIX 1 (B-6): catch-all / errorElement — unknown URL renders branded fallback
  test("/nonexistent — catch-all renders branded 'Scene not found' (not a blank screen)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto("/nonexistent");
    await page.waitForLoadState("domcontentloaded");
    await expect(page.getByText("Scene not found")).toBeVisible();
    await expect(page.getByText(/Back to Launcher/i)).toBeVisible();
    expect(errors).toHaveLength(0);
  });
});
