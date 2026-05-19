# Changelog

All notable changes to Sponge Demo are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project is a frontend-only sales-demo prototype with no versioned releases in v1;
entries are grouped by wave / milestone.

## [Unreleased]

### M6-W3 — Per-link telemetry-ingest endpoint (wave 15, 2026-05-18, PR #13 32a645f)

> Third and terminal wave of M6's three-wave plan (W1 = 6.1 platform-selection
> shipped wave 13; W2 = 6.2/6.3/6.4/6.5 hosted token-gated demo shipped wave
> 14; W3 = 6.6 telemetry-ingest, this wave — the M7 gate). A single-spec
> backend-shaped wave that adds per-link telemetry without any visible surface
> (the presenter and the prospect see nothing change; the demo is invisible to
> telemetry per AC-6.6). A frozen versioned `TelemetryEvent` Zod wire contract
> (`src/modules/telemetry-ingest/contract.ts`) is introduced as the literal M7
> gate: a discriminated union of scene-enter / scene-exit events with a
> `schemaVersion` literal sentinel and a non-negative `dwellMs`, carrying no
> `token` field by construction; the M7 collector is designed against it under
> a bump-on-change discipline. Pure side-effect-free event builders each
> `.parse()`-validate against that contract. A `SceneTelemetryBoundary` wraps
> the existing scene render path additively as a zero-DOM Fragment with a
> defensive try/catch so no telemetry throw can escape into React's commit
> phase and blank a scene; the scene flow, route topology, and every existing
> scene test stay byte-identical. Per-link attribution decodes only the public
> non-secret slug segment of the W2 link token via an additive non-crypto
> `slugFromToken` that imports no link-token internals, calls no `verify()`,
> reads no secret, and never logs the raw token; a tokenless or local run
> attributes to `local` or null and the demo is unaffected. The ingest entry
> is a validated fire-and-forget Vercel Edge function (`api/telemetry.ts`,
> `runtime: "edge"`): POST-only, a 64 KiB body cap and a 100-event count cap,
> a Zod `safeParse` boundary, and every malformed / oversized / wrong-version
> input answered with a typed 4xx that never throws and never returns 5xx; the
> single production log emits only the Zod-stripped validated payload inside a
> try/catch. A `/api/telemetry` passthrough is added to `vercel.json` ordered
> before the SPA catch-all (contract-tested R-7/R-8) so the POST reaches the
> Edge function instead of being rewritten to `index.html`. The client only
> emits a network request when `VITE_DEMO_HOSTED` is set, so the presenter's
> local `pnpm run demo` and the Playwright runtime emit no fetch, no 404, and
> no browser console error — the pre-existing zero-console-error scene
> invariant holds. The durable telemetry sink is M7-deferred (Bet-3 sink-less):
> no datastore, no aggregation, no query / dashboard / export, no extensible
> taxonomy, no transport hardening — all explicitly out of 6.6 scope and owned
> by M7. No new runtime dependency enters (`@vercel/edge` was already a W2
> repo dependency). The live Vercel ingest hop is honestly named UNEXERCISED
> in this sandbox (no Vercel credentials); done-criteria bind to the in-env
> emit, contract, and boundary-validation tests, not a live run. No Security
> section: validation on a brand-new endpoint is preventive security on a new
> surface, not a shipped-then-patched vulnerability. CI ran all six jobs green
> on the merge commit (lint / typecheck / test-unit / test-e2e / validate-configs
> / check-vendored-schema-drift) after one fix-up cycle that gated the network
> transport on `VITE_DEMO_HOSTED`. M6 stays `active` and parent TaskMaster #6
> stays `pending` — the M6 milestone state-machine transition and the parent
> #6 disposition are this wave's TERMINAL-M6 N-1 job (VERIFY-PRINCIPLES r2 /
> roadmap-lifecycle), NOT L's; recording a milestone transition here would be
> a lifecycle violation.

### M6-W2 — Vercel-hosted per-link token-gated demo (wave 14, 2026-05-18, PR #12 5c8ea13)

> Second wave of M6's three-wave plan (W1 = 6.1 platform-selection shipped
> wave 13; W2 = 6.2 hosting-glue / 6.3 token mint+verify / 6.4 DNS+vanity /
> 6.5 CSP+coarse-counter; W3 = 6.6 telemetry-ingest still pending). A
> multi-spec security-scope-tightened wave: it turns the local-only demo
> into a Vercel-hosted, per-link token-gated link. The config-loader gains
> an additive hosted branch (HTTP fetch of the same Zod-validated
> `CustomerConfig`); the local glob path is behaviorally frozen (every
> pre-existing test passes unchanged — the AC-6.2-2 proof is the 1135-test
> baseline preserved with zero loss). Per-link access control is a pure
> `≥128-bit` CSPRNG token bound to the slug, verified fail-CLOSED in a
> Vercel Edge Middleware that intercepts every request before any asset is
> served; a tokenless or invalid or wrong-slug request is denied 401 (typed
> not-found-vs-transport error on the sub-resource fetch, never a blank
> page). An explicit declared-constant `config.matcher` covers both the SPA
> entry and the per-prospect data paths and is contract-tested; hashed
> `/assets/*` are deliberately not matched so the app shell never 401s. A
> single coarse fixed-window per-token KV counter in the same middleware
> returns 429 over-limit and fails OPEN if KV is unavailable while the token
> gate itself stays fail-CLOSED (demo reliability without weakening auth).
> A restrictive CSP (no `unsafe-eval` / no `unsafe-inline`) ships via
> declarative `vercel.json` headers, contract-tested, ordered so the
> passthrough rules precede the SPA catch-all. The BOARD
> `P-0-scope-reduction-wave-14` (7/7 APPLY) deliberately scoped 6.5 to one
> coarse counter; sliding-window/token-bucket tuning + multi-signal abuse
> detection (backlog 6.7) and token rotation/revocation (backlog 6.8) are
> explicitly out — the interim key-compromise escape route is a redeploy
> with a new `DEMO_TOKEN_SECRET` (full re-mint). No new runtime dependency
> enters the client bundle (`@vercel/edge` + `@vercel/kv` are edge-only,
> dynamic-imported, absent from `dist/`); no token or secret is logged or
> committed (only a SHA-256 token hash can ever echo on a KV-fail-open
> `console.error`; secret scan clean; the `claudomat archive` hook excludes
> `.env*`, confirmed pre-first-commit). No Security section: this is
> preventive security on a brand-new surface, not a shipped-then-patched
> vulnerability. The live Vercel edge / KV / custom-domain surface is
> honestly named UNEXERCISED in this sandbox (no Vercel credentials),
> done-criteria bound to the mock-KV and local-mode logic; the DNS/vanity
> step is a verified copy-pasteable recipe labelled "recipe — NOT executed".
> CI ran all six jobs green on the merge commit (lint / typecheck /
> test-unit 1179/1179 / test-e2e / validate-configs / check-vendored-schema-drift).
> M6 stays `active` — W3 (6.6) remains pending; the milestone state machine
> and parent TaskMaster #6 disposition are a TERMINAL-M6 N-1 job
> (VERIFY-PRINCIPLES r2 / roadmap-lifecycle), NOT L's; recording a milestone
> transition here would be a lifecycle violation.

#### Added

- `src/modules/link-token/` — a pure per-link token module: a `≥128-bit` CSPRNG mint that binds the token to a customer slug via HMAC, plus an exhaustively unit-tested `verify` that returns a typed valid/invalid result and never throws on any malformed, missing, tampered, or wrong-slug input. No I/O, no logging of the token or the secret. (#12)
- Vercel Edge Middleware (`middleware.ts` at the repo root, via `@vercel/edge`) — verify-before-serve fail-CLOSED token gate: every matched request is denied 401 with a static no-interpolation body unless it carries a valid slug-bound token. An explicit declared-constant `config.matcher` covers the SPA entry `/<slug>` and the data paths `/demos/<slug>/(config.json|data/*.json)` with the same verify; hashed `/assets/*` are intentionally excluded so the app shell never 401s; the matcher and its exclusions are contract-tested. (#12)
- A single coarse fixed-window per-token KV request counter in the same middleware — over-limit returns 429; the counter fails OPEN when Vercel KV is unavailable while the token gate stays fail-CLOSED, mock-KV unit-tested. Sliding-window/token-bucket tuning and multi-signal abuse detection are deliberately out of scope (backlog 6.7); token rotation/revocation is out of scope (backlog 6.8). (#12)
- Restrictive Content-Security-Policy via declarative `vercel.json` headers (no `unsafe-eval`, no `unsafe-inline`), contract-tested, with `rewrites` ordered so static/data passthroughs precede the SPA catch-all. (#12)
- A Vercel custom-domain / vanity-URL recipe for `demo.sponge.app/<slug>?token=<...>` plus the matching `vercel.json` config; with no Vercel credentials in this environment it is a verified copy-pasteable recipe labelled "recipe — NOT executed", and the token gate is hostname-independent. (#12)
- `.env.example` M6-W2 placeholders for the hosted-mode and token-secret variables; the real `DEMO_TOKEN_SECRET` lives only in a gitignored `.env.local` and the archive hook excludes `.env*` (confirmed pre-first-commit). (#12)

#### Changed

- `config-loader` gains an additive hosted branch: when hosted-mode is enabled it resolves the same Zod-validated `CustomerConfig` via an HTTP `fetch()` instead of the local filesystem glob, returning a typed loader error (not-found vs transport/auth) on failure rather than a blank screen, and appending the per-link `?token=` to the config/data fetch so the same middleware gates the sub-resource fail-CLOSED. The local glob path is behaviorally unchanged (every pre-existing test passes; no public signature, export, or contract change; no new client runtime dependency). (#12)

### M6-W1 — Hosting platform selected: Vercel (wave 13, 2026-05-18, PR #11 194164e)

> First wave of M6's three-wave plan (W1 = 6.1 hosting-platform-selection
> conditional-tail research root; W2 = 6.2 hosting-glue / 6.3 token / 6.4 DNS;
> W3 = 6.5 security-baseline / 6.6 telemetry-ingest). A zero-`src/`
> research/decision + doc wave: it selects the H2 static-host platform and
> records the decision, the SDK surface, and a forward architecture
> annotation; it ships NO hosting-glue, token, DNS, CSP, or rate-limit code
> (those are W2/W3, forbidden here by AC-6.1-6). Vercel was chosen over
> Cloudflare Pages and Netlify via a weighted six-criterion rubric (Vercel
> 4.70 / Cloudflare Pages 4.25 / Netlify 3.95; weights sum to 1.0; the 0.45
> lead exceeds the documented 0.15 tiebreak so the tiebreak rule was not
> invoked), the four W2/W3 hard requirements (per-token rate-limit, custom
> header/CSP, static-vs-edge for the M3 config-loader adapter, per-link
> token-verify placement) scored as discrete weighted rows. The committed
> `vercel.json` is declarative-only (`version` / `rewrites` / `headers`): a
> SPA rewrite for the existing React-Router client-only routing plus a no-op
> `X-Sponge-Probe` structural-compatibility header with no runtime effect;
> grep- and JSON-parse-confirmed to carry zero function / middleware / edge /
> rate-limit / token / CSP / runtime construct, so the `conditional_tail`
> M6 W2/W3 re-decomposition mechanism is undamaged. The one-shot
> proof-of-deploy used the spec-sanctioned bounded non-blocking fallback (no
> Vercel account credentials or billing in this environment), recorded as a
> verified copy-pasteable recipe labelled "recipe — NOT executed (reason:
> …)" with the structural-compat config verified locally by JSON parse
> against the published Vercel schema; the wave never blocked on
> provisioning. No secret committed (`.env.example` only; secret scan
> clean). No Security section: this is a platform-selection decision plus
> inert declarative config, not a shipped-then-patched vulnerability. CI ran
> all six jobs green on the merge commit (lint / typecheck / test-unit
> 1046/1046 / test-e2e / validate-configs 45/0 / check-vendored-schema-drift).
> A future N-1 fires mandatory re-decomposition of M6 W2/W3 against Vercel
> before W2 is claimed (the designed conditional-tail mechanism, not a
> defect). M6 stays `active` — W2/W3 remain pending; the milestone state
> machine and parent TaskMaster #6 disposition are an N-block job
> (VERIFY-PRINCIPLES r2 / roadmap-lifecycle), NOT L's; recording a milestone
> transition here would be a lifecycle violation.

#### Added

- H2 hosting-platform decision — `command-center/dev/stack-decisions.md` gains an authoritative "H2 Hosting Platform Decision" section: Vercel selected from {Vercel, Netlify, Cloudflare Pages} via a weighted six-criterion rubric (per-token rate-limit 25%, custom-header/CSP 20%, static-vs-edge for the M3 config-loader fs→HTTP adapter 20%, per-link token-verify placement 20%, zero-config/free-tier 10%, reversibility 5%) scoring all three candidates with per-row rationale, weighted totals (Vercel 4.70 / Cloudflare Pages 4.25 / Netlify 3.95), a written rationale, and a documented 0.15 tiebreak rule (not invoked). An AC-6.1-4 evidence slot records the bounded non-blocking recipe-fallback deploy outcome and the locally-verified structural-compat finding. (#11)
- `command-center/dev/SDK-Docs/Vercel/vercel.md` — Vercel deploy-tooling SDK doc authored to the external-sdk-integration-rules template: official docs, the `vercel` CLI deploy surface, the declarative `vercel.json` config surface, W2/W3-relevant constraints (Edge Middleware + Vercel KV, header/CSP control, SPA-routing + free-tier limits), the env-var contract, a filled runtime-literals table, and seven known gotchas. Added as a row in `command-center/dev/SDK-Docs/registry.md`. The Vercel CLI stays a host-side tool, not a committed `package.json` dependency. (#11)
- `vercel.json` at the repo root — a declarative-only deploy config: a `rewrites` SPA fallback so deep links resolve under the existing client-only React Router, plus a no-op `X-Sponge-Probe` header rule that exercises the `headers` config primitive's parse path with zero runtime effect. Top-level keys are exactly `{version, rewrites, headers}`; no executable W2/W3 logic. The existing `pnpm run build` output is deployed unchanged. (#11)
- `command-center/dev/architecture/services.md` — the `demo-host` entry records Vercel as the M6 hosting target (selected wave 13, 2026-05-18) with cross-references to the decision record and the SDK doc, plus the W2/W3 re-decomposition trigger note (Edge Middleware for per-link token-verify and rate-limiting). This annotation is consumed by the conditional-tail W2/W3 re-decomposition. (#11)

### M9-W1 — Credible-synthesis mechanism + content-credibility gate (wave 12, 2026-05-17, PR #9 982f8ef)

> Sole wave of M9's 1-wave plan (W1 = 21.1 provenance-tier seed + 21.2 Gemini
> wiring + 21.3 cold-acceptance harness + 21.4 content-credibility gate). M9 is
> the true Bet-2 test (public-research-driven config is "good enough" without
> manual cleanup). This wave ships the credible-synthesis *mechanism* and the
> *regression gate*, NOT a Bet-2 verdict. A third provenance tier
> `synthetic-grounded` lets domain-credible *fabricated* demo content survive
> the entity-exhaust conformer while genuinely-real sensitive fields stay
> plausible-fictional; the AC-21.1-3 PII invariant holds by construction (the
> two invariant families `exhaust-attribution` / `decision-thread-body` carry no
> provenance override, so a real exec name plus a fabricated quote can never
> co-emit regardless of provenance). The content-credibility gate is a
> single-source `CREDIBLE_PLACEHOLDER_LITERALS` registry owned by `conform.ts`
> that the detector imports (never re-transcribes), bound by two
> machine-checkable drift-guard tests so a future placeholder added without
> registry membership fails the build; the gate is secure-by-default and scopes
> to new emits, not a retroactive break on the archived launch trio. The
> 21.3 cold-acceptance run was a provider-failure / Gemini-quota-exhausted
> "not-run" across all 3 prospects, so **Bet-2 is INSTRUMENT-ONLY: neither
> validated nor falsified by this wave** — the harness and signals exist; the
> empirical cold test did not execute. No "Bet-2 validated" / "journey passed"
> claim appears on any surface (bet-signals.md, PR #9 HONESTY,
> scripts/cold-acceptance.ts) and the founder-voice FOUNDER-BETS § Live is
> unedited. The live Gemini provider is wired host-side only: `@google/genai` is
> never imported into `src/modules/*`, is not a `package.json` dependency, and
> no key is committed (secret scan clean) — the in-repo conformer stays pure.
> No Security section: the provenance/trust-boundary hardening is preventive
> correctness on a never-shipped surface, not a shipped-then-patched
> vulnerability. CI run all 6 jobs green on the merge commit (47 files / 1046
> Vitest tests, validate-configs 45/0, tsc 0). Two non-blocking carries went to
> the backlog (TaskMaster #22 bug-security: rotate Gemini API key; #23 bug-test:
> behaviorally pin the 4 indexed-pattern conform call-sites). M9 stays `active`
> — with W1 shipped `waves_pending == 0`, but the
> `active → maintenance-tail → shipped` transition and parent TaskMaster #21
> disposition are wave-12 N-1's job (VERIFY-PRINCIPLES r2), NOT L's; recording
> the transition here would be a lifecycle violation.

#### Added

- `synthetic-grounded` provenance tier — `FactProvenanceSchema` (`src/modules/research-input/schema.ts`) admits a third closed-enum value alongside `verified-public` / `generated-scenario`; `RESEARCH_INPUT_VERSION` bumped 1→2; the vendored `customer-config` skill copy updated to match (`check-vendored-schema-drift` CI green). `realism-policy.classifyField` returns `neutral` (survives the conformer, no genericization) for `synthetic-grounded` only on families that explicitly opt in, and `sensitive` regardless of provenance for the two invariant families `exhaust-attribution` / `decision-thread-body` so domain-credible fabricated content lands verbatim while real sensitive data stays plausible-fictional. Additive change; all existing tests + `pnpm run validate-configs` on the shipped demos stay green. (#9)
- Content-credibility regression gate — `conform.ts` exports one canonical `CREDIBLE_PLACEHOLDER_LITERALS` registry of its credible-content placeholder forms; its own substitution call-sites draw from that single source and the detector imports it (no re-transcription). `pnpm run validate-configs` exits non-zero naming slug + offending field + value when a non-blocklisted narrative field matches a registry member, and passes when none do; the blocklist is exactly the two AC-21.1-3 invariant families. Two machine-checkable drift-guard tests fail the build if a conform.ts placeholder is added without registry membership or if the detector's scoped set silently widens. Secure-by-default; scopes to new emits — the archived launch trio is a documented known-empty baseline, not a retroactive CI break. (#9)
- Host-side Gemini synthesis provider wiring — a host-side provider-call function (Gemini `@google/genai`) produces the synthesis payload with a cost-ceiling guard checked before the call (typed `cost-ceiling-abort` on exceed, zero calls), API key from `.env.local`/env only (typed `provider-unconfigured` with a friendly presenter message when absent, no crash, no partial write), and typed `provider-failure` degrade on 5xx/timeout/malformed. `@google/genai` is host-side only and never imported into `src/modules/*`; per-fact provenance is threaded so research-grounded facts become `synthetic-grounded` and ungrounded ones fail safe to `generated-scenario`. SDK doc authored at `command-center/dev/SDK-Docs/Gemini/gemini.md`. (#9)
- Cold-acceptance harness — `scripts/cold-acceptance.ts` drives the full shipped chain (classifyIcp → selectValueMoments → conformSynthesisPayload → emitConfig) for N real prospect URLs through the live provider, with a frozen presenter-rating rubric (`command-center/testing/credibility-rubric.md`) committed before any rating runs and per-prospect Bet-2 signals recorded into `command-center/product/bet-signals.md`. The 2026-05-17 run recorded all 3 prospects as not-run (provider-failure / Gemini quota), emitting an honest bounded Bet-2 read of INSTRUMENT-ONLY (neither validated nor falsified) with no fabricated pass and no partial demo write. (#9)

### M5-W2 — Presenter-rehearsal-capture harness + 3 per-customer RUNBOOKs (wave 11, 2026-05-17, PR #8 9c9a0dd)

> Second and final wave of M5's two-wave plan (W1 = 5.1/5.2/5.3/5.6 measurement
> surface, W2 = 5.4 rehearsal-capture / 5.5 run-book). With W2 shipped the M5
> wave-plan is FULLY delivered (W1 + W2). M5 is the FALSIFIER milestone for all
> three founder bets; M5-W2 closes the wave-plan as a delivery fact but does NOT
> validate Bet-2. The 5.4 rehearsal sweep drives the EXISTING shipped runtime
> `pnpm run demo -- --customer=<slug>` across all three W1 demos
> (goautonomous / zinco / gostalabs) in one persistent Playwright MCP session
> (never `browser_close` mid-sweep), captures a screenshot baseline per chosen
> value-moment scene plus the Launcher, and emits TWO separated outputs: (1) a
> bounded MECHANICAL presenter-safety verdict scoped strictly to the exercisable
> render / console / transition surface (MECHANICAL-PASS — demo boots HTTP 200,
> scenes render substantively, no console-fatal, no broken navigation;
> corroborates wave-10 T-9 9/9-clean) that EXPLICITLY names the unexercised
> surface (live-Gemini-synthesis content quality is NOT exercised in-env, no
> provider; PRODUCT-PRINCIPLES r2 conformant), and (2) the captured-generic
> content-credibility gap recorded as a NAMED Flow-2 defect class
> (CONTENT-CREDIBILITY-GAP / CAPTURED-GENERIC-FIXTURE — identical placeholder
> `Northfield Ops` / `Clearway Group` entities and generic exhaust across all
> three demos regardless of domain), NOT a passing green baseline. The 3
> `demos/<slug>/RUNBOOK.md` presenter-handoff docs each carry the mandatory
> verbatim posture section (presenter-ready mechanical surface vs the KNOWN
> content-credibility gap requiring substantive content re-tailoring before a
> real sales call vs the next action) and present NO Bet-2-validated /
> sales-ready claim; founder spot-check sign-off is framed as the async
> milestone-exit step, not a wave-blocking gate. The honest,
> security/correctness-relevant read: the rehearsal surfaced and the RUNBOOKs
> document the captured-generic content-credibility gap; **Bet-2 is NEITHER
> validated NOR cleanly falsified** — the decisive live-provider synthesis run
> (Sponge's Gemini synthesis step against real prospect research) is the true
> Bet-2 test and is recommended as the immediate next milestone. No Security
> section: no shipped-then-patched vulnerability; the rehearsal re-confirms a
> never-shipped internal surface. Zero `src/` delta (994/46 unit tests green,
> identical to wave-10, zero regression; CI run all 6 jobs green). M5 stays
> `active` — with W2 shipped `waves_pending == 0`, but the
> `active → maintenance-tail → shipped` transition and parent TaskMaster #5
> `done` disposition are wave-11 N-1's job (the terminal-M5 N-1, per the
> M3-wave-6 / M4-wave-9 terminal-N-1 precedent), NOT L's; recording the
> transition here would be a lifecycle violation.

#### Added

- `e2e/rehearsal/` — presenter-rehearsal-capture Playwright harness: `rehearsal-sweep.spec.ts` + `rehearsal.config.ts` drive a 3-prospect dress-rehearsal sweep over the shipped `pnpm run demo -- --customer=<slug>` runtime in one persistent MCP session (never `browser_close` mid-sweep), `baselines/<slug>/*.png` (12 screenshot baselines across goautonomous / zinco / gostalabs — chosen value-moment scenes + Launcher), and `capture-record.json` recording the bounded MECHANICAL-PASS verdict, the explicitly-named unexercised live-synthesis surface, and the captured-generic content-credibility gap as a NAMED Flow-2 defect class distinct from the mechanical verdict. The harness consumes only shipped artifacts; zero `src/` delta. (#8)
- `demos/goautonomous/RUNBOOK.md`, `demos/zinco/RUNBOOK.md`, `demos/gostalabs/RUNBOOK.md` — per-customer presenter run-books: scene order, talking points, edge cases, launch command, iterate-between-calls notes, each reflecting its customer's 5.4 rehearsal findings. Each carries the mandatory verbatim posture section (presenter-ready mechanical surface vs the KNOWN content-credibility gap needing substantive content re-tailoring vs the next action — a live-provider synthesis run is the true Bet-2 test, recommended as the immediate next milestone), with per-prospect substantive-cleanup records pointing to `command-center/product/bet-signals.md`. No RUNBOOK presents the captured-generic demos as Bet-2-validated or sales-ready; founder sign-off is framed as the async milestone-exit step. (#8)

### M5-W1 — Three launch-demo Bet-2 measurements + Bet-signal instrument (wave 10, 2026-05-17, PR #7 abf0962)

> First of M5's two-wave plan (W1 = 5.1/5.2/5.3/5.6 measurement surface, W2 =
> 5.4 rehearsal-capture / 5.5 run-book — PENDING). M5 is the FALSIFIER milestone
> for all three founder bets; M5-W1 is the Bet-2 (public-research-driven config
> is "good enough" without manual cleanup) falsifier surface. This wave ships a
> measurement instrument and three launch-demo data points, NOT a Bet-2 verdict.
> `command-center/product/bet-signals.md` (5.6) is authored FIRST and FROZEN at
> its commit with a binding pre-stated substantive-vs-cosmetic cleanup rubric
> and a bounded-conclusion frame (the rubric cannot be retrofitted to make the
> launch trio look clean). Then the SHIPPED M4 `customer-config` skill is run
> against `goautonomous.io` / `zinco.ai` / `gostalabs.com`, each emitting a
> drop-in `demos/<slug>/config.json` + `demos/<slug>/data/*.json`, captured as
> an immutable raw-emit snapshot per prospect BEFORE any edit, with the honest
> Bet-2 cleanup record measured against the snapshot SHA (never a polished
> state). The measured read is BOUNDED and recorded as a leading indicator: the
> research/classify/select/realism/plumbing fidelity is STRONG and
> prospect-grounded across all three ICP shapes (Go Autonomous →
> B-complex-enterprise, Zinco → C-multi-client-agency, Gosta Labs → A-rollup;
> validate-configs 45/0, spot-check exit 0, demo boots HTTP 200), but
> entity/exhaust CONTENT fidelity is NOT measurable in-env (no live Gemini
> synthesis provider) so all three demos need substantive content re-tailoring
> from a captured-generic fixture. Bet-2 is NEITHER validated NOR cleanly
> falsified; the decisive surface (live synthesis quality) is unexercised and
> the true Bet-2 test is a live-provider synthesis run. The
> security/correctness-relevant outcome: the realism-policy trust boundary held
> across all three prospects with zero real-PII / real-name leak onto fabricated
> fields (B-6 `/review` + V-1 confirmed). No Security section: the realism-policy
> hardening is preventive correctness re-confirmed on a never-shipped surface,
> not a shipped-then-patched vulnerability. Zero `src/` delta (994 unit tests
> green, identical to wave-9, zero regression), CI run 25985495099 all 6 jobs
> green. M5 stays `active` — the M5 wave-plan W2 (5.4/5.5) is still PENDING; the
> `active → maintenance-tail` transition is a future N-1's job once
> `waves_pending == 0`, not L's.

#### Added

- `command-center/product/bet-signals.md` — the M5-W1 measurement instrument: a falsifiable per-bet signal spec (Bet 1 conversion-lift / Bet 2 cleanup-frequency / Bet 3 credibility-stall) with a per-call note template, a pre-stated and FROZEN substantive-vs-cosmetic manual-cleanup rubric (`substantive_cleanup_count / 3` against the FOUNDER-BETS falsifier threshold of ≥ 2 of 3), and an explicit bounded-conclusion frame stating M5-W1 is a leading indicator and NOT a Bet-2 verdict. Doc/instrument only — deterministic, no code execution, zero secrets or PII. (#7)
- `demos/goautonomous/`, `demos/zinco/`, `demos/gostalabs/` — three launch-demo configs (`config.json` + per-domain `data/*.json` in the `config-loader` `CustomerConfigSchema` / data-schema v2 shape) emitted by the SHIPPED M4 `customer-config` skill from genuine public research per prospect, each captured as an immutable raw-emit snapshot (commit SHAs `ce0ffa0` / `9f62275` / `9e119ff`) before any edit. Each passes `pnpm run validate-configs`, `pnpm run spot-check -- <slug>`, and `pnpm run demo -- --customer=<slug>` (boots HTTP 200, chosen value-moment scenes render). Each carries an honest Bet-2 cleanup record in `bet-signals.md` measured against its snapshot SHA, never a polished state. (#7)

#### Changed

- The host-side `~/.claude/skills/customer-config/SKILL.md` "Output" section and Flow-1 step-7 mapping are corrected to the ACTUAL shipped emitter layout: `demos/<slug>/config.json` + `demos/<slug>/data/{entities,exhaust,tasks,risks,decisions,agents,playbooks,lineage}.json` (scenes embedded in `config.json`), replacing the stale flat `demos/<slug>/{config,entities,exhaust,scenes}.json` documentation; the step-7 emitter attribution is corrected from `4.5 (W2)` to `4.7 config-emitter (M4-W3)`. `pnpm run validate-configs` 45/0 on the three new slugs proves the `data/`-layout is the de-facto contract. SKILL.md is host-side and not in repo VCS by spec design, so this change is not in the commit diff (recorded in the L-1 deliverable + commit body). (#7)

### M4-W3 — Config emitter + spot-check + vendored-types drift-CI (wave 9, 2026-05-16, PR #6 bc36d91)

> Third and final M4 wave (W1 = 4.1/4.3/4.6, W2 = 4.2/4.4/4.5, W3 = 4.7/4.8/4.9):
> the emit + verify terminal bundle that completes the `customer-config` skill.
> `config-emitter` (4.7) consumes the W2-shipped value-moment selection and
> conformed synthesis output and writes a per-customer `demos/<slug>/` directory;
> `spot-check` (4.8) is a read-only pre-call presenter CLI that renders a
> generated config without launching the demo; and `data-schema-vendor` (4.9)
> snapshots the data-schema TypeScript surface and adds a sixth, additive CI job
> that fails any PR which drifts the vendored copy from source. With W3 shipped
> the M4 wave-plan is fully delivered (W1 + W2 + W3) and **the `customer-config`
> skill is now RUNNABLE END-TO-END** — a prospect URL plus optional context now
> produces a drop-in `demos/<slug>/` config. The B-6 `/review` gate caught and
> fixed three real pre-merge defects (C-1 cross-domain rename false-clean in the
> drift detector, H-1 partial-files-on-io-error in the emitter, H-2 its
> crash-recovery sibling) and converged within the cap-3 review budget with
> regression goldens now in the suite; the correctness/security-relevant outcome
> is that emit is atomic (validate-all-in-memory, zero partial files on invalid
> input) and the per-domain drift-CI cannot false-clean a cross-domain field
> rename. 994 unit tests green (+44 over the B-4 950), tsc 0, CI run 25977929388
> all 6 jobs green (including the new `check-vendored-schema-drift`). No Security
> section: the hardening is preventive correctness on never-shipped modules
> (Added/Changed/Fixed), not a shipped-then-patched vulnerability. M4 wave-plan
> is fully shipped but M4 stays `active` — the `active → maintenance-tail`
> transition is a future N-1's job once `waves_pending==0`, not L's.

#### Added

- `config-emitter` module (`src/modules/config-emitter/`): a pure deterministic emitter that takes a prospect shape, `ResearchInput`, the 4.4 `ValueMomentSelection`, the 4.5 `ConformedOutput`, and a slug, and writes `demos/<slug>/config.json` plus the per-domain `demos/<slug>/data/*.json` in the `config-loader` `CustomerConfigSchema` / data-schema v2 shape. It validates every output in memory against the Zod schemas BEFORE any filesystem write, so an invalid input yields a typed error and zero partial files. Re-running for the same `(prospect, shape, research, captured-synthesis)` produces a byte-identical `demos/<slug>/` (sorted-key serialization, FNV-1a deterministic ids, no `Date`/random/locale). Emitted `scenes[]` are prospect-distinct (never the `_template` byte-identical default), the cross-entity-process wedge id survives into the emitted config when the shape admits it, and the 4.5 realism-policy classification is preserved at emit so a researched real name can never be un-redacted onto a fabricated field. (#6)
- `spot-check` module (`src/modules/spot-check/`) and `pnpm run spot-check -- <slug>`: a read-only pre-call presenter sanity CLI that renders a generated `demos/<slug>/` (entities / exhaust / scenes summary) WITHOUT launching the full Vite demo. It consumes `@/modules/config-loader` and `@/modules/data-schema` (no parallel re-implemented parser), is non-TTY / CI-safe, never writes or mutates `demos/` (mtime-asserted unchanged), and surfaces a friendly typed discriminated-union error rather than a stack trace on a missing or invalid slug. (#6)
- `data-schema-vendor` module (`src/modules/data-schema-vendor/`) and an ADDITIVE sixth CI job `check-vendored-schema-drift` in `.github/workflows/ci.yml`: the skill vendors the data-schema TypeScript type surface as a plain-TS snapshot (`vendored/types.ts`) carrying the `DATA_SCHEMA_VERSION` literal (zero-dependency, not a JSON-schema export), and the new job compares the vendored copy against `src/modules/data-schema` on every PR — a non-zero exit with a clear scoped message on any added / removed / renamed field or a `DATA_SCHEMA_VERSION` bump without a re-vendor, and a fail-loud (not silent-pass) when the vendored copy is absent. The comparison shells out via absolute-path `execFileSync(/usr/bin/grep, /usr/bin/diff)` with no shell and no `PATH` lookup so it cannot false-clean. The five existing CI jobs are byte-unchanged. (#6)

#### Changed

- The `customer-config` skill is now RUNNABLE END-TO-END. With the W3 emitter, spot-check, and drift-CI landed on top of the W1 scaffold/classifiers and the W2 research/generation pipeline, invoking the skill with a prospect URL plus optional free-text context now produces a drop-in `demos/<slug>/config.json` plus data files that pass `pnpm run validate-configs` and round-trip the `config-loader` Option-A per-customer-data seam. The host-side `~/.claude/skills/customer-config/SKILL.md` "NOT YET RUNNABLE END-TO-END" marker is retired and its vendored-surface table corrected to match the shipped data-schema TS vendor + version token (closes the #20-G2 doc-vs-shipped drift). (#6)

#### Fixed

- The B-6 `/review` gate caught and closed three real pre-merge defects before they could ship and locked each with a regression golden now in the 994-test suite: C-1 — the 4.9 drift detector used a flat global field-name set that would false-clean a cross-domain rename (e.g. `risks.title → risks.name`), now a per-domain comparison that returns a precisely scoped `drift` / exit 1; H-1 — the 4.7 emitter could leave partial files on a mid-write io error, now an atomic validate-all-in-memory then temp-write-and-rename with zero partial files on invalid input; H-2 — H-1's crash-recovery sibling, the emitter now unconditionally reaps both the `.tmp` and `.old` aside directories at start-of-run so a prior crashed run cannot wedge a re-run. The review cycle converged within the cap-3 budget (cleaner than the prior wave's cap-exhaustion). (#6)

### M4-W2 — Research + generation pipeline (wave 8, 2026-05-16, PR #5 77decce)

> Second of M4's three waves (W1 = 4.1/4.3/4.6, W2 = 4.2/4.4/4.5, W3 = 4.7/4.8/4.9):
> the research → select → generate pipeline. Three net-new in-repo modules feed the
> host-side `customer-config` skill — `research-adapter` (4.2) conforms any provider's
> output to the W1 `research-input` contract, `value-moment-selector` (4.4) picks the
> 1–3 demo scenes, and `entity-exhaust-generator` (4.5, a Synthesis-Conformer) validates
> a host-side synthesis payload and threads per-fact provenance through realism-policy.
> The B-6 `/review` gate caught and fixed seven real pre-merge defects; a founder
> decision (product-decisions.md [2026-05-16] Option 1, in lieu of BOARD per always-on
> rule 13(e)) closed the `adapt()` throw-class by construction and added a 33/33
> structural property proof-gate. The trust-boundary hardening (real-name-leak fail-safe
> and provenance fail-safe-to-`generated-scenario`) is same-wave preventive hardening of
> never-shipped modules, so it lands in Added/Changed (no Security section: that is
> reserved for vulnerabilities that shipped to users and were patched after the fact).
> 869 unit tests green (+49 over the B-5 820), tsc 0, CI run 25974245822 5/5 green. The
> `customer-config` skill is W1+W2 but still honestly NOT YET RUNNABLE END-TO-END — the
> config emitter, spot-check, and vendored-data drift-CI are M4-W3 (4.7/4.8/4.9). M4
> wave-plan W3 remains, so M4 stays `active` — the `active → maintenance-tail`
> transition is a future N-1's job once `waves_pending==0`, not L's.

#### Added

- `research-adapter` module (`src/modules/research-adapter/`): a provider-agnostic conformer that takes a prospect URL plus optional free-text and returns a `ResearchInput` accepted by the W1 `ResearchInputSchema` (imports the W1 barrel; no hand-redeclared shape, no `z.any()`/passthrough escape). Every fact-bearing field carries a `SourceRef` with explicit `provenance` (grounded → `verified-public`, ungroundable → `generated-scenario`, never absent and never a fabricated `verified-public`). It wraps the host-side Gemini provider with a per-URL+per-shape cache (a 2nd identical call inside the window makes no new provider call) and a cost-ceiling abort that returns a typed result before the over-ceiling call. The throw-class is closed by construction (founder Option 1) so a provider 5xx / rate-limit / network failure surfaces a typed failure the skill degrades from (documented fallback: manual brief), never a silent empty `ResearchInput` posing as researched. (#5)
- `value-moment-selector` module (`src/modules/value-moment-selector/`): a pure deterministic selector that takes an `IcpClassification` plus research output and returns 1–3 scene ids from the `scene-catalog` (never 0, never >3; identical input → identical ordered list). It enforces the WD-W8-1 cross-entity-process wedge invariant — the `processes` scene is always in the set for Shape B (complex-enterprise) and Shape C (multi-client agency), and for Shape A (rollup) only when research carries a cross-portfolio-process signal; the Shape-A-no-signal exclusion is the sole legitimate drop and is explicitly asserted. (#5)
- `entity-exhaust-generator` module (`src/modules/entity-exhaust-generator/`): a Synthesis-Conformer (symmetric with the 4.2 Adapter). High-entropy prospect-grounded synthesis is host-side (the skill's Gemini call, same provider, no new dependency or SDK-Docs); the in-repo module is a pure conformer over a captured synthesis payload that Zod-validates entities/exhaust/tasks/risks/decisions against frozen data-schema v2, applies realism-policy, and threads provenance. It is deterministic over a fixed captured payload (the host-side LLM synthesis is captured per-shape as the fixture; no live LLM in CI) and consumes the W1 `VerifiedPublicResearchInput` / `ResearchInputFields` types (W2-forward types now exercised, not pruned). (#5)

#### Changed

- The realism-policy trust boundary is now actually threaded end-to-end in the in-repo conformer (WD-W8-2): every field mapping to a realism-policy family is classified via `classifyField({fieldFamily, provenance})` with `provenance` carried from the originating research fact's / synthesis-payload item's `SourceRef.provenance`, and absent/unknown provenance fails safe to `generated-scenario`. No field bypasses `classifyField`. W1 shipped the provenance-capable contract but did not apply it; W2 is where provenance is genuinely applied per field. (#5)

#### Fixed

- Trust-boundary and adapter hardening: the B-6 `/review` gate cycle caught and closed seven real pre-merge defects before they could ship — OPEN-B5-1 (provenance-threading asymmetry), C-1, C-2, C-2-SIBLING, H-1, H-2, H-3 — and a founder decision (product-decisions.md [2026-05-16] Option 1) closed the `adapt()` throw-class by construction with a 33/33 structural property proof-gate. The security-relevant outcomes: a researched real exec name can never appear on a fabricated quote or decision-thread body (`exhaust-attribution` and `decision-thread-body` emit plausible-fictional and classify `sensitive` regardless of provenance), and a crafted/absent field-family key fails safe to `generated-scenario` → `sensitive` rather than leaking a real-sensitive value (the OBS-W7-4 `Object.hasOwn` proto-chain lesson is load-bearing here). Same-wave preventive hardening of never-shipped modules; independently re-confirmed closed at V-1 (Karen + Jenny APPROVE) and V-2 (not re-opened). (#5)

### M4-W1 — Customer-config skill foundation (wave 7, 2026-05-16, PR #4 4d2bc93)

> First of M4's three waves (W1 = 4.1/4.3/4.6, W2 = 4.2/4.4/4.5, W3 = 4.7/4.8/4.9):
> the skill-foundation + pure-classifier bundle. A net-new versioned `research-input`
> Zod contract (WD-W7-1) becomes the shared input both `icp-classifier` and
> `realism-policy` consume, and the shape W2's research-adapter (4.2) must conform
> to. The `customer-config` Claude Code skill is scaffolded host-side at
> `~/.claude/skills/customer-config/` (NOT in repo VCS by spec design) and is
> honestly marked NOT YET RUNNABLE END-TO-END — the research-adapter, scene
> selector, and config emitter land in M4-W2/W3. B-6 `/review` caught and fixed
> pre-merge a CRITICAL `realism-policy` prototype-chain fail-safe bypass; it was
> independently re-verified at V-1/V-3 including an adversarial custom-config
> prototype-pollution probe. 662 unit tests green, tsc 0. M4 wave-plan W2 + W3
> remain, so M4 stays `active` — the `active → maintenance-tail` transition is
> wave-7 N-1's job, not L's. 1 LOW accepted-debt (#19) and a doc-vs-shipped drift
> note (#20: G-1 stale golden comment + G-2 skill vendor-table understatement) are
> carried forward to M4-W2.

#### Added

- `research-input` module (`src/modules/research-input/`): a net-new versioned, Zod-typed, drift-checkable contract for prospect research input. Carries a `__researchInputVersion` literal and per-fact provenance (`verified-public` | `generated-scenario`), is provider-agnostic with every field individually justified, and mirrors the data-schema-v2 / scene-catalog vendoring pattern. It is the shared input to `icp-classifier` and `realism-policy` and the output shape W2's research-adapter (4.2) must conform to; live drift-CI is the M4-W3 (4.9) job. (#4)
- `icp-classifier` module (`src/modules/icp-classifier/`): a pure deterministic `classifyIcp(ResearchInput) → { shape, confidence, rationale }` where `shape` is the `z.infer` off the scene-catalog `IcpShapeSchema` (no hand-redeclared union). Sparse input yields `neither` / low confidence, ambiguous input resolves via a deterministic named tiebreak, and empty input yields `neither` at the confidence floor. Ships with golden fixtures from the real public footprint of the launch trio (goautonomous.io / zinco.ai / gostalabs.com) plus synthetic A/B/C/neither anti-overfit coverage. (#4)
- `realism-policy` module (`src/modules/realism-policy/`): a data-driven `classifyField({ fieldFamily, provenance? }) → "neutral" | "sensitive"` over 30 field families across 8 data-schema-v2 domains, defined as a config object (not a switch) so a new field category needs zero TypeScript change. Carries a version literal; an unknown field family fails safe to `sensitive`. The fail-safe is guarded with an `Object.hasOwn` own-property check so a crafted `__proto__` / inherited field-family key cannot slip past the unknown-family `sensitive` fail-safe and leak a real-sensitive value (Bet-2 trust-boundary): a CRITICAL caught at B-6 `/review`, independently re-verified closed at V-1 and V-3 including an adversarial custom-config prototype-pollution probe. Same-wave preventive hardening of a never-shipped module. (#4)
- `customer-config` Claude Code skill scaffold at `~/.claude/skills/customer-config/` (SKILL.md + frontmatter + invocation interface + References/scripts/fixtures). Documents the URL + optional-context → `demos/<slug>/` invocation interface and the vendored-`data-schema` layout. Host-side install artifact, not tracked in repo VCS by spec design, and explicitly NOT YET RUNNABLE END-TO-END until M4-W2/W3 land the research-adapter, scene selector, and config emitter. (#4)

### M3-W2 — Demo-runtime wiring/runtime/CI (wave 6, 2026-05-16, PR #3 5f4f56e)

> Second and final M3 wave-plan entry: the runtime wiring on top of the W1
> data/config foundation. `scene-router` becomes the sole route registrar
> (`src/router.tsx` builds every scene route from the Zod scene-catalog with
> zero hardcoded scene paths), the Launcher is now data-driven from the
> customer's curated `scenes[]` (founder-approved v9 visual unchanged — a
> data-source change only), and a `pnpm run demo -- --customer=<slug>` CLI
> boots Vite with a chosen customer config. `validate-configs` was re-pointed
> from the data-schema fixtures to every `demos/<slug>/` and a `demos/_template/`
> authoring exemplar was added. B-6 `/review` caught and fixed pre-merge a dead
> `/entity/:id` tile for `requiresEntityId` curated scenes plus an `Entry`-id
> leak into curated tiles. One CI fix-up cycle reconciled the e2e spec to the
> new data-driven Launcher contract (Launcher source untouched). With W2 shipped
> the M3 wave-plan is fully delivered (W1 + W2); M3 stays `active` — the
> `active → maintenance-tail` transition is N-1's job, not L's.

#### Added

- `scene-router` module: the sole scene-route registrar. `buildRouteMap()` derives the route table from the Zod scene-catalog (duplicate-id assertion + route-registered defense-in-depth), `useActiveScene` resolves the active scene from the URL with deep-link persistence, and `selectCuratedScenes` is a pure deterministic per-customer curated-tile selector. (#3)
- `pnpm run demo -- --customer=<slug>` CLI: parses the slug (default `_default`), sets `VITE_DEMO_CUSTOMER`, and starts Vite programmatically so a presenter boots straight into one customer's demo; a bare `pnpm run demo` falls back to `_default`. This is the WD-1 delta over the prior bare `demo: vite` placeholder. (#3)
- `demos/_template/` authoring exemplar: a schema-valid `config.json` plus the eight per-domain `data/*.json` files showing the expected per-customer shape; validated (not excluded) by `validate-configs` per WD-3. (#3)

#### Changed

- The Launcher renders from `customerConfig.scenes[]` instead of the M2 fixture seed (WD-2 / BOARD-V-3-#10): the curated 1–3 tiles, titles, blurbs, and thumbnails are per-prospect and the HeaderBand shows the customer name and framing line. The founder-approved v9 mockup visual is unchanged — only the data source moved. Unknown scene ids surface a non-crashing presenter note. (#3)
- `src/router.tsx` builds its scene routes dynamically from `scene-router` (PD-W6-ROUTING-1): zero hardcoded scene `path:` literals, the catalog is the single source of route truth, and all 11 M2 scene routes plus `/__boot` and the catch-all are regression-free. (#3)
- `scripts/validate-configs.ts` re-pointed from the data-schema `__fixtures__/` to every `demos/<slug>/`: it Zod-validates each customer's `config.json` and eight data domains and fails CI on schema drift, reusing the existing `validate-configs` CI job (no new pipeline). (#3)

#### Fixed

- Curated `requiresEntityId` scenes (e.g. `entity-detail`) now resolve to a concrete `/entity/<seed-entity-id>` instead of a dead `/entity/:id` "not found" tile; when no entity exists the tile is excluded and the scene id is surfaced in a presenter note rather than rendering a broken tile. Caught at B-6 `/review`. (#3)
- Catalog `category:"Entry"` ids (e.g. the Launcher itself) are excluded from curated tiles, removing a self-referential `/` tile. Caught at B-6 `/review`, folded into the same fix. (#3)
- One CI fix-up cycle reconciled `e2e/scenes.spec.ts` to the WD-2 data-driven Launcher contract (aria label, customer name, HeaderBand heading); the Launcher source was already correct and was not touched. (#3)

### M3-W1 — Demo-runtime data/config foundation (wave 5, 2026-05-16, PR #6 + PR #2)

> First of M3's two waves: the data/config foundation modules (`config-loader` 3.1,
> `mock-data-layer` 3.3, `scene-catalog` 3.4). M3-W2 (scene-router 3.2, the
> `pnpm run demo` CLI 3.5, and the `validate-configs` CI job 3.6) remains, so M3
> stays `active`. Mid-wave the project GitHub remote was migrated to
> `memphyssk/sponge-demo` after an account-level Actions billing block broke CI
> repo-wide; a clean-new-repo reproduction falsified the initial repo-bound
> diagnosis and localized the cause to account billing, which the founder fixed.
> The V-block then caught a blocking spec-drift (F1): the loader validated each
> customer's data then discarded it, so the "per-prospect" mock was customer-
> invariant — a falsifier for the per-prospect-customization bet. BOARD
> `V-bet3-seam-wave-5` resolved it 7/7 Option A (rework-in-place); the per-customer
> data seam now holds end-to-end and was re-verified by Karen + Jenny.

#### Added

- `config-loader` module: reads `demos/<slug>/{config.json,data/*.json}`, Zod-validates against data-schema v2, surfaces friendly placeholder copy on missing/invalid input (no white screen), and exposes a typed `CustomerConfig` (including the BOARD-V-3-#10 curated 1–3 `scenes[]` list) plus the validated per-customer `data` payload through React context; the public type is vendor-ready for the customer-config skill with a drift-check. (#6, #2)
- `mock-data-layer` module: seeds per-scene state derived from the loaded customer config (not the M2 fixture seed), with presenter-driven progression, in-flight continuity (no instant snap), and a deterministic idempotent reset; no live data, LLM, or backend; fake-timer deterministic tests. (#6, #2)
- `scene-catalog` module: static value-moment catalog with per-ICP metadata consumed by both the runtime and the customer-config skill, authored as a shared contract with a drift-check; every catalog entry maps to a real `src/router.tsx` route. (#6)

#### Fixed

- Per-prospect demo data is now genuinely per-customer (F1). The loader previously Zod-validated each customer's `demos/<slug>/data/*.json` and then discarded it while `mock-data-layer` seeded from a static customer-invariant fixture, so two different prospects rendered identical entities, risks, and agent findings. `ConfigLoadSuccess` now additively carries the validated `data` and the mock layer derives every seed from it; a falsifiable two-distinct-customers regression test guards the seam. Resolved via BOARD `V-bet3-seam-wave-5` (7/7 Option A, rework-in-place). (#2)
- Pre-merge demo-fragility hardening at B-6 `/review`: a CRITICAL `config-loader` dual-barrel export, a HIGH `deepFreeze` early-return, and two MEDIUM correctness items were caught and fixed before merge. (#6)

#### Infrastructure

- Canonical GitHub remote migrated from `memphyssk/sponge` to `memphyssk/sponge-demo`; the old repo is retained read-only as the `sponge-archive` remote. Root cause of the trigger was an account-level GitHub Actions billing block that broke CI across the account (not a repo-bound orphaned-workflow phantom — that first diagnosis was falsified by a clean-new-repo reproduction); the founder cleared the billing block and CI was verified green (5/5) on the new repo at merge commit `43ab8cf`. No deploy surface exists in v1, so there was no release impact beyond CI. (#2)

### M2-W3 — Terminal polish: Satoshi font now actually loads (wave 4, 2026-05-15, PR #5)

> Single cross-cutting polish spec across the now-built M2 surface (task 2.13).
> The headline fix: Satoshi was specified by the DESIGN-SYSTEM but never actually
> rendering — vendored woff2 assets plus a `@font-face` correction now make it
> load. B-6 `/review` caught a CRITICAL "Silent Killer" the build phase missed
> (variable-font weight-600 rendering at ~400) and it was fixed before merge.
> M2-W3 is the LAST M2 wave-plan entry: with 2.13 done, all M2 subtasks (2.1–2.13)
> are complete. M2 stays `active` here — the `active → maintenance-tail`
> transition plus M3 decomposition are the next N-block's job, not L's.

#### Added

- Satoshi self-hosted as four vendored `public/fonts/*.woff2` assets (Regular, Medium, Bold, Variable) with `public/fonts/Satoshi-LICENSE.txt` (Fontshare FF EULA / Indian Type Foundry); no `@fontsource` or pnpm font dependency. (#5)

#### Fixed

- Satoshi now actually renders across every scene. A single `@font-face` rule maps all DESIGN-SYSTEM §2 weights (400/500/600/700) onto the variable `wght` axis via a `font-weight: 300 900` range. The prior approach declared scalar weights that did not pin the variable axis, so weight-600 silently rendered at the fvar default (~400) — a demo-fidelity defect caught at B-6 `/review` and verified closed with a `document.fonts.check` ×4 e2e guard. (#5)

#### Verified

- AC-B2 CRM dark agent-card contrast measured-PASS (17.72 / 6.91 against WCAG-AA) as a no-op confirmation; no contrast regression introduced by the font fix. (#5)
- V-2 honest doc-only corrections folded with no code change: gate-verdict provenance annotation precision, and the vendored-font license name corrected to "Fontshare EULA" to match the shipped `Satoshi-LICENSE.txt`. (#5)

### M2-W2 — 11 scene components (wave 3, 2026-05-15, PR #4)

> Shipped under a two-class build contract (CLASS A = 8 native scenes built fully
> from primitives; CLASS B = 3 integration mocks where only the injected Sponge
> payload region is fixture-driven and the host chrome is §8-exempt). A V-3 gate
> ESCALATE correctly caught that the Launcher scene-set was an unresolved product-
> contract conflict, not a trivial fast-fix; BOARD resolved it 7/7 Option B
> (Launcher curated-subset is authoritative; see ROADMAP M2 + product-decisions
> [2026-Q2]). A follow-up Launcher PD-conformant curation trim is tracked as
> TaskMaster #10 (M3). M2-W3 (task 2.13 polish) remains, so M2 stays active.

#### Added

- 11 scene routes wired through a central `src/router.tsx` (`createBrowserRouter`, `RouterProvider`): `/` Launcher, `/portfolio`, `/risks`, `/entity/:id`, `/tasks`, `/agents`, `/processes`, `/decisions`, `/integrations/slack`, `/integrations/email`, `/integrations/crm`, plus the preserved `/__boot` wave-1 diagnostic. Each scene renders from the in-repo typed seed `src/scenes/__fixtures__/seed.ts` with zero hardcoded prospect strings, and is reachable from the Launcher and via direct URL. (#4)
- 8 CLASS A native scenes (Launcher, Portfolio, Risk feed, Entity detail, Task assignment, Agent dispatch, Cross-entity process, Decision routing) composed entirely from the M2-W1 §8 primitives against data-schema v2 fixtures, each with a co-located RTL test. (#4)
- 3 CLASS B integration mocks (Slack, Email digest, CRM sidebar) rendering faithful host-app chrome with only the injected Sponge payload region fixture-driven. (#4)

#### Changed

- `deriveRiskState` hardened (CF-W2-2): the `openRisks: []` sentinel-overload is replaced with an explicit `hasRecentExhaust: boolean` parameter so a scene mapper cannot accidentally render a false `at-risk` state; the change is additive and non-breaking with no `__schemaVersion` bump. (#4)

#### Fixed

- `CrmSidebarMock` at-risk badge now derives risk state via `getDerivedRiskState` instead of reading the optional persisted `payload.entity.riskState`, removing a latent display-consistency gap (V-1 Karen V1-K1, V-3 fast-fix). (#4)
- Demo-fragility hardening: B-6 `/review` caught and fixed 3 HIGH demo-fragility issues plus 5 cheap correctness items before merge. (#4)
- Cosmetic favicon 404 on every scene route suppressed (V-3 fast-fix). (#4)

### M2-W1 — Component library primitives + data-schema v2 (wave 2, 2026-05-15, PR #3)

> Shipped via a BOARD V-2 re-entry: the original wave-2 PR (#2) merged but was V-block
> REJECTed (AC-G2 "props typed via data-schema z.infer" was claimed but false — components
> hand-redeclared domain unions the M1 schema lacked). BOARD adjudicated 6/7 Option A
> (founder-proxy dissented for schema-freeze Option B — founder may override per
> board-process § Rollback; see ROADMAP M2). PR #3 supersedes PR #2.

#### Added

- 12 project-specific DESIGN-SYSTEM §8 component primitives in `src/components/` — EntityCard, StatusPill, TrajectoryBadge, SourceTime, OwnerRow, FilterSegmented, QuietDropdown, SectionHeader, CountsList, ActivityFeedItem, ExhaustSnippet, HeaderBand — each with a co-located RTL test and re-exported through `src/components/index.ts` with its public `<Name>Props` type. (#3)
- `data-schema` v2: `Entities.trajectory` (required `accelerating | stable | slipping`), optional `Entities.riskState`, and a `deriveRiskState(entity, openRisks?)` helper encoding the canonical at-risk derivation rule; optional `Exhaust.sourceApp` vendor identity plus a `sourceChannelToApp` channel↔vendor map. (#3)
- HeaderBand `variant: "launcher" | "scene"` discriminated-union prop rendering structurally divergent DOM per variant (launcher: no avatar / no border; scene: avatar + border). (#3)

#### Changed

- `data-schema` `__schemaVersion` bumped `1` → `2` across all 8 domain schemas with `DATA_SCHEMA_VERSION = 2`; the v2 change is additive and non-breaking to `__schemaVersion: 1` consumers (no v1 runtime consumer existed). All 16 fixtures, `validate-configs`, and the round-trip tests updated for v2. (#3)

### M1 — Frontend foundation (wave 1, 2026-05-15, PR #1)

#### Added

- Vite 6 + React 19 + TypeScript (strict, `noUncheckedIndexedAccess`) single-package pnpm scaffold with a "Hello Sponge" boot page; cold dev server ready in under 5s. (#1)
- Tailwind 4 CSS-first setup (`@import "tailwindcss"` + `@theme`, no `tailwind.config.ts`) with shadcn/ui wired via `components.json`; a shadcn Button renders on the boot page with Tailwind utilities applied. (#1)
- `data-schema` Zod module at `src/modules/data-schema/`: schema + inferred type for all 8 domains (entities, exhaust, tasks, risks, decisions, lineage, playbooks, agents), each carrying a `__schemaVersion` literal, re-exported through a barrel `index.ts` with a `DATA_SCHEMA_VERSION` constant. (#1)
- 16 JSON fixtures (one valid + one invalid per domain) and a `pnpm run validate-configs` script that Zod-validates every fixture and exits non-zero with the failing path on a broken fixture. (#1)
- Path aliases `@/modules`, `@/components`, `@/scenes` resolving identically in Vite (dev + build) and `tsc`. (#1)
- Biome lint + format configuration; `pnpm run lint` is the formatting/lint gate. (#1)
- lefthook pre-commit hook running Biome check + `tsc`, blocking lint- or type-broken commits locally. (#1)
- GitHub Actions CI with exactly 5 jobs — `lint`, `typecheck`, `test-unit`, `test-e2e`, `validate-configs` — each with `timeout-minutes` and `permissions: contents: read`, no deploy job. (#1)
- Test harness: 19 Vitest unit/component tests (data-schema round-trip + boot-page smoke) and 3 Playwright E2E tests, all green in CI. (#1)
- Production build via `pnpm run build` producing a Vite bundle (260.41 kB JS / 57.38 kB CSS). (#1)
- package.json scripts `dev`, `demo`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `validate-configs` matching CLAUDE.md § Commands. (#1)
- `prepare` script (`lefthook install`) so a fresh clone auto-installs the pre-commit hook on `pnpm install`, making the local commit gate reproducible. (#1)
- `src/scenes/` directory placeholder so the declared `@/scenes` path alias resolves to a real directory ahead of M2 scene work. (#1)

#### Fixed

- `@vitejs/plugin-react` pinned to the Vite-6-compatible major (6.0.2 → 4.7.0) so the dev server and production build run without a peer-dependency mismatch. (#1)
