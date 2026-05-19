/**
 * scene-catalog/catalog.ts — static catalog data for all 11 M2 value-moment scenes.
 *
 * Every entry maps to a registered route in src/router.tsx. The route-guard test
 * (scene-catalog.test.ts) cross-checks every entry's `route` against the router's
 * registered paths so a stale entry is caught before demo day.
 *
 * ICP shape guidance per user-flows.md §Flow 1 step 4:
 *   Shape A — rollup (portfolio-company entities; cross-portfolio visibility)
 *   Shape B — complex-enterprise B2B (deal/account entities; process + risk heavy)
 *   Shape C — multi-client agency (project entities; task + agent orchestration)
 *
 * Authorship note: every icpMeta.curatorNote is written for a skill operator
 * reading the customer-config output — not rendered in the demo UI.
 */

import { CATALOG_VERSION, type SceneCatalog } from "./schema.js";

// ---------------------------------------------------------------------------
// The 11 M2 scene entries
// ---------------------------------------------------------------------------

/**
 * SCENE_CATALOG — validated at import time via SceneCatalogSchema.parse() in
 * index.ts. Listed here as a plain object literal for readability; runtime
 * validation happens in the barrel.
 *
 * Route cross-check: each `route` value is a SceneRoute literal; TypeScript
 * will reject an unregistered path at compile time. The test further verifies
 * at runtime that every route appears in the router's registered paths.
 */
export const SCENE_CATALOG_DATA: SceneCatalog = {
  __catalogVersion: CATALOG_VERSION,
  entries: [
    // ------------------------------------------------------------------
    // Entry screen (launcher) — special case: the entry point, not a
    // value-moment in the curator sense; icpShapes[] empty signals that
    // the skill never picks this scene for curation.
    // ------------------------------------------------------------------
    {
      id: "launcher",
      route: "/",
      title: "Launcher",
      blurb:
        "The per-prospect entry screen — shows the customer's name, framing line, and curated scene tiles.",
      category: "Entry",
      integrationAffinity: "none",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: [],
        curationPriority: 10,
        curatorNote:
          "Entry screen; not a selectable value-moment. The skill never includes this in scenes[] — it is always rendered as the app shell.",
      },
    },

    // ------------------------------------------------------------------
    // Read-Side scenes — cross-entity visibility (Shape A primary)
    // ------------------------------------------------------------------
    {
      id: "portfolio",
      route: "/portfolio",
      title: "Portfolio overview",
      blurb:
        "A live cross-entity picture of every account your team is operating, surfaced from existing exhaust — no manual entry.",
      category: "Read-Side",
      integrationAffinity: "none",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["A-rollup", "B-complex-enterprise"],
        curationPriority: 1,
        curatorNote:
          "Lead scene for rollups (Shape A): shows the portfolio-company grid in one view. Also strong for B2B enterprises managing many accounts. Pair with risk-feed for maximum impact.",
      },
    },

    {
      id: "risks",
      route: "/risks",
      title: "Risk feed",
      blurb:
        "Risks forming on entities that haven't hit the forecast yet — surfaced from chats, emails, and CRM signals.",
      category: "Read-Side",
      integrationAffinity: "crm",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["A-rollup", "B-complex-enterprise"],
        curationPriority: 2,
        curatorNote:
          "Strong for Shape A (portfolio risk) and Shape B (deal/account risk). Pair with portfolio-overview for a read-side 1-2 punch. CRM integration affinity: risk signals mention CRM deal stage.",
      },
    },

    {
      id: "entity-detail",
      route: "/entity/:id",
      title: "Entity detail",
      blurb:
        "Deep-dive into a single entity: risks, tasks, exhaust, decisions and lineage — all in one view.",
      category: "Read-Side",
      integrationAffinity: "none",
      requiresEntityId: true,
      icpMeta: {
        icpShapes: ["A-rollup", "B-complex-enterprise", "C-multi-client-agency"],
        curationPriority: 4,
        curatorNote:
          "Good drill-down for any shape when the prospect asks 'but what does it look like for one account?' Requires a concrete entityId — the runtime substitutes the seed entity's id. Rarely the lead scene; usually third.",
      },
    },

    // ------------------------------------------------------------------
    // Write-Side scenes — task, agent, decision orchestration
    // ------------------------------------------------------------------
    {
      id: "tasks",
      route: "/tasks",
      title: "Task assignment",
      blurb:
        "Dispatching work to the right entity owner with the underlying exhaust attached — not a Slack one-liner.",
      category: "Write-Side",
      integrationAffinity: "slack",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["B-complex-enterprise", "C-multi-client-agency"],
        curationPriority: 2,
        curatorNote:
          "Lead write-side scene for agencies (Shape C: project task dispatch) and B2B enterprises (Shape B: account-team coordination). Slack affinity: tasks often originate from Slack threads.",
      },
    },

    {
      id: "agents",
      route: "/agents",
      title: "Agent dispatch",
      blurb:
        "Dispatch specialised agents across entities to detect stalls, summarize momentum, and route tasks automatically.",
      category: "Write-Side",
      integrationAffinity: "none",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["A-rollup", "B-complex-enterprise", "C-multi-client-agency"],
        curationPriority: 3,
        curatorNote:
          "High-wow scene for any shape — autonomous agents resonate universally. Best as the second or third scene after read-side context has landed. Avoid leading with it; prospect needs to see the data first.",
      },
    },

    {
      id: "processes",
      route: "/processes",
      title: "Cross-entity process",
      blurb:
        "A structured process that spans multiple entities, tracked end-to-end — audit trail included.",
      category: "Write-Side",
      integrationAffinity: "none",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["B-complex-enterprise", "C-multi-client-agency"],
        curationPriority: 4,
        curatorNote:
          "Strong for enterprise (Shape B: multi-team deal processes) and agencies (Shape C: multi-client project gates). Skip for rollups unless presenter has a cross-portfolio process story.",
      },
    },

    {
      id: "decisions",
      route: "/decisions",
      title: "Decision routing",
      blurb:
        "Route decisions across entities to the right owner — with full exhaust context surfaced inline.",
      category: "Write-Side",
      integrationAffinity: "email",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["A-rollup", "B-complex-enterprise"],
        curationPriority: 3,
        curatorNote:
          "Resonates with portfolio GPs (Shape A: board-level decisions) and enterprise BDs (Shape B: account-expansion approvals). Email affinity: decisions often arrive as email threads.",
      },
    },

    // ------------------------------------------------------------------
    // Integration mock scenes — CLASS B (integration-contextual)
    // ------------------------------------------------------------------
    {
      id: "slack-mock",
      route: "/integrations/slack",
      title: "Slack integration",
      blurb:
        "See Sponge surface entity state inside a Slack channel — no tab-switching, no context loss.",
      category: "Read-Side",
      integrationAffinity: "slack",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["B-complex-enterprise", "C-multi-client-agency"],
        curationPriority: 5,
        curatorNote:
          "Pick this when the prospect mentions Slack as their primary comms layer. Strong visual pop — Sponge sidebar inside a fake Slack thread. Skip for rollups who skew toward email/board portals.",
      },
    },

    {
      id: "email-mock",
      route: "/integrations/email",
      title: "Email digest",
      blurb:
        "A structured exhaust digest delivered as a daily email — entity state in your inbox, not another dashboard.",
      category: "Read-Side",
      integrationAffinity: "email",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["A-rollup", "B-complex-enterprise"],
        curationPriority: 5,
        curatorNote:
          "Pick for rollups (Shape A: LP / board email updates) and B2B enterprises where the decision-maker lives in email. Skip for agencies who trend toward Slack + project tools.",
      },
    },

    {
      id: "crm-mock",
      route: "/integrations/crm",
      title: "CRM sidebar",
      blurb:
        "Sponge entity context surfaced inside a CRM deal record — the rep sees risk signals without leaving HubSpot.",
      category: "Read-Side",
      integrationAffinity: "crm",
      requiresEntityId: false,
      icpMeta: {
        icpShapes: ["B-complex-enterprise"],
        curationPriority: 3,
        curatorNote:
          "Strong for B2B enterprise sales (Shape B) where reps live in HubSpot/Salesforce. The 'Sponge in my CRM' moment is high-impact for sales teams. Skip for rollups and agencies who rarely use CRM for portfolio ops.",
      },
    },
  ],
};
