/**
 * api/telemetry.ts — Vercel Edge Function: telemetry ingest boundary.
 *
 * Runtime: Vercel Edge (V8 isolate — same class as middleware.ts).
 * Path: POST /api/telemetry
 *
 * Responsibilities (B-3 / S5, wave-15):
 *   - Accept POST of TelemetryEvent[] body.
 *   - Validate against the LOCKED B-1 TelemetryEventsSchema at the boundary.
 *   - Malformed / non-JSON / oversized / wrong-schemaVersion / negative-dwellMs
 *     → typed 4xx (never throws, never returns 5xx).
 *   - Valid body → 202 Accepted + one structured console.log of the validated events.
 *   - NO persistence, NO @vercel/kv, NO datastore (AC-6.6-5 / Bet-3).
 *   - NO GET / query / read / aggregation / dashboard surface (AC-6.6-6 fence).
 *
 * DEV-W15-2 (BINDING):
 *   After TelemetryEventsSchema.parse() succeeds, emit exactly ONE console.log
 *   of the validated TelemetryEvent[] array. The logged value is ONLY the
 *   post-validation, post-.parse() object — it NEVER contains the raw request
 *   body, any pre-validation payload, the raw ?token= query param value, any
 *   Authorization header value, or DEMO_TOKEN_SECRET. This is a structural
 *   guarantee: .parse() returns only the Zod-typed fields (schemaVersion, kind,
 *   sceneId, enteredAt/dwellMs, attribution id/slug) and strips everything else.
 *   The log statement itself is wrapped in try/catch so it can never throw or
 *   cause a 5xx (post-validation, fail-safe).
 *
 * AC-6.6-4 size/count caps (documented):
 *   MAX_BODY_BYTES = 65_536 (64 KiB) — reject oversized payloads before JSON parse.
 *   MAX_EVENT_COUNT = 100 — reject arrays exceeding this length after JSON parse.
 *   Both caps return 413 (Payload Too Large) with a structured error body.
 *
 * UNEXERCISED-B3: The live Vercel network hop (actual POST to a deployed
 * /api/telemetry endpoint) is not exercised in this wave. No Vercel deploy
 * credentials exist in-sandbox. Done-criteria bind to in-env boundary tests
 * (this file + api/telemetry.test.ts) per PRODUCT-PRINCIPLES r2. The M7
 * telemetry-collector durable sink is M7-DEFERRED.
 *
 * S6/B-5 vercel.json routing note (DO NOT EDIT HERE — S6 owns vercel.json):
 *   S6 must add an explicit passthrough rewrite for /api/telemetry BEFORE the
 *   SPA catch-all "/(.*)" → "/index.html" entry (obs-1539-class ordering).
 *   Without it, Vercel rewrites the function path to index.html and the POST
 *   never reaches the Edge Function. S6 entry:
 *     { "source": "/api/telemetry", "destination": "/api/telemetry" }
 *   must be inserted before the catch-all in vercel.json rewrites array.
 */

// Relative (NOT the `@/` Vite/tsconfig alias): Vercel's serverless/edge
// function bundler does not apply Vite or tsconfig `paths`, so an aliased
// import fails the Edge build ("referencing unsupported modules"). Relative
// resolves identically for Vite/Vitest/tsc. (middleware.ts uses `./src/...`
// for the same reason — UNEXERCISED-B3 constraint surfaced on first M6 deploy.)
import {
  type TelemetryEvent,
  TelemetryEventsSchema,
} from "../src/modules/telemetry-ingest/contract.js";

// ---------------------------------------------------------------------------
// Runtime declaration — Vercel Edge Function (V8 isolate, Web API surface).
// Same runtime class as middleware.ts (same-class-sibling per BUILD-PRINCIPLES r2).
// Reference: vercel.md § Edge Middleware / Platform Compatibility § Edge Middleware.
// ---------------------------------------------------------------------------

export const config = { runtime: "edge" };

// ---------------------------------------------------------------------------
// Size / count caps (AC-6.6-4 bounded-buffer requirement)
// ---------------------------------------------------------------------------

/** Maximum raw request body size in bytes (64 KiB). Rejects before JSON parse. */
const MAX_BODY_BYTES = 65_536;

/** Maximum number of events in a single POST batch. Rejects after JSON parse. */
const MAX_EVENT_COUNT = 100;

// ---------------------------------------------------------------------------
// Structured error response helper
// ---------------------------------------------------------------------------

function errorResponse(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

export default async function handler(request: Request): Promise<Response> {
  // AC-6.6-6 fence: only POST is accepted.
  if (request.method !== "POST") {
    return errorResponse(405, "METHOD_NOT_ALLOWED", "Only POST /api/telemetry is accepted.");
  }

  // --- Step 1: bounded body read (AC-6.6-4 size cap) ----------------------
  let rawBody: string;
  try {
    // Content-Length early reject: if the header is present and parses to a
    // finite number above the cap, reject immediately without reading the body.
    // When the header is absent (or spoofed to a value ≤ MAX_BODY_BYTES), the
    // body is still fully buffered by arrayBuffer() below and the authoritative
    // byte-length cap is enforced post-read on the actual buffer size.
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader !== null) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return errorResponse(
          413,
          "PAYLOAD_TOO_LARGE",
          `Request body exceeds the ${MAX_BODY_BYTES}-byte limit.`,
        );
      }
    }
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > MAX_BODY_BYTES) {
      return errorResponse(
        413,
        "PAYLOAD_TOO_LARGE",
        `Request body exceeds the ${MAX_BODY_BYTES}-byte limit.`,
      );
    }
    rawBody = new TextDecoder().decode(buffer);
  } catch {
    // Body read failure — treat as malformed input, never throw.
    return errorResponse(400, "BODY_READ_ERROR", "Failed to read request body.");
  }

  // --- Step 2: JSON parse (AC-6.6-4 malformed / non-JSON) -----------------
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody) as unknown;
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body is not valid JSON.");
  }

  // --- Step 3: array count cap (AC-6.6-4 flood / unbounded-buffer) --------
  if (!Array.isArray(parsed)) {
    return errorResponse(400, "SCHEMA_VALIDATION_FAILED", "Request body must be a JSON array.");
  }
  if (parsed.length > MAX_EVENT_COUNT) {
    return errorResponse(
      413,
      "PAYLOAD_TOO_LARGE",
      `Request body array exceeds the ${MAX_EVENT_COUNT}-event limit.`,
    );
  }

  // --- Step 4: Zod schema validation (AC-6.6-4 schemaVersion / dwellMs) ---
  // Import and validate against the LOCKED B-1 TelemetryEventsSchema.
  // This is the authoritative boundary check: wrong schemaVersion (z.literal
  // mismatch) and negative dwellMs (z.number().nonnegative()) both fail here.
  const result = TelemetryEventsSchema.safeParse(parsed);
  if (!result.success) {
    return errorResponse(400, "SCHEMA_VALIDATION_FAILED", result.error.message);
  }

  // --- Step 5: DEV-W15-2 audit log (post-validation, post-.parse()) --------
  // Log ONLY the validated TelemetryEvent[] returned by Zod's .parse().
  // The .parse() return value contains ONLY the typed fields:
  //   schemaVersion, kind, sceneId, enteredAt (scene-enter) | dwellMs (scene-exit),
  //   attribution (id/slug — never the raw token string).
  // Raw request body, ?token= query param, Authorization header, and
  // DEMO_TOKEN_SECRET are structurally absent from result.data (never logged).
  // Wrapped in try/catch: the log line MUST NOT throw or cause a 5xx.
  // AC-6.3-4 raw-token-never-logged posture is satisfied structurally.
  const validatedEvents: TelemetryEvent[] = result.data;
  try {
    console.log(JSON.stringify({ source: "telemetry-ingest", events: validatedEvents }));
  } catch {
    // Log failure is silently swallowed — it must never affect the response.
  }

  // --- Step 6: accept response (2xx) ----------------------------------------
  // UNEXERCISED-B3: The durable sink (M7 telemetry-collector) is M7-DEFERRED.
  // No persistence, no @vercel/kv, no datastore write occurs here.
  return new Response(JSON.stringify({ accepted: validatedEvents.length }), {
    status: 202,
    headers: { "Content-Type": "application/json" },
  });
}
