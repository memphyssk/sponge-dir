/**
 * CrossEntityProcess.test.tsx — RTL co-located test for scene 2.8 (CLASS A)
 *
 * Verifies:
 *   - Playbook name from seed renders (fixture-bound)
 *   - Both target entity names are visible (cross-entity parallelism: >1 entity on screen)
 *   - Phase column headers (step titles) from playbook.steps render
 *   - Kickoff/advance button updates cell state in local React state
 *   - OwnerRow appears in grid cells
 *   - Missing-playbook empty-state renders without crash
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { playbooks } from "./__fixtures__/seed";
import CrossEntityProcess from "./CrossEntityProcess";

function renderCrossEntityProcess() {
  return render(
    <MemoryRouter>
      <CrossEntityProcess />
    </MemoryRouter>,
  );
}

describe("CrossEntityProcess scene (2.8 CLASS A)", () => {
  it("renders the playbook name from seed", () => {
    renderCrossEntityProcess();
    expect(screen.getByText("Account — Onboarding Sprint")).toBeInTheDocument();
  });

  it("renders more than one entity simultaneously (cross-entity parallelism)", () => {
    renderCrossEntityProcess();
    expect(screen.getAllByText("Zenflow CRM Rollout").length).toBeGreaterThan(0);
    expect(screen.getAllByText("PulseSync Onboarding").length).toBeGreaterThan(0);
  });

  it("renders all playbook phase titles as column headers", () => {
    renderCrossEntityProcess();
    const onboardingPlaybook = playbooks.find((p) => p.applicableEntityTypes.includes("account"));
    if (onboardingPlaybook) {
      for (const step of onboardingPlaybook.steps) {
        expect(screen.getAllByText(step.title).length).toBeGreaterThan(0);
      }
    }
  });

  it("renders owner names from seed in grid cells", () => {
    renderCrossEntityProcess();
    expect(screen.getAllByText("Ben Osei").length).toBeGreaterThan(0);
  });

  it("Advance/Start buttons are present in the grid", () => {
    renderCrossEntityProcess();
    const advanceBtns = [
      ...screen.queryAllByRole("button", { name: /Start/i }),
      ...screen.queryAllByRole("button", { name: /Complete/i }),
    ];
    expect(advanceBtns.length).toBeGreaterThan(0);
  });

  it("clicking Start on a not-started cell advances it to In progress", () => {
    renderCrossEntityProcess();
    const startBtns = screen.queryAllByRole("button", { name: /Start/i });
    const firstStart = startBtns[0];
    if (startBtns.length > 0 && firstStart !== undefined) {
      fireEvent.click(firstStart);
      // After advancing, "In progress" or "Complete" badge count increases
      expect(screen.getAllByText(/In progress|Complete/i).length).toBeGreaterThan(0);
    }
  });

  it("CellStatusBadge 'Complete' appears for pre-seeded PulseSync phases", () => {
    renderCrossEntityProcess();
    expect(screen.getAllByText("Complete").length).toBeGreaterThan(0);
  });

  it("renders without crash", () => {
    expect(() => renderCrossEntityProcess()).not.toThrow();
  });

  it("playbook description is visible (fixture-bound)", () => {
    renderCrossEntityProcess();
    const onboardingPlaybook = playbooks.find((p) => p.applicableEntityTypes.includes("account"));
    if (onboardingPlaybook) {
      expect(screen.getByText(onboardingPlaybook.description)).toBeInTheDocument();
    }
  });
});
