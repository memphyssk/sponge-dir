/**
 * EntityDetail.test.tsx — RTL co-located test for scene 2.5 (CLASS A)
 *
 * Verifies:
 *   - Renders entity name from seed for a valid entityId
 *   - SectionHeader regions: exhaust, risks, tasks visible
 *   - Owner name is fixture-derived
 *   - Unknown entityId → not-found state, no crash, no missing link
 *   - entity with no risks: section renders its own empty-state
 *
 * Note: "Open risks" appears both as SectionHeader AND as CountsList label;
 * use getAllByText for such strings.
 */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { ENTITY_IDS, entities, getOpenRisksFor, getTasksFor } from "./__fixtures__/seed";
import EntityDetail from "./EntityDetail";

const NOVABRIDGE_ID = ENTITY_IDS.NOVABRIDGE;
const PULSESYNC_ID = ENTITY_IDS.PULSESYNC;

function renderDetail(entityId: string, onBack = vi.fn()) {
  return render(
    <MemoryRouter>
      <EntityDetail entityId={entityId} onBack={onBack} />
    </MemoryRouter>,
  );
}

describe("EntityDetail scene (2.5 CLASS A)", () => {
  it("renders the entity name from seed for a valid id", () => {
    renderDetail(NOVABRIDGE_ID);
    expect(screen.getAllByText("NovaBridge Series B").length).toBeGreaterThan(0);
  });

  it("renders the SectionHeader for Recent exhaust section", () => {
    renderDetail(NOVABRIDGE_ID);
    expect(screen.getByText("Recent exhaust")).toBeInTheDocument();
  });

  it("renders the SectionHeader for Open risks section", () => {
    renderDetail(NOVABRIDGE_ID);
    // "Open risks" appears as SectionHeader AND CountsList row; use getAllByText
    expect(screen.getAllByText("Open risks").length).toBeGreaterThan(0);
  });

  it("renders the SectionHeader for Tasks section", () => {
    renderDetail(NOVABRIDGE_ID);
    // "Tasks" appears as SectionHeader and possibly in breadcrumb
    expect(screen.getAllByText("Tasks").length).toBeGreaterThan(0);
  });

  it("renders the entity owner from seed (Alice Morrow owns NovaBridge)", () => {
    renderDetail(NOVABRIDGE_ID);
    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(screen.getAllByText("Alice Morrow").length).toBeGreaterThan(0);
  });

  it("risk titles for the entity are fixture-bound", () => {
    renderDetail(NOVABRIDGE_ID);
    const openRisks = getOpenRisksFor(NOVABRIDGE_ID);
    for (const risk of openRisks) {
      expect(screen.getByText(risk.title)).toBeInTheDocument();
    }
  });

  it("task titles for the entity are fixture-bound", () => {
    renderDetail(NOVABRIDGE_ID);
    const entityTasks = getTasksFor(NOVABRIDGE_ID);
    for (const task of entityTasks) {
      expect(screen.getByText(task.title)).toBeInTheDocument();
    }
  });

  it("CountsList shows fixture-derived open-risk count", () => {
    renderDetail(NOVABRIDGE_ID);
    const openRisks = getOpenRisksFor(NOVABRIDGE_ID);
    // "Open risks" label appears in CountsList
    expect(screen.getAllByText("Open risks").length).toBeGreaterThan(0);
    // The numeric count appears somewhere
    const countEls = screen.getAllByText(String(openRisks.length));
    expect(countEls.length).toBeGreaterThan(0);
  });

  it("unknown entityId renders not-found state without crash", () => {
    expect(() => renderDetail("not-a-real-id")).not.toThrow();
    expect(screen.getByText(/No entity with ID/i)).toBeInTheDocument();
  });

  it("not-found state shows Back to Portfolio link when onBack is provided", () => {
    renderDetail("not-a-real-id");
    expect(screen.getByRole("button", { name: /Back to Portfolio/i })).toBeInTheDocument();
  });

  it("PulseSync entity (no open risks) renders the empty-risk section message", () => {
    const pulseEntity = entities.find((e) => e.id === PULSESYNC_ID);
    const pulseTasks = getTasksFor(PULSESYNC_ID);
    renderDetail(PULSESYNC_ID);
    expect(screen.getAllByText("PulseSync Onboarding").length).toBeGreaterThan(0);
    if (getOpenRisksFor(PULSESYNC_ID).length === 0) {
      expect(screen.getByText(/no risks for this entity/i)).toBeInTheDocument();
    }
    // Tasks section still renders
    expect(screen.getAllByText("Tasks").length).toBeGreaterThan(0);
    const firstTask = pulseTasks[0];
    if (pulseTasks.length > 0 && firstTask !== undefined) {
      expect(screen.getByText(firstTask.title)).toBeInTheDocument();
    }
    expect(pulseEntity).toBeDefined();
  });

  it("exhaust items for the entity are fixture-bound", () => {
    renderDetail(NOVABRIDGE_ID);
    // EXH_1 belongs to NovaBridge
    expect(screen.getByText("NovaBridge legal counsel OOO notification")).toBeInTheDocument();
  });
});
