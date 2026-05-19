/**
 * api/telemetry.test.ts — boundary tests for the telemetry ingest Edge Function.
 *
 * Wave-15 S5 (B-3). No live Vercel Edge runtime. Pure function surface
 * (handler is an async function taking a standard Web API Request).
 *
 * Test inventory:
 *
 * POST boundary — valid input → 2xx (AC-6.6-4 happy path / DEV-W15-2)
 *   I-1. Valid TelemetryEvent[] with a scene-enter event → 202 Accepted.
 *   I-2. Valid TelemetryEvent[] with a scene-exit event → 202 Accepted.
 *   I-3. Valid mixed batch (enter + exit) → 202 Accepted with correct count.
 *
 * POST boundary — typed 4xx, never throws, never 5xx (AC-6.6-4 HARD)
 *   B-1. Non-JSON body → 400 INVALID_JSON.
 *   B-2. Empty body ("") → 400 INVALID_JSON.
 *   B-3. Body is JSON but not an array (object) → 400 SCHEMA_VALIDATION_FAILED.
 *   B-4. Wrong / absent schemaVersion (e.g. schemaVersion: 2) → 400 SCHEMA_VALIDATION_FAILED.
 *   B-5. Missing schemaVersion field entirely → 400 SCHEMA_VALIDATION_FAILED.
 *   B-6. Negative dwellMs on scene-exit → 400 SCHEMA_VALIDATION_FAILED.
 *   B-7. Oversized payload (> MAX_BODY_BYTES) → 413 PAYLOAD_TOO_LARGE.
 *   B-8. Over-count array (> MAX_EVENT_COUNT) → 413 PAYLOAD_TOO_LARGE.
 *   B-9. GET request → 405 METHOD_NOT_ALLOWED.
 *   B-10. DELETE request → 405 METHOD_NOT_ALLOWED.
 *   B-11. Body read failure (stream error) → 400 BODY_READ_ERROR.
 *
 * Invariant: no input ever throws / no input ever returns 5xx (AC-6.6-4 HARD)
 *   INV-1. Handler never rejects its returned Promise on any input.
 *   INV-2. Handler never returns status >= 500 on any input tested above.
 *
 * M7 negational fence — AC-6.6-6
 *   N-1. GET /api/telemetry → 405 (no read/query/dashboard surface).
 *
 * DEV-W15-2 / AC-6.3-4 — token-not-logged assertion (T-8 seed)
 *   T-1. A POST with a ?token= query parameter in the URL and an Authorization
 *        header: the console.log output does NOT contain the raw token string,
 *        the Authorization header value, or the literal string "DEMO_TOKEN_SECRET".
 *        The logged JSON contains ONLY the post-Zod-parse event fields.
 *
 * Note on T-1 assertion strength:
 *   The handler is called directly as a JavaScript function (no edge runtime
 *   isolation). console.log is spied on with vi.spyOn before the call and
 *   inspected after. The spy captures what was logged and we assert the raw
 *   token value is absent. This is a full in-process spy assertion — not
 *   weakened. Residual: in the real Vercel Edge sandbox the spy would not be
 *   injectable; that surface is UNEXERCISED-B3 (live network hop, no creds).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Import handler directly — pure async function over Web API Request/Response.
// The co-located module is imported with the .ts extension allowed by tsconfig
// (allowImportingTsExtensions: true).
import handler from "./telemetry.js";

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const SCHEMA_VERSION = 1;

const VALID_SCENE_ENTER = {
  schemaVersion: SCHEMA_VERSION,
  kind: "scene-enter" as const,
  sceneId: "scene-1",
  enteredAt: new Date().toISOString(),
  attribution: "acme",
};

const VALID_SCENE_EXIT = {
  schemaVersion: SCHEMA_VERSION,
  kind: "scene-exit" as const,
  sceneId: "scene-1",
  dwellMs: 4200,
  attribution: "acme",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a POST Request with a JSON body (default). */
function makePost(
  body: unknown,
  opts: { url?: string; headers?: Record<string, string> } = {},
): Request {
  const url = opts.url ?? "https://demo.sponge.app/api/telemetry";
  const extraHeaders = opts.headers ?? {};
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify(body),
  });
}

/** Build a POST Request with a raw string body (for non-JSON / oversized tests). */
function makeRawPost(rawBody: string, url = "https://demo.sponge.app/api/telemetry"): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody,
  });
}

/** Build a Request with a given HTTP method and empty body. */
function makeMethod(method: string): Request {
  return new Request("https://demo.sponge.app/api/telemetry", { method });
}

/** Parse the response body as JSON. */
async function json(r: Response): Promise<unknown> {
  return (await r.json()) as unknown;
}

// ---------------------------------------------------------------------------
// I: Valid input → 2xx (AC-6.6-4 happy path)
// ---------------------------------------------------------------------------

describe("POST — valid input → 202 Accepted", () => {
  it("I-1: valid TelemetryEvent[] with a scene-enter event → 202", async () => {
    const req = makePost([VALID_SCENE_ENTER]);
    const res = await handler(req);
    expect(res.status).toBe(202);
    const body = await json(res);
    expect(body).toMatchObject({ accepted: 1 });
  });

  it("I-2: valid TelemetryEvent[] with a scene-exit event → 202", async () => {
    const req = makePost([VALID_SCENE_EXIT]);
    const res = await handler(req);
    expect(res.status).toBe(202);
    const body = await json(res);
    expect(body).toMatchObject({ accepted: 1 });
  });

  it("I-3: valid mixed batch (enter + exit) → 202 with correct count", async () => {
    const req = makePost([VALID_SCENE_ENTER, VALID_SCENE_EXIT]);
    const res = await handler(req);
    expect(res.status).toBe(202);
    const body = await json(res);
    expect(body).toMatchObject({ accepted: 2 });
  });
});

// ---------------------------------------------------------------------------
// B: typed 4xx on malformed/invalid input — never throws, never 5xx (AC-6.6-4)
// ---------------------------------------------------------------------------

describe("POST — typed 4xx on malformed/invalid input (AC-6.6-4 HARD)", () => {
  it("B-1: non-JSON body → 400 INVALID_JSON", async () => {
    const req = makeRawPost("not json at all!!!");
    const res = await handler(req);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "INVALID_JSON" } });
  });

  it("B-2: empty string body → 400 INVALID_JSON", async () => {
    const req = makeRawPost("");
    const res = await handler(req);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "INVALID_JSON" } });
  });

  it("B-3: body is valid JSON but not an array (object) → 400 SCHEMA_VALIDATION_FAILED", async () => {
    const req = makeRawPost(JSON.stringify({ schemaVersion: 1, kind: "scene-enter" }));
    const res = await handler(req);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "SCHEMA_VALIDATION_FAILED" } });
  });

  it("B-4: wrong schemaVersion (schemaVersion: 2) → 400 SCHEMA_VALIDATION_FAILED", async () => {
    const event = { ...VALID_SCENE_ENTER, schemaVersion: 2 };
    const req = makePost([event]);
    const res = await handler(req);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "SCHEMA_VALIDATION_FAILED" } });
  });

  it("B-5: missing schemaVersion field entirely → 400 SCHEMA_VALIDATION_FAILED", async () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { schemaVersion: _sv, ...noVersion } = VALID_SCENE_ENTER;
    const req = makePost([noVersion]);
    const res = await handler(req);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "SCHEMA_VALIDATION_FAILED" } });
  });

  it("B-6: negative dwellMs on scene-exit → 400 SCHEMA_VALIDATION_FAILED", async () => {
    const event = { ...VALID_SCENE_EXIT, dwellMs: -1 };
    const req = makePost([event]);
    const res = await handler(req);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "SCHEMA_VALIDATION_FAILED" } });
  });

  it("B-7: oversized payload (> 64 KiB) → 413 PAYLOAD_TOO_LARGE", async () => {
    // Build a body that exceeds MAX_BODY_BYTES (65536 bytes).
    const oversized = "x".repeat(65_537);
    const req = makeRawPost(oversized);
    const res = await handler(req);
    expect(res.status).toBe(413);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
  });

  it("B-7b: Content-Length header > MAX_BODY_BYTES → 413 PAYLOAD_TOO_LARGE without reading body (early reject)", async () => {
    // Build a request whose Content-Length header declares a size above the
    // cap. The body itself is minimal so arrayBuffer() would not trigger the
    // post-read cap — only the header-based early-reject path is exercised.
    // We also verify arrayBuffer() is never called by replacing it with a spy
    // that throws: if the handler reaches it the test will fail (5xx / throw).
    const req = new Request("https://demo.sponge.app/api/telemetry", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(65_536 + 1),
      },
      body: JSON.stringify([]),
    });
    // Replace arrayBuffer with a sentinel that throws — early reject must
    // return 413 before this is ever awaited.
    let arrayBufferCalled = false;
    Object.defineProperty(req, "arrayBuffer", {
      value: async () => {
        arrayBufferCalled = true;
        throw new Error("arrayBuffer() must not be called on early Content-Length reject");
      },
    });
    const res = await handler(req);
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
    // Confirm body was never read.
    expect(arrayBufferCalled).toBe(false);
  });

  it("B-8: over-count array (> 100 events) → 413 PAYLOAD_TOO_LARGE", async () => {
    const events = Array.from({ length: 101 }, (_, i) => ({
      ...VALID_SCENE_ENTER,
      sceneId: `scene-${i}`,
    }));
    const req = makePost(events);
    const res = await handler(req);
    expect(res.status).toBe(413);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
  });

  it("B-9: GET request → 405 METHOD_NOT_ALLOWED (AC-6.6-6 fence)", async () => {
    const req = makeMethod("GET");
    const res = await handler(req);
    expect(res.status).toBe(405);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "METHOD_NOT_ALLOWED" } });
  });

  it("B-10: DELETE request → 405 METHOD_NOT_ALLOWED", async () => {
    const req = makeMethod("DELETE");
    const res = await handler(req);
    expect(res.status).toBe(405);
  });

  it("B-11: body read failure (arrayBuffer() throws) → 400 BODY_READ_ERROR, no throw", async () => {
    // Simulate a Request whose arrayBuffer() rejects.
    const brokenReq = new Request("https://demo.sponge.app/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "[]",
    });
    Object.defineProperty(brokenReq, "arrayBuffer", {
      value: async () => {
        throw new Error("stream read error");
      },
    });
    const res = await handler(brokenReq);
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body).toMatchObject({ error: { code: "BODY_READ_ERROR" } });
  });
});

// ---------------------------------------------------------------------------
// INV: Invariant — handler never throws, never returns 5xx (AC-6.6-4 HARD)
// ---------------------------------------------------------------------------

describe("Invariant — handler never throws, never returns 5xx (AC-6.6-4)", () => {
  const adversarialCases: Array<[string, () => Request]> = [
    ["non-JSON body", () => makeRawPost("!!!!")],
    ["empty body", () => makeRawPost("")],
    ["valid event array", () => makePost([VALID_SCENE_ENTER])],
    ["oversized body", () => makeRawPost("z".repeat(70_000))],
    ["over-count array", () => makePost(Array(110).fill(VALID_SCENE_ENTER))],
    ["wrong schemaVersion", () => makePost([{ ...VALID_SCENE_ENTER, schemaVersion: 99 }])],
    ["negative dwellMs", () => makePost([{ ...VALID_SCENE_EXIT, dwellMs: -500 }])],
    ["GET method", () => makeMethod("GET")],
    ["PUT method", () => makeMethod("PUT")],
    ["null body", () => makeRawPost("null")],
    ["number body", () => makeRawPost("42")],
    ["deeply nested junk", () => makeRawPost(JSON.stringify({ a: { b: { c: "d" } } }))],
  ];

  for (const [label, makeReq] of adversarialCases) {
    it(`INV: handler completes without throwing and status < 500 for: ${label}`, async () => {
      let res: Response | undefined;
      await expect(
        (async () => {
          res = await handler(makeReq());
        })(),
      ).resolves.not.toThrow();
      expect(res).toBeDefined();
      expect((res as Response).status).toBeLessThan(500);
    });
  }
});

// ---------------------------------------------------------------------------
// N: M7 negational fence (AC-6.6-6 — no GET/query/read/aggregation surface)
// ---------------------------------------------------------------------------

describe("M7 negational fence — AC-6.6-6", () => {
  it("N-1: GET → 405 (no read/query/dashboard surface exposed)", async () => {
    const req = makeMethod("GET");
    const res = await handler(req);
    expect(res.status).toBe(405);
  });
});

// ---------------------------------------------------------------------------
// T: DEV-W15-2 / AC-6.3-4 — raw-token-not-logged assertion (T-8 seed)
// ---------------------------------------------------------------------------

describe("DEV-W15-2 / AC-6.3-4 — raw token never logged (T-8 seed)", () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleSpy = vi.spyOn(console, "log");
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  it(
    "T-1: POST with ?token= in URL and Authorization header — logged output contains NO raw token, " +
      "no Authorization value, no DEMO_TOKEN_SECRET (DEV-W15-2 / AC-6.3-4)",
    async () => {
      const RAW_TOKEN =
        "YWNtZQ.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
      const AUTH_HEADER_VALUE = "Bearer some-bearer-credential-xyz-987";
      const SECRET_LITERAL = "DEMO_TOKEN_SECRET";

      const urlWithToken = `https://demo.sponge.app/api/telemetry?token=${RAW_TOKEN}`;
      const req = new Request(urlWithToken, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: AUTH_HEADER_VALUE,
        },
        body: JSON.stringify([VALID_SCENE_ENTER]),
      });

      const res = await handler(req);

      // Handler must still return 202 (valid body).
      expect(res.status).toBe(202);

      // Inspect every console.log call made during this handler invocation.
      const allLogArgs = consoleSpy.mock.calls
        .map((callArgs: unknown[]) => callArgs.map(String).join(" "))
        .join("\n");

      // HARD assertion: the raw token string must not appear in any log output.
      expect(allLogArgs).not.toContain(RAW_TOKEN);

      // HARD assertion: the Authorization header value must not appear.
      expect(allLogArgs).not.toContain(AUTH_HEADER_VALUE);

      // HARD assertion: the literal env var name must not appear.
      expect(allLogArgs).not.toContain(SECRET_LITERAL);

      // Positive assertion: the validated event fields ARE present.
      expect(allLogArgs).toContain("telemetry-ingest");
      expect(allLogArgs).toContain("scene-enter");
      expect(allLogArgs).toContain("scene-1");

      // Residual (explicitly flagged per spec):
      // In the real Vercel Edge sandbox the vi.spyOn is not injectable from
      // outside the isolate. This surface is UNEXERCISED-B3 (live network hop,
      // no deploy creds in-sandbox). The in-process spy gives the strongest
      // feasible assertion for the boundary test harness.
    },
  );
});
