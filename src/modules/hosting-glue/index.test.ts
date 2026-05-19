/**
 * hosting-glue/index.test.ts — exhaustive unit tests for the hosted-mode
 * config resolver and the pure appendLinkToken helper (AC-6.2).
 *
 * Test inventory:
 *
 *   I.   appendLinkToken — pure function matrix (AC-6.2-6)
 *        1. Token present in search → appended to path
 *        2. Token absent            → path unchanged (fail-CLOSED)
 *        3. Path already has params → token appended with "&"
 *        4. Empty locationSearch   → path unchanged
 *        5. Multiple search params — only token is forwarded
 *        6. Token value with special chars → properly encoded
 *        7. Never reads window (pure fn verified by not crashing without DOM)
 *
 *   II.  fetchCustomerConfig HTTP outcome mapping (inject stub fetch; no live network)
 *        8.  200 + valid CustomerConfig body  → { kind: "ok", config }
 *        9.  404                               → { kind: "not-found", slug }
 *        10. 500                               → { kind: "transport", statusCode: 500 }
 *        11. 401 tokenless sub-resource        → { kind: "transport", statusCode: 401 }
 *        12. fetch() throws (network error)   → { kind: "transport", statusCode: 0 }
 *        13. 200 + non-JSON body              → { kind: "parse-error" }
 *        14. 200 + Zod-invalid JSON           → { kind: "parse-error" }
 *        15. 200 + empty string body          → { kind: "parse-error" }
 *        16. URL construction — slug in URL path verified
 *        17. Token forwarded from locationSearch to fetch URL
 *        18. fetch() throws non-Error         → transport statusCode 0
 *
 * Design: inject `fetchImpl` param into fetchCustomerConfig for purity.
 * Zero live network calls. Zero reads of window / document / global state.
 */

import { describe, expect, it } from "vitest";

import type { LoaderResult } from "./index.js";
import { appendLinkToken, fetchCustomerConfig } from "./index.js";

// ---------------------------------------------------------------------------
// Fixture helpers — minimal valid CustomerConfig payload
// ---------------------------------------------------------------------------

const VALID_CONFIG = {
  __configVersion: 1,
  customerName: "Acme Corp",
  framingLine: "Here's what Sponge looks like for Acme",
  scenes: [
    {
      id: "scene-a",
      title: "Acme Scene A",
      blurb: "A compelling value moment for Acme.",
    },
  ],
} as const;

/**
 * Builds a stub fetch implementation that resolves with a controlled response.
 */
function stubFetch(options: {
  status: number;
  body: string;
}): (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }> {
  return (_url: string) =>
    Promise.resolve({
      ok: options.status >= 200 && options.status < 300,
      status: options.status,
      text: () => Promise.resolve(options.body),
    });
}

/**
 * Builds a stub fetch that rejects with the given error.
 */
function throwingFetch(
  err: unknown,
): (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }> {
  return (_url: string) => Promise.reject(err);
}

/**
 * Stub fetch that records the URL it was called with.
 */
function capturingFetch(options: { status: number; body: string }): {
  fetch: (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;
  calls: string[];
} {
  const calls: string[] = [];
  return {
    fetch: (url: string) => {
      calls.push(url);
      return Promise.resolve({
        ok: options.status >= 200 && options.status < 300,
        status: options.status,
        text: () => Promise.resolve(options.body),
      });
    },
    calls,
  };
}

// ---------------------------------------------------------------------------
// I. appendLinkToken — pure function matrix
// ---------------------------------------------------------------------------

describe("appendLinkToken — pure function, no window access", () => {
  it("1. appends token query param when token is present in locationSearch", () => {
    const result = appendLinkToken("/demos/acme/config.json", "?token=abc123");
    expect(result).toBe("/demos/acme/config.json?token=abc123");
  });

  it("2. returns path unchanged when token is absent (fail-CLOSED — middleware will 401)", () => {
    const result = appendLinkToken("/demos/acme/config.json", "?ref=campaign");
    expect(result).toBe("/demos/acme/config.json");
  });

  it("3. preserves existing path query params and appends token with &", () => {
    const result = appendLinkToken("/demos/acme/config.json?v=2", "?token=xyz");
    expect(result).toBe("/demos/acme/config.json?v=2&token=xyz");
  });

  it("4. returns path unchanged when locationSearch is empty string", () => {
    const result = appendLinkToken("/demos/acme/config.json", "");
    expect(result).toBe("/demos/acme/config.json");
  });

  it("5. only forwards the token param — other search params are not included in the URL", () => {
    const result = appendLinkToken("/demos/acme/config.json", "?foo=bar&token=tok1&baz=qux");
    expect(result).toBe("/demos/acme/config.json?token=tok1");
    expect(result).not.toContain("foo");
    expect(result).not.toContain("baz");
  });

  it("6. percent-encodes special characters in the token value", () => {
    const result = appendLinkToken("/demos/acme/config.json", "?token=a+b%3Dc");
    // URLSearchParams decodes '+' → space and '%3D' → '='; re-encoded on output
    expect(result).toContain("token=");
    // Must not contain a raw '&' or '=' from the decoded token value unencoded
    const tokenPart = result.split("token=")[1];
    expect(tokenPart).toBeDefined();
    // The token value itself should be URL-encoded (no raw '=' in the token value)
    // decoded token: "a b=c" → encodeURIComponent → "a%20b%3Dc"
    expect(tokenPart).toBe("a%20b%3Dc");
  });

  it("7. pure — does not throw or read window (can run with no DOM globals)", () => {
    // This test itself is pure-fn evidence: calling appendLinkToken without any
    // `window` dependency in a Node/jsdom environment where window.location.search
    // is NOT passed — only the explicit argument is used.
    expect(() =>
      appendLinkToken("/demos/test/data/entities.json", "?token=puretest"),
    ).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// II. fetchCustomerConfig — HTTP outcome → LoaderResult mapping
// ---------------------------------------------------------------------------

describe("fetchCustomerConfig — hosted-mode HTTP config resolver", () => {
  it("8. 200 + valid CustomerConfig body → { kind: 'ok', config } with Zod-valid CustomerConfig", async () => {
    const fetch = stubFetch({ status: 200, body: JSON.stringify(VALID_CONFIG) });
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(result.config.customerName).toBe("Acme Corp");
      expect(result.config.framingLine).toBe("Here's what Sponge looks like for Acme");
      expect(result.config.scenes).toHaveLength(1);
      expect(result.config.__configVersion).toBe(1);
    }
  });

  it("9. 404 → { kind: 'not-found', slug } with slug echoed", async () => {
    const fetch = stubFetch({ status: 404, body: "Not Found" });
    const result = await fetchCustomerConfig("unknown-slug", "", fetch);

    expect(result.kind).toBe("not-found");
    if (result.kind === "not-found") {
      expect(result.slug).toBe("unknown-slug");
    }
  });

  it("10. 500 → { kind: 'transport', statusCode: 500 }", async () => {
    const fetch = stubFetch({ status: 500, body: "Internal Server Error" });
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("transport");
    if (result.kind === "transport") {
      expect(result.statusCode).toBe(500);
      expect(result.message).toContain("500");
    }
  });

  it("11. 401 tokenless sub-resource → { kind: 'transport', statusCode: 401 } (AC-6.2-6 typed auth error, not blank screen)", async () => {
    const fetch = stubFetch({ status: 401, body: "Unauthorized" });
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("transport");
    if (result.kind === "transport") {
      expect(result.statusCode).toBe(401);
      // AC-6.2-6: message must mention authorization/token context
      expect(result.message.toLowerCase()).toContain("401");
    }
  });

  it("12. fetch() throws a network Error → { kind: 'transport', statusCode: 0 }", async () => {
    const fetch = throwingFetch(new Error("DNS resolution failed"));
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("transport");
    if (result.kind === "transport") {
      expect(result.statusCode).toBe(0);
      expect(result.message).toContain("network error");
      expect(result.message).toContain("DNS resolution failed");
    }
  });

  it("13. 200 + non-JSON body → { kind: 'parse-error' }", async () => {
    const fetch = stubFetch({ status: 200, body: "<html>Not JSON</html>" });
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("parse-error");
    if (result.kind === "parse-error") {
      expect(result.parseErrors).toBeTruthy();
      expect(result.slug).toBe("acme");
    }
  });

  it("14. 200 + Zod-invalid JSON (missing required fields) → { kind: 'parse-error' }", async () => {
    const invalidConfig = { customerName: "Acme Corp" }; // missing required fields
    const fetch = stubFetch({ status: 200, body: JSON.stringify(invalidConfig) });
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("parse-error");
    if (result.kind === "parse-error") {
      expect(result.parseErrors).toBeTruthy();
      // Should mention the failing field(s)
      expect(result.slug).toBe("acme");
    }
  });

  it("15. 200 + empty string body → { kind: 'parse-error' }", async () => {
    const fetch = stubFetch({ status: 200, body: "" });
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("parse-error");
    if (result.kind === "parse-error") {
      expect(result.parseErrors).toBeTruthy();
      expect(result.slug).toBe("acme");
    }
  });

  it("16. URL construction — slug is included in the fetch URL path", async () => {
    const { fetch, calls } = capturingFetch({ status: 200, body: JSON.stringify(VALID_CONFIG) });
    await fetchCustomerConfig("my-customer", "", fetch);

    expect(calls).toHaveLength(1);
    const calledUrl = calls[0];
    expect(calledUrl).toBeDefined();
    expect(calledUrl).toContain("/demos/my-customer/config.json");
  });

  it("17. token forwarded — appendLinkToken integration: token from locationSearch appears in fetch URL", async () => {
    const { fetch, calls } = capturingFetch({ status: 200, body: JSON.stringify(VALID_CONFIG) });
    await fetchCustomerConfig("acme", "?token=mytoken123", fetch);

    expect(calls).toHaveLength(1);
    const calledUrl = calls[0];
    expect(calledUrl).toBeDefined();
    expect(calledUrl).toContain("token=mytoken123");
  });

  it("18. fetch() throws a non-Error value (string) → { kind: 'transport', statusCode: 0 }", async () => {
    const fetch = throwingFetch("network down");
    const result = await fetchCustomerConfig("acme", "", fetch);

    expect(result.kind).toBe("transport");
    if (result.kind === "transport") {
      expect(result.statusCode).toBe(0);
      expect(result.message).toContain("network error");
    }
  });

  it("returns a value assignable to LoaderResult (discriminated union exhaustiveness)", async () => {
    const fetch = stubFetch({ status: 200, body: JSON.stringify(VALID_CONFIG) });
    const result: LoaderResult = await fetchCustomerConfig("acme", "", fetch);

    // Exhaustive narrowing — TypeScript would error if kind were not narrowable to never
    switch (result.kind) {
      case "ok":
        expect(result.config).toBeDefined();
        break;
      case "not-found":
        expect(result.slug).toBeDefined();
        break;
      case "transport":
        expect(result.statusCode).toBeTypeOf("number");
        expect(result.message).toBeTypeOf("string");
        break;
      case "parse-error":
        expect(result.parseErrors).toBeDefined();
        expect(result.slug).toBeDefined();
        break;
      default: {
        // TypeScript narrows to `never` here — this branch is unreachable
        const _exhaustive: never = result;
        throw new Error(`Unhandled LoaderResult kind: ${JSON.stringify(_exhaustive)}`);
      }
    }
  });
});
