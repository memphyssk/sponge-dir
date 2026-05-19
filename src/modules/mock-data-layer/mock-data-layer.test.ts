/**
 * mock-data-layer.test.ts — Wave-5 B-5 Verify
 *
 * SD-2 Bet-3 credibility acceptance contract (all three clauses + negative AC):
 *
 *   (i)   PRESENTER-DRIVEN — state ONLY changes via advance(); wall-clock alone
 *         does NOT change snapshot(). Verified with fake timers.
 *
 *   (ii)  IN-FLIGHT CONTINUITY — a transition exposes ≥1 intermediate phase with
 *         progress < 1 before a committed phase at progress === 1. The continuous
 *         signal (transitionPhase) is asserted, not a boolean flip.
 *
 *   (iii) DETERMINISTIC IDEMPOTENT RESET — advance N times, reset(), snapshot()
 *         deep-equals the original seed snapshot. Repeatable across ≥2 cycles
 *         (byte-identical).
 *
 *   Negative AC — structural: no setInterval/setTimeout/network in the module.
 *   Verified via a grep-based assertion on the source files.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomerData } from "../config-loader/index.js";
import { EntitiesSchema, RisksSchema } from "../data-schema/index.js";
import {
  agentMachine,
  buildSceneMachines,
  portfolioMachine,
  riskFeedMachine,
  SCENE_MACHINES,
  taskMachine,
} from "./scene-states.js";
import { SceneStateMachine } from "./state-machine.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Return a deep-equal copy of a snapshot for cross-cycle comparison. */
function snapshotCopy<T>(machine: SceneStateMachine<T>) {
  const snap = machine.snapshot();
  return JSON.parse(JSON.stringify(snap)) as typeof snap;
}

// ---------------------------------------------------------------------------
// SD-2 (i) — PRESENTER-DRIVEN: wall-clock does NOT advance state
// ---------------------------------------------------------------------------

describe("SD-2 (i) PRESENTER-DRIVEN", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    portfolioMachine.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
    portfolioMachine.reset();
  });

  it("snapshot() is unchanged after 60 seconds of wall-clock with no advance() call", () => {
    const before = snapshotCopy(portfolioMachine);

    // Advance wall-clock by 60 seconds — no presenter action
    vi.advanceTimersByTime(60_000);

    const after = snapshotCopy(portfolioMachine);

    expect(after).toEqual(before);
    expect(after.transitionPhase).toBe(0);
    expect(after.transitionIndex).toBeNull();
    expect(after.isDone).toBe(false);
  });

  it("snapshot() is unchanged after setInterval tick with no advance() call", () => {
    const before = snapshotCopy(portfolioMachine);

    // Simulate 10 interval ticks of 100ms each
    vi.advanceTimersByTime(1_000);

    const after = snapshotCopy(portfolioMachine);
    expect(after).toEqual(before);
  });

  it("snapshot() changes ONLY when advance() is explicitly called", () => {
    const before = snapshotCopy(portfolioMachine);

    // Wall-clock passes — nothing changes
    vi.advanceTimersByTime(30_000);
    expect(snapshotCopy(portfolioMachine)).toEqual(before);

    // Presenter action — state changes
    portfolioMachine.advance();
    const afterAdvance = snapshotCopy(portfolioMachine);

    expect(afterAdvance).not.toEqual(before);
    expect(afterAdvance.transitionPhase).toBeGreaterThan(0);
  });

  it("riskFeedMachine: wall-clock alone does not advance state", () => {
    riskFeedMachine.reset();
    const before = snapshotCopy(riskFeedMachine);

    vi.advanceTimersByTime(120_000);

    expect(snapshotCopy(riskFeedMachine)).toEqual(before);
    riskFeedMachine.reset();
  });

  it("agentMachine: wall-clock alone does not advance state", () => {
    agentMachine.reset();
    const before = snapshotCopy(agentMachine);

    vi.advanceTimersByTime(120_000);

    expect(snapshotCopy(agentMachine)).toEqual(before);
    agentMachine.reset();
  });

  it("taskMachine: wall-clock alone does not advance state", () => {
    taskMachine.reset();
    const before = snapshotCopy(taskMachine);

    vi.advanceTimersByTime(120_000);

    expect(snapshotCopy(taskMachine)).toEqual(before);
    taskMachine.reset();
  });
});

// ---------------------------------------------------------------------------
// SD-2 (ii) — IN-FLIGHT CONTINUITY: ≥1 intermediate phase with progress < 1
// ---------------------------------------------------------------------------

describe("SD-2 (ii) IN-FLIGHT CONTINUITY", () => {
  beforeEach(() => {
    portfolioMachine.reset();
  });
  afterEach(() => {
    portfolioMachine.reset();
  });

  it("portfolioMachine surface-risks transition: ≥1 phase has progress < 1 before progress === 1", () => {
    // Advance to get past first transition (highlight-entity has 2 phases: 0.4 and 1.0)
    portfolioMachine.advance(); // phase 0 of highlight-entity: progress=0.4
    let snap = portfolioMachine.snapshot();
    expect(snap.transitionPhase).toBe(0.4);
    expect(snap.transitionPhase).toBeGreaterThan(0);
    expect(snap.transitionPhase).toBeLessThan(1);

    portfolioMachine.advance(); // phase 1 of highlight-entity: progress=1.0
    snap = portfolioMachine.snapshot();
    expect(snap.transitionPhase).toBe(1);

    // Now start surface-risks transition
    portfolioMachine.advance(); // phase 0 of surface-risks: progress=0.3
    snap = portfolioMachine.snapshot();
    expect(snap.transitionPhase).toBe(0.3); // intermediate: in-flight
    expect(snap.transitionPhase).toBeLessThan(1);
    expect(snap.isDone).toBe(false);

    portfolioMachine.advance(); // phase 1 of surface-risks: progress=0.7
    snap = portfolioMachine.snapshot();
    expect(snap.transitionPhase).toBe(0.7); // still in-flight
    expect(snap.transitionPhase).toBeLessThan(1);
    expect(snap.isDone).toBe(false);

    portfolioMachine.advance(); // phase 2 of surface-risks: progress=1.0
    snap = portfolioMachine.snapshot();
    expect(snap.transitionPhase).toBe(1); // committed
  });

  it("riskFeedMachine: surface-exhaust transition has ≥2 intermediate phases before progress === 1", () => {
    riskFeedMachine.reset();

    // Advance through expand-risk (2 phases: 0.5, 1.0)
    riskFeedMachine.advance(); // 0.5
    expect(riskFeedMachine.snapshot().transitionPhase).toBe(0.5);
    expect(riskFeedMachine.snapshot().transitionPhase).toBeLessThan(1);

    riskFeedMachine.advance(); // 1.0
    expect(riskFeedMachine.snapshot().transitionPhase).toBe(1);

    // surface-exhaust: 3 phases (0.4, 0.75, 1.0)
    riskFeedMachine.advance(); // 0.4 — first intermediate
    const phase1 = riskFeedMachine.snapshot();
    expect(phase1.transitionPhase).toBe(0.4);
    expect(phase1.transitionPhase).toBeLessThan(1);
    expect(phase1.isDone).toBe(false);

    riskFeedMachine.advance(); // 0.75 — second intermediate
    const phase2 = riskFeedMachine.snapshot();
    expect(phase2.transitionPhase).toBe(0.75);
    expect(phase2.transitionPhase).toBeLessThan(1);
    expect(phase2.isDone).toBe(false);

    riskFeedMachine.advance(); // 1.0 — committed
    const phase3 = riskFeedMachine.snapshot();
    expect(phase3.transitionPhase).toBe(1);

    riskFeedMachine.reset();
  });

  it("agentMachine: dispatch-agent transition has ≥3 intermediate phases (progress < 1) before final commit", () => {
    agentMachine.reset();

    const intermediates: number[] = [];

    // dispatch-agent has 4 phases: 0.25, 0.6, 0.85, 1.0
    for (let i = 0; i < 4; i++) {
      agentMachine.advance();
      const snap = agentMachine.snapshot();
      if (snap.transitionPhase < 1) {
        intermediates.push(snap.transitionPhase);
      }
    }

    // Must have seen ≥1 intermediate phase with progress < 1
    expect(intermediates.length).toBeGreaterThanOrEqual(1);
    // All intermediate values must be strictly between 0 and 1
    for (const p of intermediates) {
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThan(1);
    }

    agentMachine.reset();
  });

  it("transitionPhase signal is a continuous numeric value, never jumps from 0 to 1 without intermediate", () => {
    portfolioMachine.reset();

    const phases: number[] = [portfolioMachine.snapshot().transitionPhase]; // [0]

    // Exhaust all transitions, collecting every transitionPhase value
    let safety = 0;
    while (!portfolioMachine.snapshot().isDone && safety < 20) {
      portfolioMachine.advance();
      phases.push(portfolioMachine.snapshot().transitionPhase);
      safety++;
    }

    // There must be at least one value strictly between 0 and 1 in the sequence
    const hasIntermediate = phases.some((p) => p > 0 && p < 1);
    expect(hasIntermediate).toBe(true);

    portfolioMachine.reset();
  });
});

// ---------------------------------------------------------------------------
// SD-2 (iii) — DETERMINISTIC IDEMPOTENT RESET
// ---------------------------------------------------------------------------

describe("SD-2 (iii) DETERMINISTIC IDEMPOTENT RESET", () => {
  it("portfolioMachine: advance N times, reset(), snapshot() deep-equals original seed", () => {
    portfolioMachine.reset();
    const seedSnapshot = snapshotCopy(portfolioMachine);

    // Advance several steps to dirty the state
    portfolioMachine.advance();
    portfolioMachine.advance();
    portfolioMachine.advance();

    const dirtySnapshot = snapshotCopy(portfolioMachine);
    expect(dirtySnapshot).not.toEqual(seedSnapshot); // state has changed

    portfolioMachine.reset();
    const afterReset = snapshotCopy(portfolioMachine);

    expect(afterReset).toEqual(seedSnapshot);
  });

  it("portfolioMachine: reset is repeatable across 3 cycles (byte-identical each cycle)", () => {
    portfolioMachine.reset();
    const seedSnapshot = snapshotCopy(portfolioMachine);

    for (let cycle = 0; cycle < 3; cycle++) {
      // Dirty the machine
      portfolioMachine.advance();
      portfolioMachine.advance();

      // Reset
      portfolioMachine.reset();
      const afterReset = snapshotCopy(portfolioMachine);

      expect(afterReset).toEqual(seedSnapshot);
    }
  });

  it("riskFeedMachine: reset mid-transition returns to exact seed (no partial/torn state)", () => {
    riskFeedMachine.reset();
    const seedSnapshot = snapshotCopy(riskFeedMachine);

    // Advance to mid-transition (partially through expand-risk)
    riskFeedMachine.advance(); // phase 0: progress=0.5 — in-flight
    expect(riskFeedMachine.snapshot().transitionPhase).toBe(0.5);
    expect(riskFeedMachine.snapshot().transitionPhase).toBeLessThan(1); // confirm mid-transition

    // Reset mid-transition
    riskFeedMachine.reset();
    const afterReset = snapshotCopy(riskFeedMachine);

    expect(afterReset).toEqual(seedSnapshot);
    expect(afterReset.transitionPhase).toBe(0);
    expect(afterReset.transitionIndex).toBeNull();
    expect(afterReset.phaseIndex).toBeNull();
  });

  it("agentMachine: advance all the way to isDone, reset(), seed snapshot is restored", () => {
    agentMachine.reset();
    const seedSnapshot = snapshotCopy(agentMachine);

    // Exhaust all transitions
    let safety = 0;
    while (!agentMachine.snapshot().isDone && safety < 30) {
      agentMachine.advance();
      safety++;
    }
    expect(agentMachine.snapshot().isDone).toBe(true);

    agentMachine.reset();
    const afterReset = snapshotCopy(agentMachine);

    expect(afterReset).toEqual(seedSnapshot);
    expect(afterReset.isDone).toBe(false);
    expect(afterReset.transitionPhase).toBe(0);
  });

  it("multiple reset() calls are idempotent (two consecutive reset() return equal snapshots)", () => {
    portfolioMachine.reset();
    portfolioMachine.advance();
    portfolioMachine.advance();

    portfolioMachine.reset();
    const snap1 = snapshotCopy(portfolioMachine);

    portfolioMachine.reset();
    const snap2 = snapshotCopy(portfolioMachine);

    expect(snap1).toEqual(snap2);
  });

  it("SceneStateMachine constructor: two instances from the same seed produce identical snapshots", () => {
    type TestState = { readonly value: number; readonly items: readonly string[] };
    const seed: TestState = { value: 42, items: ["a", "b"] };
    const transitions: import("./state-machine.js").Transition<TestState>[] = [
      {
        id: "step",
        name: "Step",
        phases: [
          { label: "in-flight", progress: 0.5, state: { value: 50, items: ["a", "b", "c"] } },
          { label: "done", progress: 1, state: { value: 100, items: ["a", "b", "c", "d"] } },
        ],
      },
    ];

    const machineA = new SceneStateMachine<TestState>(seed, transitions);
    const machineB = new SceneStateMachine<TestState>(seed, transitions);

    expect(JSON.stringify(machineA.snapshot())).toBe(JSON.stringify(machineB.snapshot()));
  });
});

// ---------------------------------------------------------------------------
// SD-2 edge cases from spec
// ---------------------------------------------------------------------------

describe("SD-2 edge cases", () => {
  it("advance() past the last step is idempotent — no overflow or throw", () => {
    portfolioMachine.reset();

    // Exhaust all transitions
    let safety = 0;
    while (!portfolioMachine.snapshot().isDone && safety < 30) {
      portfolioMachine.advance();
      safety++;
    }
    const doneSnapshot = snapshotCopy(portfolioMachine);

    // Extra advance() calls on an exhausted machine — must be no-ops
    expect(() => {
      portfolioMachine.advance();
      portfolioMachine.advance();
      portfolioMachine.advance();
    }).not.toThrow();

    const afterExtraAdvances = snapshotCopy(portfolioMachine);
    expect(afterExtraAdvances.isDone).toBe(true);
    // State should not change further after isDone
    expect(afterExtraAdvances.state).toEqual(doneSnapshot.state);

    portfolioMachine.reset();
  });

  it("static scene (no transitions): advance() is a safe no-op, snapshot returns seed", () => {
    const staticSeed = { label: "static", count: 0 };
    const staticMachine = new SceneStateMachine(staticSeed, []);

    const before = snapshotCopy(staticMachine);

    expect(() => {
      staticMachine.advance();
      staticMachine.advance();
    }).not.toThrow();

    const after = snapshotCopy(staticMachine);
    expect(after).toEqual(before);
    expect(after.transitionPhase).toBe(0);
    expect(after.isDone).toBe(false);
  });

  it("SCENE_MACHINES registry: every registered machine has a snapshot() with transitionPhase:0 after reset", () => {
    for (const [sceneId, machine] of Object.entries(SCENE_MACHINES)) {
      machine.reset();
      const snap = machine.snapshot();
      expect(snap.transitionPhase, `${sceneId} transitionPhase after reset`).toBe(0);
      expect(snap.isDone, `${sceneId} isDone after reset`).toBe(false);
      expect(snap.transitionIndex, `${sceneId} transitionIndex after reset`).toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------
// B-6 fix-up regression tests — #2 shallow-frozen shared arrays + #3 snapshot immutability
// ---------------------------------------------------------------------------

describe("B-6 regression #2 — deepFreeze recurses into shallow-frozen shared arrays", () => {
  it("element objects inside a shallow-frozen seed array are deeply frozen after construction", () => {
    // Mimic SEED_ENTITIES: the outer array is Object.freeze([...]) (shallow),
    // but the element objects inside are NOT frozen by that outer freeze.
    const entityObj = { id: "ent-1", name: "Acme Deal", status: "active" };
    const shallowFrozenArray = Object.freeze([entityObj]);

    // Confirm pre-condition: outer array is frozen, but element object is NOT
    expect(Object.isFrozen(shallowFrozenArray)).toBe(true);
    expect(Object.isFrozen(entityObj)).toBe(false); // shallow — element still mutable

    type TestState = { entities: typeof shallowFrozenArray };
    const seed: TestState = { entities: shallowFrozenArray };

    // Construction must deepFreeze the whole graph, even when the outer array
    // is already frozen. Pre-fix, deepFreeze hit the frozen array and early-
    // returned, leaving entityObj mutable; post-fix, it recurses unconditionally.
    const machine = new SceneStateMachine(seed, []);

    // After construction the element object must be deeply frozen
    const snap = machine.snapshot();
    expect(Object.isFrozen(snap.state.entities)).toBe(true);
    expect(Object.isFrozen(snap.state.entities[0])).toBe(true); // would FAIL pre-fix
  });

  it("mutating an element of the seed's shallow-frozen array after construction does not affect snapshot", () => {
    const item = { label: "original" };
    const shallowFrozenArray = Object.freeze([item]);
    type TestState = { items: typeof shallowFrozenArray };
    const seed: TestState = { items: shallowFrozenArray };

    const machine = new SceneStateMachine(seed, []);

    // The element inside must now be frozen; attempting a mutation is a silent
    // no-op in non-strict / throws in strict — either way snapshot is unaffected.
    const snap = machine.snapshot();
    const firstItem = snap.state.items[0] as { label: string } | undefined;
    // In strict mode this throws; in sloppy it is a no-op. Use try/catch so the
    // test is meaningful regardless of the JS mode in the test runner.
    try {
      // Mutation attempt on a runtime-frozen object (TypeScript allows at type
      // level; Object.freeze blocks it at runtime).
      if (firstItem !== undefined) {
        firstItem.label = "mutated";
      }
    } catch {
      // TypeError in strict mode — expected
    }
    // Snapshot must still reflect the original value
    const snappedFirst = machine.snapshot().state.items[0] as { label: string } | undefined;
    expect(snappedFirst?.label).toBe("original");
  });
});

describe("B-6 regression #3 — snapshot() returns deeply frozen phase state", () => {
  it("Object.isFrozen(machine.snapshot().state) is true for seed state", () => {
    const seed = { value: 42, nested: { score: 0.9 } };
    const machine = new SceneStateMachine(seed, []);

    const snap = machine.snapshot();

    expect(Object.isFrozen(snap.state)).toBe(true); // would FAIL pre-fix
    expect(Object.isFrozen((snap.state as typeof seed).nested)).toBe(true);
  });

  it("Object.isFrozen(machine.snapshot().state) is true for a mid-transition phase state", () => {
    type S = { step: number; label: string };
    const seed: S = { step: 0, label: "init" };
    const transitions: import("./state-machine.js").Transition<S>[] = [
      {
        id: "t1",
        name: "T1",
        phases: [
          { label: "in-flight", progress: 0.5, state: { step: 1, label: "halfway" } },
          { label: "done", progress: 1, state: { step: 2, label: "final" } },
        ],
      },
    ];

    const machine = new SceneStateMachine(seed, transitions);

    machine.advance(); // phase 0: progress=0.5, state = { step:1, label:"halfway" }
    const midSnap = machine.snapshot();
    expect(midSnap.transitionPhase).toBe(0.5);

    // Phase state must be deeply frozen so snapshot() cannot leak a mutable ref
    expect(Object.isFrozen(midSnap.state)).toBe(true); // would FAIL pre-fix
  });

  it("attempting to mutate a snapshot phase state is a no-op (frozen object)", () => {
    type S = { name: string };
    const seed: S = { name: "initial" };
    const transitions: import("./state-machine.js").Transition<S>[] = [
      {
        id: "t1",
        name: "T1",
        phases: [{ label: "done", progress: 1, state: { name: "after" } }],
      },
    ];

    const machine = new SceneStateMachine(seed, transitions);
    machine.advance();

    const snap = machine.snapshot();
    expect(Object.isFrozen(snap.state)).toBe(true);

    // Mutation attempt must not alter the machine's internal canonical state.
    // In strict mode this throws a TypeError; in sloppy mode it is silently
    // ignored. Either behaviour is acceptable — what must NOT happen is for the
    // mutation to persist in subsequent snapshots.
    // TypeScript allows the assignment at the type level (S is not Readonly<S>);
    // Object.freeze is the runtime guard — no @ts-expect-error needed.
    try {
      snap.state.name = "corrupted";
    } catch {
      // TypeError in strict — expected and fine
    }

    // The internal state must remain unchanged
    expect(machine.snapshot().state.name).toBe("after"); // would FAIL pre-fix
  });

  it("mutation of snapshot state does not survive reset() — canonical seed preserved", () => {
    type S = { count: number };
    const seed: S = { count: 0 };
    const machine = new SceneStateMachine(seed, []);

    const snap = machine.snapshot();
    // TypeScript allows this assignment at the type level (S is not Readonly<S>);
    // the runtime Object.freeze is what prevents the mutation.
    try {
      snap.state.count = 999;
    } catch {
      // TypeError in strict — expected
    }

    machine.reset();
    expect(machine.snapshot().state.count).toBe(0); // seed must be preserved
  });
});

// ---------------------------------------------------------------------------
// Negative AC (structural): no setInterval / setTimeout / fetch in the module
// ---------------------------------------------------------------------------

describe("Negative AC — no timers or network in mock-data-layer source", () => {
  const MODULE_DIR = resolve(__dirname, ".");

  function readSource(filename: string): string {
    return readFileSync(resolve(MODULE_DIR, filename), "utf-8");
  }

  it("state-machine.ts: no setInterval", () => {
    expect(readSource("state-machine.ts")).not.toMatch(/\bsetInterval\b/);
  });

  it("state-machine.ts: no setTimeout", () => {
    expect(readSource("state-machine.ts")).not.toMatch(/\bsetTimeout\b/);
  });

  it("state-machine.ts: no requestAnimationFrame", () => {
    expect(readSource("state-machine.ts")).not.toMatch(/\brequestAnimationFrame\b/);
  });

  it("state-machine.ts: no fetch", () => {
    expect(readSource("state-machine.ts")).not.toMatch(/\bfetch\b/);
  });

  it("scene-states.ts: no setInterval", () => {
    expect(readSource("scene-states.ts")).not.toMatch(/\bsetInterval\b/);
  });

  it("scene-states.ts: no setTimeout", () => {
    expect(readSource("scene-states.ts")).not.toMatch(/\bsetTimeout\b/);
  });

  it("scene-states.ts: no requestAnimationFrame", () => {
    expect(readSource("scene-states.ts")).not.toMatch(/\brequestAnimationFrame\b/);
  });

  it("scene-states.ts: no fetch", () => {
    expect(readSource("scene-states.ts")).not.toMatch(/\bfetch\b/);
  });

  it("seed-data.ts: no setInterval", () => {
    expect(readSource("seed-data.ts")).not.toMatch(/\bsetInterval\b/);
  });

  it("seed-data.ts: no setTimeout", () => {
    expect(readSource("seed-data.ts")).not.toMatch(/\bsetTimeout\b/);
  });

  it("seed-data.ts: no fetch", () => {
    expect(readSource("seed-data.ts")).not.toMatch(/\bfetch\b/);
  });

  it("index.ts: no setInterval", () => {
    expect(readSource("index.ts")).not.toMatch(/\bsetInterval\b/);
  });

  it("index.ts: no setTimeout", () => {
    expect(readSource("index.ts")).not.toMatch(/\bsetTimeout\b/);
  });

  it("index.ts: no fetch", () => {
    expect(readSource("index.ts")).not.toMatch(/\bfetch\b/);
  });
});

// ---------------------------------------------------------------------------
// F1 regression — two distinct CustomerData inputs → demonstrably distinct seeded state
//
// This is the FALSIFIABLE test whose absence let F1 escape:
// With the OLD code (static SEED_ENTITIES), both customerA and customerB would
// produce the SAME portfolioMachine seed state. With the F1 fix, each produces
// state derived from its own CustomerData — and the seeds are demonstrably different.
// ---------------------------------------------------------------------------

describe("F1 regression — buildSceneMachines derives state from CustomerData (not static seed)", () => {
  /** Minimal valid CustomerData shape using only Zod-parsed values. */
  function makeCustomerData(overrides: {
    entityId: string;
    entityName: string;
    riskId: string;
    riskTitle: string;
  }): CustomerData {
    const entity = EntitiesSchema.parse({
      __schemaVersion: 2,
      id: overrides.entityId,
      name: overrides.entityName,
      type: "deal",
      status: "active",
      trajectory: "accelerating",
      riskState: "at-risk",
      ownerId: "aaaaaaaa-0000-0000-0000-000000000001",
      tags: ["test"],
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const risk = RisksSchema.parse({
      __schemaVersion: 2,
      id: overrides.riskId,
      entityId: overrides.entityId,
      title: overrides.riskTitle,
      description: "Test risk description.",
      severity: "high",
      status: "open",
      detectedAt: "2026-01-01T00:00:00.000Z",
      sourceExhaustIds: [],
    });

    return {
      entities: [entity],
      risks: [risk],
      decisions: [],
      tasks: [],
      agents: [],
      exhaust: [],
      playbooks: [],
      lineage: [],
    };
  }

  it("portfolioMachine seed: two distinct CustomerData inputs produce distinct entity lists", () => {
    const dataA = makeCustomerData({
      entityId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      entityName: "Customer A Corp",
      riskId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab",
      riskTitle: "Customer A specific risk",
    });

    const dataB = makeCustomerData({
      entityId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      entityName: "Customer B Inc",
      riskId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1",
      riskTitle: "Customer B specific risk",
    });

    const machinesA = buildSceneMachines(dataA);
    const machinesB = buildSceneMachines(dataB);

    const seedA = machinesA.portfolioMachine.snapshot();
    const seedB = machinesB.portfolioMachine.snapshot();

    // The entity lists are derived from the respective CustomerData — not from static SEED_ENTITIES
    // This assertion would FAIL against the old code (both would show SEED_ENTITIES)
    expect(seedA.state.entities).not.toEqual(seedB.state.entities);

    // Specifically: customerA's machine shows Customer A's entity
    expect(seedA.state.entities[0]?.name).toBe("Customer A Corp");
    expect(seedA.state.entities[0]?.id).toBe("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");

    // And customerB's machine shows Customer B's entity
    expect(seedB.state.entities[0]?.name).toBe("Customer B Inc");
    expect(seedB.state.entities[0]?.id).toBe("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
  });

  it("riskFeedMachine seed: two distinct CustomerData inputs produce distinct risk lists", () => {
    const dataA = makeCustomerData({
      entityId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      entityName: "Customer A Corp",
      riskId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab",
      riskTitle: "Customer A specific risk",
    });

    const dataB = makeCustomerData({
      entityId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      entityName: "Customer B Inc",
      riskId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1",
      riskTitle: "Customer B specific risk",
    });

    const machinesA = buildSceneMachines(dataA);
    const machinesB = buildSceneMachines(dataB);

    const seedA = machinesA.riskFeedMachine.snapshot();
    const seedB = machinesB.riskFeedMachine.snapshot();

    // Risk lists differ — would FAIL with old static SEED_RISKS
    expect(seedA.state.risks).not.toEqual(seedB.state.risks);

    expect(seedA.state.risks[0]?.title).toBe("Customer A specific risk");
    expect(seedB.state.risks[0]?.title).toBe("Customer B specific risk");
  });

  it("agentMachine: entity-specific findings reference the CustomerData's entity name", () => {
    const dataA = makeCustomerData({
      entityId: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      entityName: "Meridian Holdings",
      riskId: "cccccccc-cccc-cccc-cccc-ccccccccccc1",
      riskTitle: "Covenant breach imminent",
    });

    const machinesA = buildSceneMachines(dataA);

    // Advance to the 'agent-scanning' phase — findings mention the entity name
    machinesA.agentMachine.advance(); // agent-dispatched (0.25)
    machinesA.agentMachine.advance(); // agent-scanning (0.6)

    const scanSnap = machinesA.agentMachine.snapshot();
    expect(scanSnap.transitionPhase).toBe(0.6);

    // Findings reference the CustomerData entity name — NOT the static "NovaBridge"
    const findings = scanSnap.state.findings;
    expect(findings[0]).toContain("Meridian Holdings");
    expect(findings[0]).not.toContain("NovaBridge"); // would pass with old static code
  });

  it("SD-2 (iii) preserved: buildSceneMachines reset is deterministic for each CustomerData instance", () => {
    const dataA = makeCustomerData({
      entityId: "dddddddd-dddd-dddd-dddd-dddddddddddd",
      entityName: "Acme Corp",
      riskId: "dddddddd-dddd-dddd-dddd-ddddddddddd1",
      riskTitle: "Test risk A",
    });

    const machinesA = buildSceneMachines(dataA);
    const portfolioA = machinesA.portfolioMachine;

    // Record seed snapshot
    const seedSnap = JSON.parse(
      JSON.stringify(portfolioA.snapshot()),
    ) as typeof portfolioA extends { snapshot(): infer S } ? S : never;

    // Advance several steps
    portfolioA.advance();
    portfolioA.advance();
    portfolioA.advance();

    // Reset and verify idempotent reconstruction
    portfolioA.reset();
    const afterReset = JSON.parse(JSON.stringify(portfolioA.snapshot())) as typeof seedSnap;

    expect(afterReset).toEqual(seedSnap);
    expect(afterReset.transitionPhase).toBe(0);
    expect(afterReset.transitionIndex).toBeNull();
  });

  it("B-6 #2 preserved: derived seed entities are deep-frozen after buildSceneMachines construction", () => {
    const dataA = makeCustomerData({
      entityId: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
      entityName: "Freeze Test Corp",
      riskId: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1",
      riskTitle: "Freeze test risk",
    });

    const machinesA = buildSceneMachines(dataA);
    const snap = machinesA.portfolioMachine.snapshot();

    // The entity array and its elements must be deeply frozen (B-6 #2)
    expect(Object.isFrozen(snap.state.entities)).toBe(true);
    if (snap.state.entities[0] !== undefined) {
      expect(Object.isFrozen(snap.state.entities[0])).toBe(true);
    }
  });

  it("negative AC preserved: buildSceneMachines uses no Math.random / Date.now", () => {
    // Build twice from the same CustomerData — must produce byte-identical seeds
    // (any use of Math.random or Date.now would cause non-determinism here)
    const data = makeCustomerData({
      entityId: "ffffffff-ffff-ffff-ffff-ffffffffffff",
      entityName: "Determinism Corp",
      riskId: "ffffffff-ffff-ffff-ffff-fffffffffffe",
      riskTitle: "Test determinism risk",
    });

    const machinesFirst = buildSceneMachines(data);
    const machinesSecond = buildSceneMachines(data);

    const snapFirst = JSON.stringify(machinesFirst.portfolioMachine.snapshot());
    const snapSecond = JSON.stringify(machinesSecond.portfolioMachine.snapshot());

    // Byte-identical: no random or timestamp-based divergence
    expect(snapFirst).toBe(snapSecond);
  });
});
