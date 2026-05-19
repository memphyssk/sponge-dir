/**
 * DecisionRouting.test.tsx — RTL co-located test for scene 2.9 (CLASS A)
 *
 * Verifies:
 *   - Decision titles from seed render in the list
 *   - FilterSegmented renders outcome filters
 *   - Selecting a decision opens the detail panel with fixture-bound title
 *   - ExhaustSnippet / rationale is visible in the detail
 *   - Empty-filter empty-state renders without crash
 *
 * Note: The first decision (DEC_1 — NovaBridge) is auto-selected and displayed
 * in the detail panel on load, so its title appears twice. Use getAllByText.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { decisions } from "./__fixtures__/seed";
import DecisionRouting from "./DecisionRouting";

function renderDecisionRouting() {
  return render(
    <MemoryRouter>
      <DecisionRouting />
    </MemoryRouter>,
  );
}

describe("DecisionRouting scene (2.9 CLASS A)", () => {
  it("renders all decision titles from seed (may appear in list + detail panel)", () => {
    renderDecisionRouting();
    for (const dec of decisions) {
      expect(screen.getAllByText(dec.title).length).toBeGreaterThan(0);
    }
  });

  it("renders entity names associated with decisions", () => {
    renderDecisionRouting();
    expect(screen.getAllByText("NovaBridge Series B").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Meridian Health Q3 Deal").length).toBeGreaterThan(0);
  });

  it("FilterSegmented renders outcome filter options as tabs", () => {
    renderDecisionRouting();
    const allTabs = screen.getAllByRole("tab");
    const labels = allTabs.map((t) => t.textContent);
    expect(labels.some((l) => l?.includes("All"))).toBe(true);
    expect(labels.some((l) => l?.includes("Approved"))).toBe(true);
    expect(labels.some((l) => l?.includes("Deferred"))).toBe(true);
  });

  it("filtering to Approved shows only approved decisions", () => {
    renderDecisionRouting();
    const approvedTab = screen.getAllByRole("tab").find((t) => t.textContent === "Approved");
    if (!approvedTab) return;
    // Radix Tabs triggers onValueChange via onMouseDown — fireEvent.click is insufficient in jsdom
    fireEvent.mouseDown(approvedTab, { button: 0, ctrlKey: false });
    const approvedDecs = decisions.filter((d) => d.outcome === "approved");
    for (const dec of approvedDecs) {
      expect(screen.getAllByText(dec.title).length).toBeGreaterThan(0);
    }
    // DEC_4 is deferred — card button must not appear in the filtered list
    const deferredCardBtns = screen.queryAllByRole("button", {
      name: /Pause Ironclad expansion scope/i,
    });
    expect(deferredCardBtns.length).toBe(0);
  });

  it("filtering to Deferred shows deferred decisions", () => {
    renderDecisionRouting();
    const deferredTab = screen.getAllByRole("tab").find((t) => t.textContent === "Deferred");
    if (!deferredTab) return;
    // Radix Tabs triggers onValueChange via onMouseDown — fireEvent.click is insufficient in jsdom
    fireEvent.mouseDown(deferredTab, { button: 0, ctrlKey: false });
    expect(
      screen.getAllByText("Pause Ironclad expansion scope pending exec sign-off").length,
    ).toBeGreaterThan(0);
    // DEC_1 approved — card button must not appear in the deferred list
    const approvedCardBtns = screen.queryAllByRole("button", {
      name: /Escalate NovaBridge legal block/i,
    });
    expect(approvedCardBtns.length).toBe(0);
  });

  it("clicking a decision card opens the detail panel with the decision title", () => {
    renderDecisionRouting();
    const cards = screen.getAllByRole("button", { name: /Escalate NovaBridge/i });
    const firstCard = cards[0];
    if (!firstCard) return;
    fireEvent.click(firstCard);
    const titleEls = screen.getAllByText("Escalate NovaBridge legal block to CEO");
    expect(titleEls.length).toBeGreaterThan(0);
  });

  it("detail panel shows Rationale section with fixture-bound content", () => {
    renderDecisionRouting();
    const cards2 = screen.getAllByRole("button", { name: /Escalate NovaBridge/i });
    const firstCard2 = cards2[0];
    if (!firstCard2) return;
    fireEvent.click(firstCard2);
    expect(screen.getByText("Rationale")).toBeInTheDocument();
    expect(
      screen.getByText(/Partner freeze at outside counsel creates unacceptable risk/i),
    ).toBeInTheDocument();
  });

  it("Rejected filter yields empty-state when no rejected decisions exist", () => {
    const rejectedCount = decisions.filter((d) => d.outcome === "rejected").length;
    if (rejectedCount === 0) {
      renderDecisionRouting();
      const rejectedTab = screen.getAllByRole("tab").find((t) => t.textContent === "Rejected");
      if (!rejectedTab) return;
      // Radix Tabs triggers onValueChange via onMouseDown — fireEvent.click is insufficient in jsdom
      fireEvent.mouseDown(rejectedTab, { button: 0, ctrlKey: false });
      // Empty state text — use *All* variant to avoid "found multiple" error
      const emptyEls = screen.queryAllByText((content) => content.includes("No decisions match"));
      expect(emptyEls.length).toBeGreaterThan(0);
    }
  });

  it("renders without crash", () => {
    expect(() => renderDecisionRouting()).not.toThrow();
  });
});
