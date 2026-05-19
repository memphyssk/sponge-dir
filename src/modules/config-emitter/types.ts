/**
 * config-emitter/types.ts — this module's own types only.
 *
 * No cross-module type re-exports (modules.md:52 single-own-surface discipline).
 * Cross-module types (ValueMomentSelection, ConformedOutput, ResearchInput,
 * CustomerConfigSchema, etc.) are imported directly in emit.ts — not re-declared here.
 */

import type { ConformedOutput } from "@/modules/entity-exhaust-generator/index.js";
import type { IcpClassification } from "@/modules/icp-classifier/index.js";
import type { ResearchInput } from "@/modules/research-input/index.js";
import type { ValueMomentSelection } from "@/modules/value-moment-selector/index.js";

// ---------------------------------------------------------------------------
// EmitInput — the full inputs the emitter needs
// ---------------------------------------------------------------------------

/**
 * EmitInput — all inputs required to produce a demos/<slug>/ directory.
 *
 * shape:        ICP classification result from 4.3 icp-classifier.
 * research:     Research input from 4.2 research-adapter.
 * selection:    Ordered 1–3 scene ids from 4.4 value-moment-selector.
 * conformed:    Data-schema v2 validated payload from 4.5 entity-exhaust-generator.
 * slug:         Output directory name under demos/ (no path separators).
 * demosRootDir: Absolute path to the demos/ directory (injected; no process.cwd() in module).
 */
export type EmitInput = {
  readonly shape: IcpClassification;
  readonly research: ResearchInput;
  readonly selection: ValueMomentSelection;
  readonly conformed: ConformedOutput;
  readonly slug: string;
  readonly demosRootDir: string;
};

// ---------------------------------------------------------------------------
// EmitResult — discriminated union: success or typed error
// ---------------------------------------------------------------------------

/**
 * EmitSuccess — returned when all files were written successfully.
 *
 * writtenPaths: the absolute paths of every file written (for audit/test assertions).
 * slug:         echoes back the input slug.
 */
export type EmitSuccess = {
  readonly kind: "ok";
  readonly slug: string;
  readonly writtenPaths: readonly string[];
};

/**
 * EmitError — returned on any failure (validation, invalid slug, I/O error).
 *
 * ATOMIC guarantee: when kind is "emit-error", zero files were written or the
 * partial directory was cleaned up before returning.
 *
 * errorKind:
 *   "validation-error"  — Zod parse failed on generated config.json or data*.json
 *   "invalid-slug"      — slug contains path separators or is otherwise unsafe
 *   "io-error"          — filesystem write failed after validation passed
 */
export type EmitError = {
  readonly kind: "emit-error";
  readonly errorKind: "validation-error" | "invalid-slug" | "io-error";
  readonly message: string;
  readonly cause?: unknown;
};

/** Discriminated union result type returned by emitConfig(). */
export type EmitResult = EmitSuccess | EmitError;

// ---------------------------------------------------------------------------
// SceneEntry for config generation (internal shape mirroring scene-catalog)
// ---------------------------------------------------------------------------

/**
 * ProspectScene — one scene entry as it will appear in config.json's scenes[].
 *
 * Built from the scene-catalog entry customised with prospect-specific language.
 * id:        catalog id (e.g. "portfolio", "processes")
 * title:     prospect-tailored title (derived from research, not the generic catalog default)
 * blurb:     prospect-tailored blurb
 * thumbnail: optional (omitted when absent)
 */
export type ProspectScene = {
  readonly id: string;
  readonly title: string;
  readonly blurb: string;
  readonly thumbnail?: string;
};
