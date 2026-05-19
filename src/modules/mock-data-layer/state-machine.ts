/**
 * mock-data-layer/state-machine.ts — SD-2 Bet-3 credibility state machine engine.
 *
 * Design decisions (all three SD-2 AC locked here):
 *
 * (i)  PRESENTER-DRIVEN progression — `advance()` is the ONLY mechanism that
 *      moves state forward. No timer callbacks, no autoplay loop.
 *      A presenter controls the beat.
 *
 * (ii) IN-FLIGHT CONTINUITY — each Transition defines one or more `phases`
 *      (named intermediate states with a numeric `progress` value 0–1). When
 *      the machine is mid-transition, `snapshot.transitionPhase` is > 0 and
 *      < 1, and `snapshot.state` carries the intermediate shape — never an
 *      instant before→after boolean flip. Consumers animate or interpolate
 *      off `transitionPhase`.
 *
 * (iii) DETERMINISTIC IDEMPOTENT RESET — `reset()` reconstructs from the
 *       frozen seed passed at construction. The seed is deep-frozen at init
 *       so no mutation can drift the source. Two successive `reset()` calls
 *       return structurally equal snapshots.
 *
 * NEGATIVE AC (SD-2): no live data, no LLM, no backend, no network. The engine
 * is a pure in-memory state machine; only `advance()` drives it.
 */

// ---------------------------------------------------------------------------
// Phase descriptor — one intermediate step inside a Transition
// ---------------------------------------------------------------------------

/**
 * TransitionPhase<TState> — one observable moment inside a transition.
 *
 * `progress` is the canonical continuity signal (0 = transition just started,
 * 1 = transition fully committed). Consumers use it for CSS animations or
 * opacity ramps; they never depend on boolean flags for in-flight detection.
 *
 * `state` is the scene state snapshot that should be rendered during this
 * phase. It may be a partial merge (e.g., a risk appearing mid-scan before
 * the confidence score settles).
 */
export type TransitionPhase<TState> = {
  /** Human-readable label for tests and devtools. */
  readonly label: string;
  /**
   * Fractional progress within [0, 1] inclusive.
   * 0 = transition just entered; 1 = transition complete.
   * Intermediate phases carry values in (0, 1) so consumers always have
   * a continuous progress signal — never an instant before→after snap.
   */
  readonly progress: number;
  /** The scene state to expose while this phase is active. */
  readonly state: TState;
};

// ---------------------------------------------------------------------------
// Transition descriptor — a named transition with ordered phases
// ---------------------------------------------------------------------------

/**
 * Transition<TState> — a named, ordered list of phases.
 *
 * A single `advance()` call moves to the NEXT phase. When the final phase
 * is reached, the state is committed and the transition is done.
 *
 * Design rationale: phases let the presenter pause at each meaningful
 * intermediate moment (e.g. "loading…", "partial results…", "done").
 * This gives the presenter control over the narrative cadence on a
 * live screen-share without any timer side-effects.
 */
export type Transition<TState> = {
  /** Stable identifier for this transition step (used in tests). */
  readonly id: string;
  /** Human-readable name for presenter tooling and devtools. */
  readonly name: string;
  /**
   * Ordered list of intermediate phases. Must have at least one entry.
   * The first phase has progress > 0 (transition in flight); the last
   * phase has progress === 1 (transition committed, ready for next step).
   */
  readonly phases: readonly [TransitionPhase<TState>, ...TransitionPhase<TState>[]];
};

// ---------------------------------------------------------------------------
// Machine snapshot — what consumers observe at any point in time
// ---------------------------------------------------------------------------

/**
 * MachineSnapshot<TState> — the observable snapshot of the state machine.
 *
 * Consumers read `state` to render scene content and `transitionPhase`
 * to drive animations. They call `advance()` to move to the next phase.
 */
export type MachineSnapshot<TState> = {
  /** Current scene state (the seed, an intermediate phase state, or the committed state). */
  readonly state: TState;
  /**
   * Index into the transitions array — which named step is active (0-based).
   * `null` when no transition has been started yet (machine is at seed state).
   */
  readonly transitionIndex: number | null;
  /**
   * Index of the current phase within the active transition (0-based).
   * `null` when no transition is in flight.
   */
  readonly phaseIndex: number | null;
  /**
   * Fractional progress of the current transition phase [0, 1].
   * 0.0 = machine is at seed state (no transition started).
   * > 0 and < 1 = in-flight continuity (SD-2 ii).
   * 1.0 = transition phase is fully committed.
   *
   * This is the canonical signal for animation / interpolation consumers.
   * It is NEVER undefined — always a number.
   */
  readonly transitionPhase: number;
  /**
   * When true, all transitions have been exhausted (presenter advanced past
   * the last step). `advance()` is a safe no-op in this state.
   */
  readonly isDone: boolean;
  /**
   * Human-readable label for the current phase.
   * Useful for devtools, test assertions, and presenter overlay.
   */
  readonly phaseLabel: string | null;
};

// ---------------------------------------------------------------------------
// SceneStateMachine — the typed state machine class
// ---------------------------------------------------------------------------

/**
 * SceneStateMachine<TState> — immutable-snapshot, presenter-driven state machine.
 *
 * Usage:
 *   const machine = new SceneStateMachine(seedState, transitions);
 *   machine.snapshot(); // → { state: seedState, transitionPhase: 0, isDone: false }
 *   machine.advance();  // → moves to first phase of first transition
 *   machine.advance();  // → moves to next phase (or next transition)
 *   machine.reset();    // → returns to exact seed state (idempotent)
 *
 * SD-2 guarantees:
 *   (i)  Only `advance()` moves state — no internal timer or autoplay.
 *   (ii) `transitionPhase` is in (0, 1) while in-flight; never an instant snap.
 *   (iii) `reset()` reconstructs from the frozen seed — byte-identical each call.
 */
export class SceneStateMachine<TState> {
  /** Deep-frozen seed state — never mutated after construction. */
  private readonly _seed: TState;
  /** Ordered transition descriptors — frozen at construction. */
  private readonly _transitions: readonly Transition<TState>[];

  // Mutable cursor state — mutated only by advance() and reset()
  private _transitionIndex: number | null = null;
  private _phaseIndex: number | null = null;
  private _currentState: TState;

  /**
   * @param seed        - The initial (seeded) scene state. Deep-frozen at construction.
   * @param transitions - Ordered list of named transitions. May be empty (static scene).
   */
  constructor(seed: TState, transitions: readonly Transition<TState>[]) {
    // Deep-freeze the seed so no caller can mutate the source between resets
    this._seed = deepFreeze(seed);
    // Deep-freeze the entire transition graph — not just a shallow freeze of the
    // transitions array. Each transition's phases and their .state objects are
    // authored in scene-states.ts without any freeze; leaving them unfrozen means
    // snapshot() leaks a mutable reference (_currentState is set to phase.state
    // directly). A consumer mutating snapshot().state.x would corrupt the
    // module-singleton machine's canonical transition definition permanently —
    // surviving reset() and every subsequent scene revisit. deepFreeze recurses
    // into every transition → every phase → every phase.state unconditionally.
    // Because deepFreeze no longer has the Object.isFrozen early-return (#2 fix),
    // it is safe to apply here: calling Object.freeze on an already-frozen value
    // is a harmless no-op, so the call is idempotent across multiple machines
    // sharing the same transition descriptors.
    this._transitions = deepFreeze([...transitions]);
    this._currentState = this._seed;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * snapshot() — returns the current machine snapshot.
   *
   * Pure: no side-effects; safe to call repeatedly.
   */
  snapshot(): MachineSnapshot<TState> {
    const tIdx = this._transitionIndex;
    const pIdx = this._phaseIndex;

    if (tIdx === null || pIdx === null) {
      return {
        state: this._currentState,
        transitionIndex: null,
        phaseIndex: null,
        transitionPhase: 0,
        isDone: false,
        phaseLabel: null,
      };
    }

    const transition = this._transitions[tIdx];
    const isDone = tIdx >= this._transitions.length;

    if (isDone || transition === undefined) {
      return {
        state: this._currentState,
        transitionIndex: tIdx,
        phaseIndex: pIdx,
        transitionPhase: 1,
        isDone: true,
        phaseLabel: null,
      };
    }

    const phase = transition.phases[pIdx];
    if (phase === undefined) {
      // Phase index out of bounds — treat as done
      return {
        state: this._currentState,
        transitionIndex: tIdx,
        phaseIndex: pIdx,
        transitionPhase: 1,
        isDone: true,
        phaseLabel: null,
      };
    }

    return {
      state: this._currentState,
      transitionIndex: tIdx,
      phaseIndex: pIdx,
      transitionPhase: phase.progress,
      isDone: false,
      phaseLabel: phase.label,
    };
  }

  /**
   * advance() — move to the next phase of the current transition, or to the
   * first phase of the next transition.
   *
   * SD-2 (i): this is the ONLY progression mechanism — no timer, no autoplay.
   * SD-2 (ii): after advance(), `snapshot().transitionPhase` is > 0 (in-flight)
   *            until the last phase of the last transition (progress === 1, isDone true).
   *
   * Edge cases (from spec):
   *   - `advance()` past the last step → idempotent no-op (no overflow/throw).
   *   - Static scene (no transitions) → advance() is a safe no-op.
   *   - Double-invoked (fast clicks) → deterministic, not racy (synchronous single-call).
   */
  advance(): void {
    // No transitions defined → static scene, safe no-op
    if (this._transitions.length === 0) return;

    // Not yet started → enter first transition, first phase
    if (this._transitionIndex === null) {
      this._transitionIndex = 0;
      this._phaseIndex = 0;
      this._applyCurrentPhase();
      return;
    }

    const tIdx = this._transitionIndex;
    const pIdx = this._phaseIndex ?? 0;

    // Already exhausted → idempotent no-op (spec: advance past last step = no-op)
    if (tIdx >= this._transitions.length) return;

    const transition = this._transitions[tIdx];
    if (transition === undefined) return;

    const nextPhaseIdx = pIdx + 1;

    if (nextPhaseIdx < transition.phases.length) {
      // Move to next phase within the same transition
      this._phaseIndex = nextPhaseIdx;
      this._applyCurrentPhase();
    } else {
      // Current transition fully consumed → move to next transition's first phase
      const nextTIdx = tIdx + 1;
      if (nextTIdx < this._transitions.length) {
        this._transitionIndex = nextTIdx;
        this._phaseIndex = 0;
        this._applyCurrentPhase();
      } else {
        // All transitions exhausted — mark isDone (cursor stays at last valid position)
        this._transitionIndex = this._transitions.length; // sentinel: out-of-bounds
        this._phaseIndex = 0;
        // State remains at the last committed phase state (already applied)
      }
    }
  }

  /**
   * reset() — return the machine to its exact initial seed state.
   *
   * SD-2 (iii): DETERMINISTIC IDEMPOTENT RESET — every call returns a
   * byte-identical snapshot. The seed is deep-frozen so no mutation can
   * drift it between takes.
   *
   * Calling reset() mid-transition → machine returns to seed state (no partial/torn).
   */
  reset(): void {
    this._transitionIndex = null;
    this._phaseIndex = null;
    this._currentState = this._seed;
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /** Apply the state from the current (tIdx, pIdx) phase to _currentState. */
  private _applyCurrentPhase(): void {
    const tIdx = this._transitionIndex;
    const pIdx = this._phaseIndex;
    if (tIdx === null || pIdx === null) return;

    const transition = this._transitions[tIdx];
    if (transition === undefined) return;

    const phase = transition.phases[pIdx];
    if (phase === undefined) return;

    this._currentState = phase.state;
  }
}

// ---------------------------------------------------------------------------
// deepFreeze — recursive freeze utility (no third-party dep)
// ---------------------------------------------------------------------------

/**
 * deepFreeze — recursively Object.freeze() a value so nested objects cannot
 * be mutated. Used to protect the seed state and the full transition graph
 * from caller drift.
 *
 * Always recurses unconditionally — even if the top-level object is already
 * frozen (e.g. a shallow-frozen shared array such as SEED_ENTITIES). A
 * shallow freeze only locks the container; element objects inside a
 * shallow-frozen array are still mutable until deepFreeze reaches and freezes
 * them. Calling Object.freeze on an already-frozen object or array is a
 * harmless idempotent no-op (no TypeError — we never assign into properties;
 * we only read + recurse). This makes deepFreeze genuinely deep AND safe to
 * call on any shared reference regardless of prior freeze state.
 *
 * Only freezes plain objects and arrays — primitives and class instances
 * are returned as-is (class instances have their own encapsulation).
 */
function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  // NOTE: No Object.isFrozen early-return here. A shallow-frozen container
  // (e.g. Object.freeze([...])) has unfrozen element objects inside; skipping
  // recursion on a frozen container would leave those elements mutable.
  // Object.freeze on an already-frozen object is a harmless no-op.
  if (Array.isArray(value)) {
    // Recurse into elements BEFORE freezing the array (no assignment needed)
    (value as unknown[]).forEach(deepFreeze);
    return Object.freeze(value) as T;
  }
  const obj = value as Record<string, unknown>;
  // Recurse into values BEFORE freezing the object — NO assignment back into obj
  Object.keys(obj).forEach((key) => {
    deepFreeze(obj[key]);
  });
  return Object.freeze(obj) as T;
}
