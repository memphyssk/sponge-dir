/**
 * config-emitter — sole public barrel (modules.md:52 single-own-surface rule).
 *
 * Exports ONLY this module's public API.  No cross-module barrel re-exports.
 *
 * Public surface:
 *   emitConfig      — pure deterministic emitter:
 *                     (EmitInput) → EmitResult
 *                     Validates before writing; atomic; idempotent byte-stable.
 *   EmitInput       — full inputs required to produce a demos/<slug>/ directory.
 *   EmitResult      — discriminated union: EmitSuccess | EmitError.
 *   EmitSuccess     — returned on success; carries writtenPaths.
 *   EmitError       — returned on any failure; zero files written.
 *
 * Consumption pattern (AC-4.7-4 chain):
 *   import { emitConfig } from "@/modules/config-emitter/index.js";
 *   import type { EmitInput, EmitResult } from "@/modules/config-emitter/index.js";
 *
 * AC-4.7-1: emits config.json (CustomerConfigSchema) + data/*.json (data-schema v2).
 * AC-4.7-2: validate-before-write; invalid → typed error, zero files written.
 * AC-4.7-3: idempotent byte-stable (deterministic serialization).
 * AC-4.7-4: emitConfig is the chain-end API; B-5 wires 4.2→4.4→4.5→4.7.
 * AC-4.7-5: emitted scenes[] are prospect-distinct; realism-policy preserved.
 *
 * @module config-emitter
 */

export { emitConfig } from "./emit.js";
export type { EmitError, EmitInput, EmitResult, EmitSuccess, ProspectScene } from "./types.js";
