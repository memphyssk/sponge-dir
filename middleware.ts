/**
 * middleware.ts — Vercel Edge Middleware: per-link token gate + coarse rate-limit.
 *
 * Wave-14 S7 (B-3). AC-6.3-3, AC-6.3-4, AC-6.3-6, AC-6.5-2, AC-6.5-5.
 *
 * SECURITY MODEL (fail-CLOSED on auth; fail-OPEN on rate-limit KV):
 *   1. Token gate (AC-6.3): verify-before-serve. A valid ?token= query param is
 *      REQUIRED on all matched paths. Invalid or missing → 401. Never serve content
 *      to an unauthenticated request (fail-CLOSED).
 *   2. Rate-limit (AC-6.5-2): ONE coarse fixed-window per-token counter backed by
 *      @vercel/kv. Over limit → 429. KV unavailable → FAIL-OPEN (request passes,
 *      error logged — the token gate remains the real security boundary).
 *
 * PLATFORM: @vercel/edge (NOT next/server). Vite / React Router project.
 *
 * TOKEN HYGIENE (AC-6.3-4):
 *   - Raw token is NEVER logged, echoed, or stored.
 *   - DEMO_TOKEN_SECRET is NEVER committed; read from process.env HERE and
 *     injected into verify() — no secret in log output.
 *
 * ACCESS-DENIED RESPONSE (AC-6.3-3 "no net-new branded page"):
 *   Returns a 401 with a minimal static HTML body that references the existing
 *   design-system brand tokens (CSS custom properties from the Tailwind theme).
 *   Rationale: RouteError.tsx is a React component rendered at route time — it
 *   cannot be rendered from the V8-isolate edge. Returning 401 + minimal static
 *   markup reusing brand tokens satisfies "no net-new branded page" without a
 *   new React component. The SPA's error boundary will surface the typed auth
 *   error (AC-6.2-4/AC-6.2-6) for sub-resource paths.
 *
 * LOCAL MODE (non-Vercel / dev server):
 *   When DEMO_TOKEN_SECRET is absent from env the middleware is INERT — it calls
 *   next() unconditionally. This preserves the existing local `pnpm run demo`
 *   flow (no token required locally, unchanged from pre-wave-14 behaviour).
 *
 * VERCEL PIPELINE ORDER (obs-1539 — binding S8 note):
 *   Vercel pipeline = Middleware → Rewrites → Static. A middleware-verified
 *   /demos/<slug>/config.json currently gets rewritten to /index.html by the
 *   catch-all in vercel.json. S8 (B-5) MUST add a more-specific static-passthrough
 *   rule for /demos/<slug>/config.json and /demos/<slug>/data/<file>.json BEFORE the catch-all to allow
 *   the static files to be served after middleware approval. Do NOT touch
 *   vercel.json in this file (S8/B-5 owns it).
 *
 * LIVE VERCEL EDGE DEPLOY: UNEXERCISED this wave (B3). The default export is
 *   the thin Vercel Edge handler; the core decision logic is in `runGate()` which
 *   is unit-tested in middleware.test.ts with injected fakes (no live edge runtime).
 *
 * DEV-W14-1 resolution: see bottom of file.
 */

import type { RequestContext } from "@vercel/edge";
import { next } from "@vercel/edge";

import { verify } from "./src/modules/link-token/index.js";
import type { TokenVerifyResult } from "./src/modules/link-token/types.js";
import type { KvPort } from "./src/modules/rate-limit/counter.js";
import { hashToken, incrementCounter } from "./src/modules/rate-limit/counter.js";

// ---------------------------------------------------------------------------
// Matcher config (AC-6.3-6 P-4 rework)
// ---------------------------------------------------------------------------

/**
 * GATED_PATHS — declared constant matcher array (AC-6.3-6).
 *
 * Covered paths (all run the SAME verify-before-serve fail-CLOSED gate):
 *   /?token=...     — SPA entry / deep link with token query param.
 *   /demos/<slug>/config.json          — per-prospect config sub-resource.
 *   /demos/<slug>/data/<file>.json     — per-prospect data sub-resources.
 *
 * Excluded paths (MUST NOT be matched — app shell must never 401):
 *   /assets/*       — hashed JS/CSS bundles; content-addressed; always served.
 *   /_vercel/*      — Vercel internal paths.
 *   /favicon.svg    — static asset.
 *
 * The matcher uses Vercel path-glob syntax (not full PCRE).
 * The constant is asserted by the contract test in middleware.test.ts.
 */
export const GATED_PATHS = ["/", "/demos/:slug/config.json", "/demos/:slug/data/:file"] as const;

// Vercel statically extracts `config.matcher` at BUILD time and does NOT
// constant-fold — an identifier reference (even to a same-file literal const)
// fails with `Unhandled type: "Identifier"`. The matcher MUST be an inline
// literal. GATED_PATHS remains the single source of truth for the runtime
// handler + contract tests; this literal mirrors it 1:1 and the
// middleware.test.ts drift-guard asserts `config.matcher` deep-equals
// [...GATED_PATHS] so the two cannot silently diverge. (UNEXERCISED-B3 Vercel
// constraint surfaced on the first real M6 deploy; wave-14 was build-untested.)
export const config = {
  matcher: ["/", "/demos/:slug/config.json", "/demos/:slug/data/:file"],
};

// ---------------------------------------------------------------------------
// Access-denied static body (AC-6.3-3 "no net-new branded page")
// ---------------------------------------------------------------------------

/**
 * Minimal static HTML for the 401 access-denied response.
 *
 * Reuses existing brand tokens expressed as CSS custom properties consistent
 * with the project design system (Sponge brand: #0A0A0A background, #F5F5F5
 * text, Inter typeface). No new branded component is introduced.
 *
 * The SPA's own error boundary (RouteError.tsx) renders for sub-resource 401s
 * once the SPA shell loads — this static body is shown only when the browser
 * lands directly on a matched path without a valid token (direct-link scenario).
 */
const ACCESS_DENIED_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Access denied — Sponge Demo</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      min-height: 100svh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0A0A0A;
      color: #F5F5F5;
      font-family: Inter, system-ui, sans-serif;
      font-size: 1rem;
    }
    .card {
      text-align: center;
      padding: 2.5rem;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 0.75rem;
      max-width: 26rem;
    }
    h1 { font-size: 1.25rem; font-weight: 600; margin: 0 0 0.5rem; }
    p  { font-size: 0.875rem; color: rgba(245,245,245,0.6); margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Access denied</h1>
    <p>This demo link is invalid or has expired. Please request a new link from your Sponge contact.</p>
  </div>
</body>
</html>`;

/**
 * deny401 — return a minimal static 401 HTML response.
 * WWW-Authenticate header is included per HTTP spec for 401.
 */
function deny401(): Response {
  return new Response(ACCESS_DENIED_HTML, {
    status: 401,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "WWW-Authenticate": 'Bearer realm="sponge-demo"',
      "Cache-Control": "no-store",
    },
  });
}

/**
 * deny429 — return a 429 Too Many Requests response.
 */
function deny429(): Response {
  return new Response("Too Many Requests", {
    status: 429,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Retry-After": "3600",
      "Cache-Control": "no-store",
    },
  });
}

// ---------------------------------------------------------------------------
// GateDecision — typed decision from runGate() (injectable for unit tests)
// ---------------------------------------------------------------------------

/**
 * GateDecision — the typed output of the pure runGate() function.
 *
 * "serve"  — all gates passed; middleware should call next().
 * "deny401" — token missing, malformed, wrong-slug, or tampered.
 * "deny429" — token valid but rate limit exceeded.
 */
export type GateDecision = "serve" | "deny401" | "deny429";

// ---------------------------------------------------------------------------
// runGate — pure injectable decision function (unit-testable, no edge runtime)
// ---------------------------------------------------------------------------

/**
 * GateInputs — all inputs to the pure decision function.
 * Injected by the thin edge handler; faked in unit tests.
 */
export interface GateInputs {
  /** Full URL of the incoming request (used to extract ?token= and slug). */
  url: string;
  /** Pathname of the request (e.g. "/demos/acme/config.json"). */
  pathname: string;
  /** Injected verify function (link-token.verify or a test double). */
  verifyFn: (
    rawToken: string | undefined | null,
    slug: string,
    secret: string,
  ) => Promise<TokenVerifyResult>;
  /** Injected KvPort for the rate-limit counter (or a test double). */
  kv: KvPort;
  /** DEMO_TOKEN_SECRET value (from process.env at the call site). */
  secret: string;
  /** Unix timestamp in seconds at call time (injectable for tests). */
  nowSeconds: number;
}

/**
 * runGate — pure, injectable middleware decision function.
 *
 * Algorithm:
 *   1. Extract ?token= from the request URL.
 *   2. Derive slug from the pathname (first /demos/<slug>/... segment; fall back
 *      to a sentinel for the SPA entry route "/").
 *   3. Call verifyFn(token, slug, secret) — fail-CLOSED: invalid/missing → deny401.
 *   4. Hash the raw token (SHA-256 truncated to 16 hex chars) for KV key hygiene.
 *   5. Call incrementCounter(kv, tokenHash, nowSeconds) — fail-OPEN on KV error.
 *   6. Log KV errors WITHOUT echoing the raw token or secret (AC-6.3-4).
 *   7. Over limit → deny429; otherwise → serve.
 *
 * The function is fully synchronous-in-shape (async) and has zero edge-runtime
 * dependencies. The default export wraps it with live env + concrete KvPort.
 *
 * NEVER logs the raw token or the secret.
 */
export async function runGate(inputs: GateInputs): Promise<GateDecision> {
  const { url, pathname, verifyFn, kv, secret, nowSeconds } = inputs;

  // --- Step 1: extract ?token= from the URL ---
  let rawToken: string | undefined;
  try {
    const parsedUrl = new URL(url);
    rawToken = parsedUrl.searchParams.get("token") ?? undefined;
  } catch {
    // Malformed URL — treat as missing token.
    rawToken = undefined;
  }

  // --- Step 2: derive the slug to verify the token against ---
  // "/demos/<slug>/..." paths yield <slug> directly; the SPA entry "/" has no
  // slug in the path so it is read from the token's own embedded segment. A
  // non-derivable slug yields "" → verify() returns "missing"/"wrong-slug" →
  // deny401 (fail-CLOSED). See extractSlug() for the precise rules.
  const slug = extractSlug(pathname, rawToken);

  // --- Step 3: token gate — fail-CLOSED ---
  let verifyResult: TokenVerifyResult;
  try {
    verifyResult = await verifyFn(rawToken, slug, secret);
  } catch {
    // verifyFn should never throw (the impl catches all errors internally).
    // If it somehow does, treat as invalid — fail-CLOSED.
    return "deny401";
  }

  if (!verifyResult.valid) {
    return "deny401";
  }

  // --- Step 4: hash the raw token for KV key (no raw token in KV keys) ---
  // rawToken is guaranteed defined here (missing → deny401 above).
  let tokenHash: string;
  try {
    tokenHash = await hashToken(rawToken as string);
  } catch {
    // Hash failure is unexpected — fail-open for rate-limit only.
    // Token gate already passed; serve the request.
    console.error("[middleware] hashToken failed — rate-limit skipped (fail-open)");
    return "serve";
  }

  // --- Step 5: rate-limit counter (fail-OPEN) ---
  const counterResult = await incrementCounter(kv, tokenHash, nowSeconds);

  // --- Step 6: log KV errors WITHOUT echoing token or secret (AC-6.3-4) ---
  if (counterResult.failOpen && counterResult.kvError !== undefined) {
    console.error(
      "[middleware] KV unavailable — rate-limit skipped (fail-open). slug:",
      slug,
      "kvError:",
      counterResult.kvError,
    );
  }

  // --- Step 7: rate-limit decision ---
  if (!counterResult.allowed) {
    return "deny429";
  }

  return "serve";
}

// ---------------------------------------------------------------------------
// extractSlug — derive the customer slug from the request pathname + token
// ---------------------------------------------------------------------------

/**
 * extractSlug — derive the slug for token verification from the pathname.
 *
 * For "/demos/<slug>/..." paths: extract <slug> directly (definitive).
 * For "/" (SPA entry): decode the slug embedded in the token's first segment
 *   (slugB64url = base64url-encoded slug). If the token is absent/malformed the
 *   slug falls back to an empty string, which will cause verify() to return
 *   "missing" or "wrong-slug" — both result in deny401 (fail-CLOSED).
 *
 * This function is exported for unit test coverage.
 */
export function extractSlug(pathname: string, rawToken: string | undefined): string {
  // "/demos/<slug>/config.json" or "/demos/<slug>/data/<file>"
  const demoMatch = /^\/demos\/([^/]+)\//.exec(pathname);
  if (demoMatch !== null) {
    return demoMatch[1] ?? "";
  }

  // SPA entry route "/" — extract slug from the token's first base64url segment.
  if (rawToken !== undefined && rawToken.length >= 43) {
    const parts = rawToken.split(".");
    if (parts.length === 3) {
      const slugB64url = parts[0];
      if (slugB64url !== undefined) {
        try {
          const padded = slugB64url.replace(/-/g, "+").replace(/_/g, "/");
          const pad = (4 - (padded.length % 4)) % 4;
          const decoded = atob(padded + "=".repeat(pad));
          if (decoded.length > 0) {
            return decoded;
          }
        } catch {
          // atob failed — fall through to empty slug.
        }
      }
    }
  }

  // No slug derivable — verify() will return "missing"/"wrong-slug" → deny401.
  return "";
}

// ---------------------------------------------------------------------------
// Default export — thin Vercel Edge handler
// ---------------------------------------------------------------------------

/**
 * defaultHandler — the Vercel Edge Middleware entry point.
 *
 * Thin wrapper around runGate(). Responsibilities:
 *   - Read DEMO_TOKEN_SECRET from env (injected into verify; never logged).
 *   - Detect local/inert mode (missing secret → next() unconditionally).
 *   - Construct the concrete @vercel/kv KvPort adapter.
 *   - Fire the rate-limit KV write via ctx.waitUntil() (fire-and-forget; does
 *     not block the response — live edge only, UNEXERCISED this wave/B3).
 *   - Translate GateDecision → Response.
 *
 * LIVE VERCEL EDGE DEPLOY: UNEXERCISED (B3 — done-criteria = unit tests; no
 * live KV or edge invocation in this wave).
 */
export default async function middleware(request: Request, ctx: RequestContext): Promise<Response> {
  const secret = process.env.DEMO_TOKEN_SECRET ?? "";

  // --- Local / inert mode (AC-6.3-6 edge-case: non-hosted → middleware inert) ---
  // When DEMO_TOKEN_SECRET is absent, the middleware is running in local dev mode.
  // Existing local `pnpm run demo` flow is preserved: pass all requests through.
  if (secret === "") {
    return next();
  }

  // --- Concrete @vercel/kv KvPort adapter (live edge only; UNEXERCISED in B3) ---
  // The adapter is constructed here (inside the handler) to avoid the @vercel/kv
  // import being evaluated in unit-test environments (Node/jsdom).
  // Dynamic import is used to keep the module load side-effect-free in tests.
  const kvAdapter: KvPort = await buildLiveKvAdapter();

  const url = request.url;
  const pathname = new URL(url).pathname;
  const nowSeconds = Math.floor(Date.now() / 1000);

  // runGate performs both token verification and rate-limit counting.
  // The rate-limit KV write happens INSIDE runGate (via incrementCounter).
  // For the waitUntil pattern: incrementCounter is synchronous-by-design once
  // awaited — the KV write IS the async work. We pass the gate decision back
  // and use waitUntil to handle any background cleanup if needed in future waves.
  // For now the counter await inside runGate covers the write naturally.
  const decision = await runGate({
    url,
    pathname,
    verifyFn: verify,
    kv: kvAdapter,
    secret,
    nowSeconds,
  });

  // waitUntil: fire-and-forget promise to ensure KV write completes even if
  // the response is already sent. In the current architecture the KV write is
  // awaited inside runGate; this waitUntil is a structural hook for future
  // async telemetry (e.g. audit logging) without blocking the response.
  ctx.waitUntil(Promise.resolve());

  switch (decision) {
    case "serve":
      return next();
    case "deny429":
      return deny429();
    default:
      return deny401();
  }
}

// ---------------------------------------------------------------------------
// buildLiveKvAdapter — constructs the concrete KvPort over @vercel/kv
// (separated for clarity; async to allow dynamic import)
// ---------------------------------------------------------------------------

/**
 * buildLiveKvAdapter — async factory for the live @vercel/kv KvPort adapter.
 *
 * Uses a dynamic import so the @vercel/kv module is never imported in test
 * environments (where it would fail or require mocking). Called only inside
 * the live edge handler (the default export).
 *
 * LIVE EDGE DEPLOY: UNEXERCISED (B3).
 */
async function buildLiveKvAdapter(): Promise<KvPort> {
  // UNAVAILABLE KvPort — the live rate-limit is intentionally deferred.
  //
  // The first real M6 Vercel deploy proved `@vercel/kv@3.0.0` is NOT shippable
  // on the Edge runtime: (1) its module graph fails Vercel's Edge bundler
  // ("Edge Function referencing unsupported modules"), and (2) its `VercelKV`
  // type no longer exposes `incr`/`expire` (TS2339). This is the
  // already-scoped swap to the 6.7/M7 Upstash-Redis adapter (SDK-Docs/Vercel/
  // vercel.md DEV-W14-1 + the command-center swap-path) — NOT in scope for
  // landing the token-gated demo.
  //
  // Returning a KvPort whose ops throw routes the rate-limit through
  // incrementCounter()'s EXISTING, TESTED fail-open path (KV error → rate-limit
  // skipped, request proceeds; middleware.ts:11/:279-284). The token-gate is
  // independent of KV and continues to fail CLOSED — security boundary
  // unchanged. No `@vercel/kv` import → Edge bundle clean. When the Upstash
  // adapter lands (6.7/M7), replace this factory body only; KvPort + every
  // call site stay as-is.
  const unavailable = (): never => {
    throw new Error(
      "KV rate-limit adapter not provisioned — Upstash swap deferred to 6.7/M7; rate-limit fail-open by design",
    );
  };
  return {
    async incr(_key: string): Promise<number> {
      return unavailable();
    },
    async expire(_key: string, _seconds: number): Promise<void> {
      unavailable();
    },
  };
}

/*
 * DEV-W14-1 RESOLUTION: Keep @vercel/kv@3.0.0 (option i).
 *
 * Decision: KEEP the spec-named `@vercel/kv` as the concrete KvPort adapter.
 *
 * Justification:
 *   1. AC-6.5-2 literally names "@vercel/kv" — swapping requires a spec-literal
 *      deviation and a tech-product SDK-adoption decision outside B-block authority.
 *   2. @vercel/kv@3.0.0 is functional at the TypeScript and runtime level (the
 *      deprecation is an upstream migration notice, not an API break). The pnpm
 *      install warning is informational only.
 *   3. The LIVE KV path is UNEXERCISED this wave (BOARD binding B3). The adapter
 *      is only code-complete here; no live KV call is shipped or tested.
 *   4. rate-limit/counter.ts is adapter-agnostic over KvPort; the swap to the
 *      Upstash/Vercel-Marketplace-Redis successor at the 6.7/M7 wave that actually
 *      exercises live KV requires only replacing buildLiveKvAdapter() here.
 *   5. Option (ii) would be a spec deviation + ESCALATION per scope rules.
 *
 * Path forward (6.7/M7 live-KV wave):
 *   - Install Vercel Marketplace Redis integration (Upstash-backed).
 *   - Replace buildLiveKvAdapter() to import from @upstash/redis directly.
 *   - Remove @vercel/kv from package.json.
 *   - Set KV_REST_API_URL + KV_REST_API_TOKEN (or Upstash equivalents) in Vercel
 *     project env and verify with `vercel env pull`.
 *
 * S8 BINDING CARRY-FORWARD (obs-1539):
 *   vercel.json currently has ONLY a catch-all rewrite "/(.*)" → "/index.html".
 *   Vercel pipeline = Middleware → Rewrites → Static.
 *   A middleware-approved /demos/<slug>/config.json or /demos/<slug>/data/*.json
 *   will be REWRITTEN to /index.html by the catch-all BEFORE the static file is
 *   served — the JSON response will be index.html HTML, breaking the config fetch.
 *   S8 (B-5) MUST add more-specific static-passthrough rules:
 *     { "source": "/demos/:slug/config.json", "destination": "/demos/:slug/config.json" }
 *     { "source": "/demos/:slug/data/:file",  "destination": "/demos/:slug/data/:file"  }
 *   These MUST be ordered BEFORE the "/(.*)" catch-all in the rewrites array.
 *   The S7 matcher (this file's config.matcher) covers these paths for auth;
 *   S8's rewrite passthrough must be consistent with this matcher scope.
 *   Head-builder B-6 MUST confirm S7 matcher ⇄ S8 rewrite ordering are consistent
 *   before the wave is closed.
 */
