/**
 * CrmSidebarMock.test.tsx — RTL co-located test for scene 2.12 (CLASS B)
 *
 * CLASS B contract:
 *   (a) Static host-chrome region renders (CRM nav "Salesforce", record tabs)
 *   (b) ONLY the Sponge sidebar panel is fixture-bound — linked entity name,
 *       open risk titles, and exhaust summary from seed appear in the panel
 *   (c) No-context state (no matching Sponge data) renders without crash
 *
 * NOTE: We do NOT assert §8/Aesthetic-DNA on the host chrome per CLASS B spec.
 * NOTE: CRM sidebar renders exhaust summary (not title) — wrapped in quote marks.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { entities, getExhaustFor, getOpenRisksFor } from "./__fixtures__/seed";
import CrmSidebarMock from "./CrmSidebarMock";

function renderCrmSidebarMock() {
  return render(<CrmSidebarMock />);
}

describe("CrmSidebarMock scene (2.12 CLASS B)", () => {
  it("(a) renders static CRM host chrome — Salesforce label", () => {
    renderCrmSidebarMock();
    expect(screen.getByText("Salesforce")).toBeInTheDocument();
  });

  it("(a) renders CRM tab bar items (static chrome)", () => {
    renderCrmSidebarMock();
    expect(screen.getByText("Overview")).toBeInTheDocument();
  });

  it("(b) sidebar panel shows linked entity name from seed (first at-risk entity)", () => {
    renderCrmSidebarMock();
    const firstAtRisk = entities.find((e) => e.riskState === "at-risk");
    if (firstAtRisk) {
      expect(screen.getAllByText(firstAtRisk.name).length).toBeGreaterThan(0);
    }
  });

  it("(b) sidebar panel shows open risk titles from seed (fixture-bound)", () => {
    renderCrmSidebarMock();
    const firstAtRisk = entities.find((e) => e.riskState === "at-risk");
    if (firstAtRisk) {
      const openRisks = getOpenRisksFor(firstAtRisk.id);
      for (const risk of openRisks) {
        expect(screen.getAllByText(risk.title).length).toBeGreaterThan(0);
      }
    }
  });

  it("(b) sidebar panel shows exhaust summary content from seed (not title)", () => {
    renderCrmSidebarMock();
    const firstAtRisk = entities.find((e) => e.riskState === "at-risk");
    if (firstAtRisk) {
      const exhaustItems = getExhaustFor(firstAtRisk.id);
      const firstExhaust = exhaustItems[0];
      if (exhaustItems.length > 0 && firstExhaust !== undefined) {
        // CRM sidebar renders summary wrapped in typographic quotes — use partial match
        const summaryText = firstExhaust.summary;
        // The summary is present (possibly inside a quote container)
        const matches = screen.queryAllByText((content) =>
          content.includes(summaryText.slice(0, 30)),
        );
        expect(matches.length).toBeGreaterThan(0);
      }
    }
  });

  it("(b) sidebar panel 'Linked Sponge Entity' label is visible in payload", () => {
    renderCrmSidebarMock();
    expect(screen.getByText(/Linked Sponge Entity/i)).toBeInTheDocument();
  });

  it("(b) sidebar panel 'Sponge' header label is present", () => {
    renderCrmSidebarMock();
    // "Sponge" appears in the sidebar panel header
    expect(screen.getAllByText("Sponge").length).toBeGreaterThan(0);
  });

  it("(c) renders without crash", () => {
    expect(() => renderCrmSidebarMock()).not.toThrow();
  });

  it("(c) 'Open Risks' section label is visible in payload", () => {
    renderCrmSidebarMock();
    // "Open Risks (N)" section header in the sidebar
    const el = screen.queryByText((content) => content.includes("Open Risks"));
    expect(el).not.toBeNull();
  });
});
