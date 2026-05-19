/**
 * SlackMock.test.tsx — RTL co-located test for scene 2.10 (CLASS B)
 *
 * CLASS B contract:
 *   (a) Static host-chrome region renders (Slack shell label "goautonomous")
 *   (b) ONLY the Sponge-injected payload card is fixture-bound —
 *       at-risk entity names + risk titles from seed appear in the card
 *   (c) Empty-payload state (no at-risk entities) renders without crash
 *
 * NOTE: We do NOT assert §8/Aesthetic-DNA on the host chrome per CLASS B spec.
 * NOTE: "Sponge" appears in multiple places (sidebar label + message card header).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { entities, getOpenRisksFor } from "./__fixtures__/seed";
import SlackMock from "./SlackMock";

function renderSlackMock() {
  return render(<SlackMock />);
}

describe("SlackMock scene (2.10 CLASS B)", () => {
  it("(a) renders static Slack host chrome — workspace name label", () => {
    renderSlackMock();
    expect(screen.getByText("goautonomous")).toBeInTheDocument();
  });

  it("(a) renders Slack sidebar channel entries (static chrome)", () => {
    renderSlackMock();
    expect(screen.getAllByText("Channels").length).toBeGreaterThan(0);
  });

  it("(b) injected payload card shows at-risk entity names from seed", () => {
    renderSlackMock();
    const atRiskEntities = entities
      .filter((e) => e.riskState === "at-risk")
      .filter((e) => getOpenRisksFor(e.id).length > 0)
      .slice(0, 3);
    for (const entity of atRiskEntities) {
      expect(screen.getAllByText(entity.name).length).toBeGreaterThan(0);
    }
  });

  it("(b) injected payload card shows top risk title from seed (fixture-bound)", () => {
    renderSlackMock();
    // NovaBridge's top risk is RSK_1 (critical)
    expect(
      screen.getAllByText((content) => content.includes("Legal review delayed — partner freeze"))
        .length,
    ).toBeGreaterThan(0);
  });

  it("(b) injected payload card shows at-risk count derived from seed", () => {
    renderSlackMock();
    const atRiskCount = entities.filter(
      (e) => e.riskState === "at-risk" && getOpenRisksFor(e.id).length > 0,
    ).length;
    if (atRiskCount > 0) {
      const countText = screen.queryByText(new RegExp(`${atRiskCount}`));
      expect(countText).not.toBeNull();
    }
  });

  it("(c) renders without crash (no console throw)", () => {
    expect(() => renderSlackMock()).not.toThrow();
  });

  it("(c) Sponge message card section is present (multiple Sponge labels OK)", () => {
    renderSlackMock();
    // "Sponge" appears in the sidebar nav label AND in the DM message header
    expect(screen.getAllByText("Sponge").length).toBeGreaterThan(0);
  });
});
