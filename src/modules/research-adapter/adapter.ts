/**
 * research-adapter/adapter.ts — provider-agnostic conformer (4.2, WD-W8-3).
 *
 * Responsibility: take a raw research payload (from an injected provider-call fn
 * or a pre-captured payload) and conform it to ResearchInputSchema so that
 * ResearchInputSchema.parse(out) succeeds and __researchInputVersion === RESEARCH_INPUT_VERSION.
 *
 * The Gemini generateContent call is HOST-SIDE only (@google/genai never imported here).
 * The injected ProviderCallFn seam makes tests fully mockable (AC-4.2-4/6).
 */

import { RESEARCH_INPUT_VERSION, ResearchInputSchema } from "@/modules/research-input/index.js";
import { buildCacheKey, moduleCache } from "./cache.js";
import { checkCostCeiling, resolveCostCeilingConfig } from "./cost-ceiling.js";
import type {
  AdaptMalformedResponse,
  AdaptOptions,
  AdaptProviderFailure,
  AdaptResult,
  RawResearchPayload,
} from "./types.js";

// ---------------------------------------------------------------------------
// Raw payload → ResearchInput conformer
// ---------------------------------------------------------------------------

/**
 * Derive a URL-safe slug from the company name or fallback to the URL hostname.
 * Pure / deterministic — no locale, no random.
 *
 * Safe fallback: when `name` is absent and `url` is unparseable (bare domain or
 * empty string), the raw `url` value is used as the slug base instead of
 * throwing. The `.replace` chain sanitizes any non-alphanumeric characters so
 * the result is always a valid slug string.
 *
 * TOTAL FUNCTION (close by construction — founder-authorized, B-6):
 * `name` is declared `string | undefined` but the call site may receive any
 * runtime value (falsy non-nullish, wrong-type object, etc.) due to unguarded
 * provider payloads.  Any non-string `name` — including `null`, `false`, `0`,
 * `NaN`, `{}`, `[]`, functions, or Symbols — is coerced to `undefined` at
 * entry so it falls through to the URL-hostname path, which is itself already
 * try/catch-guarded with a string fallback.  `.toLowerCase()` and `.replace()`
 * therefore operate on a guaranteed string for EVERY possible (name, url) pair.
 */
function deriveSlug(name: string | undefined, url: string): string {
  // Defense-in-depth: coerce any non-string name to undefined so the
  // URL-hostname fallback is always reached for non-string inputs.
  // This closes the throw-class for ALL non-string name values (null, false,
  // 0, NaN, objects, arrays, functions, symbols, etc.).
  const safeName: string | undefined = typeof name === "string" ? name : undefined;

  let base: string;
  if (safeName !== undefined) {
    base = safeName;
  } else {
    try {
      base = new URL(url).hostname;
    } catch {
      // Unparseable URL (bare domain, empty string, etc.) — use raw value as
      // slug base; the replace chain below will sanitize it.
      base = typeof url === "string" ? url : "";
    }
  }
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/**
 * Conform a RawResearchPayload to a versioned ResearchInput object.
 *
 * AC-4.2-2: every source carries provenance — grounded → "verified-public",
 * ungroundable → "generated-scenario", never absent.
 *
 * AC-4.2-3: imports and conforms to W1 barrel; no hand-redeclare, no z.any().
 *
 * Returns `{ ok: true; conformed: unknown }` on success, or
 * `{ ok: false; failure: AdaptMalformedResponse }` when:
 *   - the provider returned a non-object resolved value (null/undefined/primitive/array), OR
 *   - the prospectUrl is unparseable AND companyName is absent (cannot derive identity).
 */
function conformPayload(
  raw: RawResearchPayload,
): { ok: true; conformed: unknown } | { ok: false; failure: AdaptMalformedResponse } {
  // C-2-SIBLING CLASS-CLOSURE (founder-authorized, B-6 iter-3):
  // Guard `raw` ITSELF before ANY `raw.*` access. The providerCall may RESOLVE
  // (not throw) null / undefined / a primitive / an array — callProvider's
  // try/catch does NOT catch resolved values, so outcome.ok === true and
  // outcome.payload carries the bad value. Mirroring the exact defensive pattern
  // in entity-exhaust-generator/conform.ts conformEntity/conformExhaust/etc.:
  //   `if (raw === null || typeof raw !== "object" || Array.isArray(raw))`
  // Any non-plain-object → typed malformed-response; never throws.
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      failure: {
        kind: "malformed-response",
        parseErrors: ["payload: provider returned a non-object response"],
      } satisfies AdaptMalformedResponse,
    };
  }

  // C-2 CLASS-COMPLETE: guard the ENTIRE groundedSources access against all
  // malformed provider shapes. `?? []` only coalesces null/undefined; a non-array
  // truthy (string, number, object, …) would pass through and cause
  // `.map is not a function` at the call site. Use Array.isArray() so any
  // non-array value — including wrong-type non-null/undefined — collapses to [].
  const rawSources = raw.groundedSources;
  const groundedSources = Array.isArray(rawSources) ? rawSources : [];

  // Within a well-typed array, provider payloads can still carry null / non-object
  // elements (e.g. `[{url:"…",provenance:"verified-public"}, null]`). Filter to
  // only entries that are non-null objects before mapping — null/primitive elements
  // are silently skipped (they carry no usable provenance or URL).
  const validSources = groundedSources.filter(
    (s): s is NonNullable<(typeof groundedSources)[number]> => s !== null && typeof s === "object",
  );

  // When no grounded sources exist, emit a single generated-scenario source
  // so the sources array is non-empty and provenance is never absent.
  const sources =
    validSources.length > 0
      ? validSources.map((s) => ({
          url: s.url,
          provenance: s.provenance,
          ...(s.label !== undefined ? { label: s.label } : {}),
        }))
      : [
          {
            url: raw.prospectUrl,
            provenance: "generated-scenario" as const,
            label: "Unverified — no grounded sources returned by provider",
          },
        ];

  // Guard: resolve companyName from URL hostname only when companyName is absent.
  // If the URL is also unparseable, return a typed malformed-response rather
  // than throwing (AC-4.2-6 — adapt() must never throw).
  let companyName: string;
  if (raw.companyName !== undefined) {
    companyName = raw.companyName;
  } else {
    try {
      companyName = new URL(raw.prospectUrl).hostname;
    } catch {
      return {
        ok: false,
        failure: {
          kind: "malformed-response",
          parseErrors: [
            `identity.url: prospectUrl "${raw.prospectUrl}" is not a valid URL and companyName is absent — cannot derive company identity`,
          ],
        } satisfies AdaptMalformedResponse,
      };
    }
  }

  // B-6 call-site guard: only pass name to deriveSlug when it is a non-empty
  // string.  `??` coalesces null/undefined but passes through falsy non-nullish
  // values (false, 0, NaN, "") and non-strings (objects, arrays).  The typeof
  // guard closes the class at the call site; deriveSlug itself is also total.
  const rawSlugName = raw.companySlug ?? raw.companyName;
  const slugName =
    typeof rawSlugName === "string" && rawSlugName.length > 0 ? rawSlugName : undefined;
  const slug = deriveSlug(slugName, typeof raw.prospectUrl === "string" ? raw.prospectUrl : "");

  return {
    ok: true,
    conformed: {
      __researchInputVersion: RESEARCH_INPUT_VERSION,
      identity: {
        name: companyName,
        url: raw.prospectUrl,
        slug,
      },
      industrySignals: {
        ...(raw.primaryVertical !== undefined ? { primaryVertical: raw.primaryVertical } : {}),
        ...(raw.subVerticals !== undefined ? { subVerticals: raw.subVerticals } : {}),
        ...(raw.isMultiClientOperator !== undefined
          ? { isMultiClientOperator: raw.isMultiClientOperator }
          : {}),
      },
      integrationSignals: {
        ...(raw.detectedTools !== undefined ? { detectedTools: raw.detectedTools } : {}),
        ...(raw.hasIntegrationsPage !== undefined
          ? { hasIntegrationsPage: raw.hasIntegrationsPage }
          : {}),
        ...(raw.integrationsPageUrl !== undefined
          ? { integrationsPageUrl: raw.integrationsPageUrl }
          : {}),
      },
      scaleSignals: {
        ...(raw.headcountBand !== undefined ? { headcountBand: raw.headcountBand } : {}),
        ...(raw.estimatedEntityCount !== undefined
          ? { estimatedEntityCount: raw.estimatedEntityCount }
          : {}),
        ...(raw.hasDedicatedOpsRoles !== undefined
          ? { hasDedicatedOpsRoles: raw.hasDedicatedOpsRoles }
          : {}),
        ...(raw.servesExternalClients !== undefined
          ? { servesExternalClients: raw.servesExternalClients }
          : {}),
      },
      presenterContext: {
        ...(raw.presenterNotes !== undefined ? { notes: raw.presenterNotes } : {}),
        ...(raw.demoAngleHint !== undefined ? { demoAngleHint: raw.demoAngleHint } : {}),
      },
      sources,
    },
  };
}

// ---------------------------------------------------------------------------
// Provider call wrapper — typed degradable failure (AC-4.2-6)
// ---------------------------------------------------------------------------

type ProviderCallOutcome =
  | { ok: true; payload: RawResearchPayload }
  | { ok: false; failure: AdaptProviderFailure };

async function callProvider(
  providerCall: NonNullable<AdaptOptions["providerCall"]>,
  prospectUrl: string,
  context: string | undefined,
): Promise<ProviderCallOutcome> {
  try {
    const payload = await providerCall(prospectUrl, context);
    return { ok: true, payload };
  } catch (err: unknown) {
    // Classify the error as a typed provider failure (AC-4.2-6).
    // Never return a silent empty ResearchInput.
    const isError = err instanceof Error;
    const message = isError ? err.message : String(err);

    // Heuristic HTTP status extraction from error message or a well-known
    // property set by provider SDKs.
    let statusCode = 0;
    if (isError) {
      const match = /\b(5\d{2}|429)\b/.exec(message);
      if (match?.[0] !== undefined) {
        statusCode = Number(match[0]);
      }
    }

    return {
      ok: false,
      failure: {
        kind: "provider-failure",
        statusCode,
        message,
        fallback: "manual-brief",
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Main adapt() function
// ---------------------------------------------------------------------------

/**
 * adapt() — the single entry point of the research-adapter module.
 *
 * Execution order (per spec):
 *   1. Cost-ceiling check BEFORE any provider call (AC-4.2-5).
 *   2. Cache lookup — return cached ResearchInput if hit (AC-4.2-4).
 *   3. Provider call via injected fn — typed failure on error (AC-4.2-6).
 *   4. Conform raw payload → ResearchInputSchema.parse() (AC-4.2-1/2/3).
 *   5. Cache store + return AdaptSuccess.
 */
export async function adapt(options: AdaptOptions): Promise<AdaptResult> {
  const { prospectUrl, context, icpShapeHint, providerCall, costCeiling } = options;

  // Step 1 — cost ceiling (AC-4.2-5): check BEFORE provider call.
  const ceilingConfig = resolveCostCeilingConfig(costCeiling);
  const ceilingAbort = checkCostCeiling(ceilingConfig);
  if (ceilingAbort !== null) {
    return ceilingAbort;
  }

  // Step 2 — cache lookup (AC-4.2-4).
  const cacheKey = buildCacheKey(prospectUrl, context, icpShapeHint);
  const cached = moduleCache.get(cacheKey);
  if (cached !== undefined) {
    return { kind: "success", researchInput: cached, fromCache: true };
  }

  // Step 3 — provider call via injected fn (AC-4.2-6).
  if (providerCall === undefined) {
    // No injected provider — cannot make a call; return typed failure.
    return {
      kind: "provider-failure",
      statusCode: 0,
      message: "No providerCall injected; cannot execute research call.",
      fallback: "manual-brief",
    };
  }

  const outcome = await callProvider(providerCall, prospectUrl, context);
  if (!outcome.ok) {
    return outcome.failure;
  }

  // Step 4 — conform payload → ResearchInputSchema.parse() (AC-4.2-1/2/3).
  // conformPayload returns a discriminated result; an unparseable prospectUrl with
  // absent companyName surfaces as AdaptMalformedResponse without ever throwing.
  const conformResult = conformPayload(outcome.payload);
  if (!conformResult.ok) {
    return conformResult.failure;
  }
  const parsed = ResearchInputSchema.safeParse(conformResult.conformed);
  if (!parsed.success) {
    return {
      kind: "malformed-response",
      parseErrors: parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
    } satisfies AdaptMalformedResponse;
  }

  // Step 5 — cache store + return success.
  const researchInput = parsed.data;
  moduleCache.set(cacheKey, researchInput);
  return { kind: "success", researchInput, fromCache: false };
}
