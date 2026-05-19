/**
 * AgentDispatch.test.tsx — RTL co-located test for scene 2.7 (CLASS A)
 *
 * Verifies:
 *   - Agent names and role labels from seed render
 *   - Dispatch button present per agent card
 *   - Dispatch button appends a feed entry (local state)
 *   - CountsList shows seed-derived agent counts
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { agents } from "./__fixtures__/seed";
import AgentDispatch from "./AgentDispatch";

function renderAgentDispatch() {
  return render(
    <MemoryRouter>
      <AgentDispatch />
    </MemoryRouter>,
  );
}

describe("AgentDispatch scene (2.7 CLASS A)", () => {
  it("renders all agent names from seed (multiple occurrences OK)", () => {
    renderAgentDispatch();
    // Agent name appears in the card heading AND in dispatch log actor (after dispatch)
    // Use getAllByText to handle both occurrences
    for (const agent of agents) {
      expect(screen.getAllByText(agent.name).length).toBeGreaterThan(0);
    }
  });

  it("renders agent descriptions from seed (fixture-bound, not hardcoded)", () => {
    renderAgentDispatch();
    for (const agent of agents) {
      expect(screen.getByText(agent.description)).toBeInTheDocument();
    }
  });

  it("renders ROLE_LABEL for each agent (may appear multiple times)", () => {
    renderAgentDispatch();
    // "Risk Detector" appears once per agent card heading
    expect(screen.getAllByText("Risk Detector").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Summarizer").length).toBeGreaterThan(0);
  });

  it("renders Dispatch button per agent card", () => {
    renderAgentDispatch();
    const dispatchBtns = screen.getAllByRole("button", { name: /Dispatch/i });
    expect(dispatchBtns.length).toBe(agents.length);
  });

  it("dispatching an agent increments the session dispatch count", () => {
    renderAgentDispatch();
    const dispatchBtnsA = screen.getAllByRole("button", { name: /Dispatch/i });
    const firstDispatch = dispatchBtnsA[0];
    if (!firstDispatch) return;
    fireEvent.click(firstDispatch);
    // After dispatch, the count should show "1" for "Dispatched this session"
    expect(screen.getByText("Dispatched this session")).toBeInTheDocument();
    const countEls = screen.getAllByText("1");
    expect(countEls.length).toBeGreaterThan(0);
  });

  it("dispatching same agent twice produces two entries (count = 2)", () => {
    renderAgentDispatch();
    const dispatchBtnsB = screen.getAllByRole("button", { name: /Dispatch/i });
    const firstDispatch = dispatchBtnsB[0];
    if (!firstDispatch) return;
    fireEvent.click(firstDispatch);
    fireEvent.click(firstDispatch);
    const countEls = screen.getAllByText("2");
    expect(countEls.length).toBeGreaterThan(0);
  });

  it("CountsList shows seed-derived total and active agent counts", () => {
    renderAgentDispatch();
    expect(screen.getByText("Total agents")).toBeInTheDocument();
    const totalEls = screen.getAllByText(String(agents.length));
    expect(totalEls.length).toBeGreaterThan(0);
    const activeCount = agents.filter((a) => a.status === "active").length;
    const activeEls = screen.getAllByText(String(activeCount));
    expect(activeEls.length).toBeGreaterThan(0);
  });

  it("renders Agent summary section header", () => {
    renderAgentDispatch();
    expect(screen.getByText("Agent summary")).toBeInTheDocument();
  });

  it("renders without crash", () => {
    expect(() => renderAgentDispatch()).not.toThrow();
  });
});
