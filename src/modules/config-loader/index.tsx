/**
 * config-loader — React context provider + useCustomerConfig() hook.
 *
 * Discovers and validates per-customer demo configs at startup using
 * Vite `import.meta.glob` (static bundle, no network/fetch, no server).
 *
 * Approach: eager import.meta.glob for config.json files; lazy glob for
 * data files (parsed on-demand per slug so the happy-path is instant).
 *
 * Error→placeholder mapping (launcher.md §States + ConfigLoadError.errorKind):
 *   "not-found"        → config.json missing for slug — run customer-config skill first
 *   "schema-invalid"   → config.json present but fails Zod parsing (named field errors)
 *   "unknown-scene-id" → a scenes[].id does not resolve in the scene-catalog
 *   "data-invalid"     → a demos/<slug>/data/*.json fails domain Zod validation
 *
 * None of these cases ever throws or produces a white screen; every failure
 * returns a ConfigLoadError that the Launcher renders as a friendly placeholder.
 *
 * Public API (JSDoc below; this is the only import surface consumers bind to):
 *   ConfigLoaderProvider   — wrap the app root; accepts `slug` prop
 *   useCustomerConfig()    — hook returning ConfigLoadResult
 *   loadCustomerConfig()   — pure function (unit-testable without React)
 *
 * B-3 scope. B-1 types (CustomerConfig, ConfigLoadResult) are consumed from
 * ./types.ts — do NOT re-declare them here.
 */

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";

import {
  AgentsSchema,
  DecisionsSchema,
  EntitiesSchema,
  ExhaustSchema,
  LineageSchema,
  PlaybooksSchema,
  RisksSchema,
  TasksSchema,
} from "../data-schema/index.js";
import { fetchCustomerConfig } from "../hosting-glue/index.js";
import type { LoaderResult } from "../hosting-glue/types.js";
import { isValidSceneId } from "../scene-catalog/index.js";
import type { ConfigLoadResult, CustomerData } from "./types.js";
import { CustomerConfigSchema } from "./types.js";

// ---------------------------------------------------------------------------
// Re-export the public types so consumers only need to import from this barrel
// ---------------------------------------------------------------------------

export type {
  ConfigLoadError,
  ConfigLoadResult,
  ConfigLoadSuccess,
  ConfigSceneEntry,
  CustomerConfig,
  CustomerData,
} from "./types.js";
export {
  ConfigSceneEntrySchema,
  CUSTOMER_CONFIG_VERSION,
  CustomerConfigSchema,
} from "./types.js";

// ---------------------------------------------------------------------------
// Domain schema registry — maps filename stem to the corresponding Zod schema.
// All 8 data-schema v2 domains are covered (BOARD-V-2 frozen).
// ---------------------------------------------------------------------------

const DOMAIN_SCHEMAS = {
  entities: EntitiesSchema,
  risks: RisksSchema,
  decisions: DecisionsSchema,
  tasks: TasksSchema,
  agents: AgentsSchema,
  exhaust: ExhaustSchema,
  playbooks: PlaybooksSchema,
  lineage: LineageSchema,
} as const;

type DomainKey = keyof typeof DOMAIN_SCHEMAS;

// ---------------------------------------------------------------------------
// import.meta.glob — static bundle discovery (no fetch, no server)
//
// Pattern:  demos/<slug>/config.json   — eager (small, needed immediately)
//           demos/<slug>/data/*.json   — eager (same reasoning: static bundle,
//                                       instantaneous; lazy would add async
//                                       complexity for no real benefit at this
//                                       file size)
//
// Both globs are keyed by full path:
//   "/demos/_default/config.json"          → { default: { __configVersion: 1, … } }
//   "/demos/_default/data/entities.json"   → { default: [ … ] }
// ---------------------------------------------------------------------------

const CONFIG_GLOB = import.meta.glob("/demos/*/config.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

const DATA_GLOB = import.meta.glob("/demos/*/data/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

// ---------------------------------------------------------------------------
// loadCustomerConfig — pure loader function (no React; unit-testable directly)
//
// Accepts optional glob maps as parameters so tests can inject controlled
// fixtures without re-wiring import.meta.glob.
// ---------------------------------------------------------------------------

/**
 * loadCustomerConfig — loads + validates a customer config for the given slug.
 *
 * Pure function: no side-effects, no React, deterministic on identical inputs.
 * Tests can inject `configGlob` and `dataGlob` to avoid Vite glob resolution.
 *
 * @param slug       - The customer slug (directory name under demos/).
 * @param configGlob - Map of { path → raw JSON value } for config files.
 *                     Defaults to the Vite-bundled CONFIG_GLOB.
 * @param dataGlob   - Map of { path → raw JSON value } for data files.
 *                     Defaults to the Vite-bundled DATA_GLOB.
 * @returns ConfigLoadResult — either { status: "success", config } or a
 *          { status: "error", errorKind, message, slug } friendly placeholder.
 */
export function loadCustomerConfig(
  slug: string,
  configGlob: Record<string, unknown> = CONFIG_GLOB,
  dataGlob: Record<string, unknown> = DATA_GLOB,
): ConfigLoadResult {
  // -------------------------------------------------------------------------
  // Step 1 — locate config.json for this slug
  // -------------------------------------------------------------------------

  const configPath = `/demos/${slug}/config.json`;
  const rawConfig = configGlob[configPath];

  if (rawConfig === undefined) {
    return {
      status: "error",
      errorKind: "not-found",
      message: `config not found for slug=${slug} — run customer-config skill first`,
      slug,
    };
  }

  // -------------------------------------------------------------------------
  // Step 2 — Zod-validate config.json against CustomerConfigSchema
  // -------------------------------------------------------------------------

  const configResult = CustomerConfigSchema.safeParse(rawConfig);

  if (!configResult.success) {
    const issues = configResult.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return {
      status: "error",
      errorKind: "schema-invalid",
      message: `config.json for slug=${slug} failed validation — ${issues}`,
      slug,
    };
  }

  const config = configResult.data;

  // -------------------------------------------------------------------------
  // Step 3 — resolve each scenes[].id against the scene-catalog
  //
  // AC: unknown id is a named error (curation mistake made visible pre-demo),
  // not silent. Collect all bad ids to surface them in a single message.
  // -------------------------------------------------------------------------

  const unknownIds = config.scenes.map((s) => s.id).filter((id) => !isValidSceneId(id));

  if (unknownIds.length > 0) {
    return {
      status: "error",
      errorKind: "unknown-scene-id",
      message: `config.json for slug=${slug} references unknown scene id(s): ${unknownIds.map((id) => `"${id}"`).join(", ")} — check scene-catalog`,
      slug,
    };
  }

  // -------------------------------------------------------------------------
  // Step 4 — validate every demos/<slug>/data/*.json against the 8 domain schemas
  //
  // For each file, derive the domain key from the filename stem and pick the
  // corresponding Zod schema. Unknown filenames are skipped (future-safe).
  // A single invalid file returns a named data-invalid error.
  // Validated arrays are retained and collected into CustomerData (F1 fix —
  // previously the parsed result was discarded after the error-check loop).
  // -------------------------------------------------------------------------

  const dataPrefix = `/demos/${slug}/data/`;

  const dataEntries = Object.entries(dataGlob).filter(([path]) => path.startsWith(dataPrefix));

  // Accumulator for validated domain arrays — populated as each file passes.
  const validatedDomains: Partial<Record<DomainKey, unknown[]>> = {};

  for (const [path, rawData] of dataEntries) {
    // Derive domain key from filename: "/demos/_default/data/entities.json" → "entities"
    const filename = path.slice(dataPrefix.length); // "entities.json"
    const stem = filename.replace(/\.json$/, "") as DomainKey; // "entities"

    const schema = DOMAIN_SCHEMAS[stem];
    if (schema === undefined) {
      // Unknown domain file — skip gracefully (forward-compatible)
      continue;
    }

    // Each data file is expected to be an array of domain records
    if (!Array.isArray(rawData)) {
      return {
        status: "error",
        errorKind: "data-invalid",
        message: `data file ${filename} for slug=${slug} must be a JSON array`,
        slug,
      };
    }

    const validatedItems: unknown[] = [];
    for (let i = 0; i < rawData.length; i++) {
      const itemResult = schema.safeParse(rawData[i]);
      if (!itemResult.success) {
        const issues = itemResult.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ");
        return {
          status: "error",
          errorKind: "data-invalid",
          message: `data file ${filename}[${i}] for slug=${slug} failed ${stem} schema validation — ${issues}`,
          slug,
        };
      }
      validatedItems.push(itemResult.data);
    }

    // Retain the validated array (F1: previously discarded)
    validatedDomains[stem] = validatedItems;
  }

  // -------------------------------------------------------------------------
  // Step 5 — all checks passed; assemble CustomerData and return success
  // -------------------------------------------------------------------------

  // Each domain defaults to an empty array when no data file is present for
  // that domain (slug may legitimately omit some domains).
  const data: CustomerData = {
    entities: (validatedDomains.entities ?? []) as CustomerData["entities"],
    risks: (validatedDomains.risks ?? []) as CustomerData["risks"],
    decisions: (validatedDomains.decisions ?? []) as CustomerData["decisions"],
    tasks: (validatedDomains.tasks ?? []) as CustomerData["tasks"],
    agents: (validatedDomains.agents ?? []) as CustomerData["agents"],
    exhaust: (validatedDomains.exhaust ?? []) as CustomerData["exhaust"],
    playbooks: (validatedDomains.playbooks ?? []) as CustomerData["playbooks"],
    lineage: (validatedDomains.lineage ?? []) as CustomerData["lineage"],
  };

  return {
    status: "success",
    config,
    data,
  };
}

// ---------------------------------------------------------------------------
// S6 hosted-mode helpers
// ---------------------------------------------------------------------------

/**
 * EMPTY_DATA — zero-array CustomerData for hosted mode.
 *
 * In hosted mode only config.json is fetched (HTTP GET via fetchCustomerConfig).
 * Per-customer data/*.json files are NOT fetched over the wire in the hosted
 * path (they are served separately by the edge as needed by scene components).
 * ConfigLoadSuccess requires a `data` field (types.ts contract), so we supply
 * a valid empty bag here. Scene components that need live data use the separate
 * data-fetch path, not this bag.
 */
const EMPTY_DATA: CustomerData = {
  entities: [],
  risks: [],
  decisions: [],
  tasks: [],
  agents: [],
  exhaust: [],
  playbooks: [],
  lineage: [],
};

/**
 * loaderResultToConfigLoadResult — maps a hosting-glue LoaderResult (discriminant
 * field: `kind`) onto the existing config-loader ConfigLoadResult (discriminant
 * field: `status`).
 *
 * Mapping rationale (AC-6.2-6 — never a blank screen; surface via existing
 * typed demo error path):
 *   ok          → status:"success" — config + EMPTY_DATA (hosted mode has no
 *                 local data glob; data is not loaded in this branch).
 *   not-found   → status:"error", errorKind:"not-found" — slug unknown at origin.
 *   transport   → status:"error", errorKind:"schema-invalid" — closest existing
 *                 error kind for a non-parse, non-404 failure; message carries
 *                 the full transport detail including 401 for tokenless requests.
 *   parse-error → status:"error", errorKind:"schema-invalid" — server returned
 *                 invalid JSON or a body that fails CustomerConfigSchema.
 *
 * @param result  - The LoaderResult from fetchCustomerConfig.
 * @param slug    - The customer slug (used in error messages for not-found; the
 *                  transport/parse-error variants carry their own slug).
 * @returns ConfigLoadResult on the existing error/success surface.
 */
function loaderResultToConfigLoadResult(result: LoaderResult, slug: string): ConfigLoadResult {
  switch (result.kind) {
    case "ok":
      return { status: "success", config: result.config, data: EMPTY_DATA };

    case "not-found":
      return {
        status: "error",
        errorKind: "not-found",
        message: `config not found for slug=${result.slug} — demo not available at hosting origin`,
        slug: result.slug,
      };

    case "transport":
      return {
        status: "error",
        errorKind: "schema-invalid",
        message: `hosted config fetch failed for slug=${slug} — ${result.message}`,
        slug,
      };

    case "parse-error":
      return {
        status: "error",
        errorKind: "schema-invalid",
        message: `hosted config parse failed for slug=${result.slug} — ${result.parseErrors}`,
        slug: result.slug,
      };
  }
}

// ---------------------------------------------------------------------------
// React context
// ---------------------------------------------------------------------------

/**
 * CustomerConfigContext — internal React context for the load result.
 * Consumers use useCustomerConfig() rather than this context directly.
 */
const CustomerConfigContext = createContext<ConfigLoadResult | null>(null);

// ---------------------------------------------------------------------------
// ConfigLoaderProvider — wrap the app root (or relevant subtree)
// ---------------------------------------------------------------------------

/**
 * ConfigLoaderProvider — loads + validates the customer config for `slug`
 * and makes the result available to all descendant components via
 * useCustomerConfig().
 *
 * Loading is synchronous (static JSON bundled by Vite) — no spinner needed
 * per launcher.md §States "Loading: instant (static)".
 *
 * @param slug     - The customer slug (e.g. "_default", "goautonomous").
 * @param children - The React subtree that will consume the config.
 *
 * @example
 *   <ConfigLoaderProvider slug={customerSlug}>
 *     <App />
 *   </ConfigLoaderProvider>
 */
export function ConfigLoaderProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}): React.ReactElement {
  // -------------------------------------------------------------------------
  // Hooks are always called unconditionally (React Rules of Hooks).
  //
  // VITE_DEMO_HOSTED is a build-time constant injected by Vite; at runtime it
  // is always the same truthy/falsy value for a given build. The env flag gates
  // the EFFECT BODY and the RENDER BRANCH — not the hook call sites themselves.
  //
  // Local-mode hooks (useMemo):
  //   Always called. In hosted mode the result is computed but not consumed —
  //   this is a no-op loadCustomerConfig() call (glob maps are empty in hosted
  //   builds; returns "not-found" immediately, never rendered).
  //
  // Hosted-mode hooks (useState, useEffect):
  //   Always called. In local mode: useState returns null (never rendered);
  //   useEffect body is a no-op (early return on !VITE_DEMO_HOSTED).
  //
  // This structure ensures hooks are called in the same order on every render
  // regardless of mode — the env flag is constant per build.
  //
  // S6 / AC-6.2-2: The local path (useMemo + local provider render) is
  //   byte-for-byte unchanged from the pre-S6 code. It is reachable and
  //   exercised by ALL pre-existing tests (VITE_DEMO_HOSTED is undefined in the
  //   test environment, so the hosted branch is dead code for those tests).
  // -------------------------------------------------------------------------

  // -- Hosted-mode state (inert in local builds) ----------------------------
  const [hostedResult, setHostedResult] = useState<ConfigLoadResult | null>(null);

  useEffect(() => {
    // No-op in local builds (VITE_DEMO_HOSTED is falsy; build-time constant).
    if (!import.meta.env.VITE_DEMO_HOSTED) return;

    let cancelled = false;

    // AC-6.2-6: read window.location.search HERE (the impure call site).
    // Passed as a pure string argument to fetchCustomerConfig → appendLinkToken.
    // A 401 (tokenless sub-resource) → transport LoaderResult → mapped to the
    // existing schema-invalid error kind (loaderResultToConfigLoadResult).
    const locationSearch = typeof window !== "undefined" ? window.location.search : "";

    void fetchCustomerConfig(slug, locationSearch).then((loaderResult) => {
      if (!cancelled) {
        setHostedResult(loaderResultToConfigLoadResult(loaderResult, slug));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  // -- Local-mode result (inert in hosted builds) ---------------------------
  // useMemo: re-run only when slug changes (or glob maps change, which they
  // cannot in a static bundle — effectively runs once per slug).
  const localResult = useMemo(() => loadCustomerConfig(slug), [slug]);

  // -------------------------------------------------------------------------
  // Hosted-mode render branch (VITE_DEMO_HOSTED truthy).
  //
  // Children are NOT rendered until the async fetch has resolved, so
  // useCustomerConfig() always receives a non-null context value.
  // Returning <></> while hostedResult is null is a brief loading suspension
  // (not a blank screen — the fetch resolves and React re-renders promptly).
  // -------------------------------------------------------------------------
  if (import.meta.env.VITE_DEMO_HOSTED) {
    if (hostedResult === null) {
      // Fetch in-flight — suspend render so useCustomerConfig() is never called
      // with a null context. Cast required: the provider must return ReactElement
      // but null is valid React output (no children mounted, no blank screen).
      return null as unknown as React.ReactElement;
    }
    return (
      <CustomerConfigContext.Provider value={hostedResult}>
        {children}
      </CustomerConfigContext.Provider>
    );
  }

  // -------------------------------------------------------------------------
  // Local (non-hosted) mode — EXISTING path, byte-for-byte unchanged (AC-6.2-2).
  // -------------------------------------------------------------------------
  return (
    <CustomerConfigContext.Provider value={localResult}>{children}</CustomerConfigContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// useCustomerConfig — public hook
// ---------------------------------------------------------------------------

/**
 * useCustomerConfig — returns the ConfigLoadResult for the slug passed to
 * the nearest ConfigLoaderProvider ancestor.
 *
 * Callers check result.status before accessing result.config:
 *
 * @example
 *   const result = useCustomerConfig();
 *   if (result.status === "error") {
 *     return <ErrorPlaceholder message={result.message} />;
 *   }
 *   // result.config is CustomerConfig here
 *   return <Launcher config={result.config} />;
 *
 * @throws Error if called outside a ConfigLoaderProvider.
 */
export function useCustomerConfig(): ConfigLoadResult {
  const ctx = useContext(CustomerConfigContext);
  if (ctx === null) {
    throw new Error("useCustomerConfig() must be called inside a <ConfigLoaderProvider>");
  }
  return ctx;
}
