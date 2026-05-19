/**
 * demo.test.ts — task 3.5 CLI flag parsing
 *
 * Covers parseCustomerSlug() — pure argument parser, no Vite server started.
 * All cases are deterministic; no network, no timers.
 */

import { describe, expect, it } from "vitest";
import { parseCustomerSlug } from "./demo.js";

describe("parseCustomerSlug()", () => {
  it('["--customer=acme"] → "acme"', () => {
    expect(parseCustomerSlug(["--customer=acme"])).toBe("acme");
  });

  it('["--customer", "acme"] → "acme" (space-separated form)', () => {
    expect(parseCustomerSlug(["--customer", "acme"])).toBe("acme");
  });

  it("[] → _default (no flag given)", () => {
    expect(parseCustomerSlug([])).toBe("_default");
  });

  it('["--customer=_default"] → "_default" (explicit default slug)', () => {
    expect(parseCustomerSlug(["--customer=_default"])).toBe("_default");
  });

  it("ignores unrelated args before --customer=", () => {
    expect(parseCustomerSlug(["--port=5173", "--customer=acme"])).toBe("acme");
  });

  it("ignores unrelated args after --customer <slug>", () => {
    expect(parseCustomerSlug(["--customer", "bigco", "--open"])).toBe("bigco");
  });

  it("does not treat a flag-looking next arg as the slug (space form)", () => {
    // --customer --open → no slug found → _default
    expect(parseCustomerSlug(["--customer", "--open"])).toBe("_default");
  });

  it("returns the slug verbatim including hyphens", () => {
    expect(parseCustomerSlug(["--customer=go-autonomous-inc"])).toBe("go-autonomous-inc");
  });
});
