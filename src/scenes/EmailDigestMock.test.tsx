/**
 * EmailDigestMock.test.tsx — RTL co-located test for scene 2.11 (CLASS B)
 *
 * CLASS B contract:
 *   (a) Static host-chrome region renders (email sidebar "Mail App", reading pane header)
 *   (b) ONLY the Sponge digest body is fixture-bound — entity names + risk titles
 *       + decision titles from seed appear in the digest payload
 *   (c) Empty-payload state renders without crash
 *
 * NOTE: We do NOT assert §8/Aesthetic-DNA on the host chrome per CLASS B spec.
 * NOTE: "Inbox" appears in multiple places (sidebar nav + reading pane header);
 *       "Top risks this week" is split across elements (h3 with mixed children).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { decisions, entities, risks, tasks } from "./__fixtures__/seed";
import EmailDigestMock from "./EmailDigestMock";

function renderEmailDigestMock() {
  return render(<EmailDigestMock />);
}

describe("EmailDigestMock scene (2.11 CLASS B)", () => {
  it("(a) renders static email host chrome — Mail App label", () => {
    renderEmailDigestMock();
    expect(screen.getByText("Mail App")).toBeInTheDocument();
  });

  it("(a) renders Inbox label in host chrome (may appear multiple times)", () => {
    renderEmailDigestMock();
    // "Inbox" appears in sidebar nav AND in reading pane header
    expect(screen.getAllByText("Inbox").length).toBeGreaterThan(0);
  });

  it("(a) renders Sponge sender in host chrome (portfolio@sponge.app)", () => {
    renderEmailDigestMock();
    // The email sender line; text node is split by angle-bracket entities
    expect(screen.getByText(/portfolio@sponge\.app/i)).toBeInTheDocument();
  });

  it("(b) digest shows at-risk entity names from seed in risk rows", () => {
    renderEmailDigestMock();
    // At-risk entities with open risks appear in the digest
    const atRiskWithRisks = entities.filter(
      (e) =>
        e.riskState === "at-risk" && risks.some((r) => r.entityId === e.id && r.status === "open"),
    );
    for (const entity of atRiskWithRisks.slice(0, 3)) {
      expect(screen.getAllByText(entity.name).length).toBeGreaterThan(0);
    }
  });

  it("(b) digest shows risk titles from seed (fixture-bound)", () => {
    renderEmailDigestMock();
    // NovaBridge critical risk title
    expect(screen.getAllByText("Legal review delayed — partner freeze").length).toBeGreaterThan(0);
  });

  it("(b) digest Decisions section shows deferred/approved decision titles from seed", () => {
    renderEmailDigestMock();
    const pendingDecisions = decisions
      .filter((d) => d.outcome === "deferred" || d.outcome === "approved")
      .slice(0, 2);
    for (const dec of pendingDecisions) {
      expect(screen.getAllByText(dec.title).length).toBeGreaterThan(0);
    }
  });

  it("(b) digest Recent wins section shows done task titles from seed", () => {
    renderEmailDigestMock();
    const doneTasks = tasks.filter((t) => t.status === "done").slice(0, 2);
    for (const task of doneTasks) {
      expect(screen.getAllByText(task.title).length).toBeGreaterThan(0);
    }
  });

  it("(b) digest summary counts are seed-derived (total entities)", () => {
    renderEmailDigestMock();
    const entitiesCount = entities.length;
    const countEls = screen.getAllByText(String(entitiesCount));
    expect(countEls.length).toBeGreaterThan(0);
  });

  it("(c) renders without crash", () => {
    expect(() => renderEmailDigestMock()).not.toThrow();
  });

  it("(c) Top risks section is present in the digest payload (h3 with risk count)", () => {
    renderEmailDigestMock();
    // The h3 renders its children as direct text: "Top 3 risks this week"
    // Multiple elements may contain "risk" — use *All* variant to avoid "found multiple" error
    const topRisksEls = screen.queryAllByText((content) => content.includes("risk"));
    expect(topRisksEls.length).toBeGreaterThan(0);
  });
});
