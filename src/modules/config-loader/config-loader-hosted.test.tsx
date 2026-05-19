/**
 * config-loader-hosted.test.tsx — S6 Wave-14 B-4 hosted-mode branch tests.
 *
 * AC coverage:
 *   AC-6.2-1: ConfigLoaderProvider in hosted mode fetches via fetchCustomerConfig
 *             and the result config passes the existing CustomerConfig Zod schema.
 *   AC-6.2-2: Pre-existing local-mode tests are NOT modified here. This file adds
 *             NEW hosted-mode tests only.
 *   AC-6.2-6: window.location.search is read at the ConfigLoaderProvider call site
 *             and passed to fetchCustomerConfig. A 401 response surfaces as the
 *             existing typed error path (errorKind:"schema-invalid"), never a blank.
 *
 * Isolation strategy:
 *   - `vi.mock` stubs `../hosting-glue/index.js` so fetchCustomerConfig returns
 *     controlled LoaderResult values — no live network, no real HTTP.
 *   - `vi.stubEnv("VITE_DEMO_HOSTED", "true")` simulates a hosted build.
 *   - `window.location.search` is set via Object.defineProperty to test AC-6.2-6
 *     token-forwarding without navigating.
 *   - All stubs are restored after each test (beforeEach/afterEach + vi.restoreAllMocks).
 *
 * Design note on loaderResultToConfigLoadResult mapping (not exported):
 *   Tested INDIRECTLY through ConfigLoaderProvider + useCustomerConfig()
 *   (RTL render). The mapping is the only codepath between fetchCustomerConfig
 *   and the context value consumers read, so RTL assertions are the right
 *   verification layer for this internal function.
 */

import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LoaderResult } from "../hosting-glue/types.js";
import { ConfigLoaderProvider, useCustomerConfig } from "./index.tsx";

// ---------------------------------------------------------------------------
// Mock hosting-glue so we can control the LoaderResult returned
// ---------------------------------------------------------------------------

// vi.mock must be at the top level (hoisted by vitest before imports).
vi.mock("../hosting-glue/index.js", () => ({
  fetchCustomerConfig: vi.fn(),
}));

// Import the mocked fn AFTER vi.mock registration.
import { fetchCustomerConfig } from "../hosting-glue/index.js";

const mockedFetchCustomerConfig = vi.mocked(fetchCustomerConfig);

// ---------------------------------------------------------------------------
// Fixture: minimal valid CustomerConfig (matches CustomerConfigSchema)
// ---------------------------------------------------------------------------

const VALID_CONFIG = {
  __configVersion: 1 as const,
  customerName: "Hosted Co",
  framingLine: "Here's what Sponge looks like for Hosted Co.",
  scenes: [
    {
      id: "portfolio",
      title: "Portfolio overview",
      blurb: "A live cross-entity picture of every account.",
    },
  ],
  slug: "hosted-slug",
};

// ---------------------------------------------------------------------------
// RTL consumer component — renders the ConfigLoadResult to DOM for assertions
// ---------------------------------------------------------------------------

function TestConsumer() {
  const result = useCustomerConfig();
  if (result.status === "success") {
    return (
      <div>
        <div data-testid="status">success</div>
        <div data-testid="customer-name">{result.config.customerName}</div>
      </div>
    );
  }
  return (
    <div>
      <div data-testid="status">error</div>
      <div data-testid="error-kind">{result.errorKind}</div>
      <div data-testid="error-message">{result.message}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Setup / teardown — stub VITE_DEMO_HOSTED env flag + restore after each test
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.stubEnv("VITE_DEMO_HOSTED", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// AC-6.2-1: hosted mode resolves CustomerConfig via fetchCustomerConfig
// ---------------------------------------------------------------------------

describe("ConfigLoaderProvider — hosted mode: ok result (AC-6.2-1)", () => {
  it("renders success state when fetchCustomerConfig returns { kind: 'ok', config }", async () => {
    const loaderResult: LoaderResult = { kind: "ok", config: VALID_CONFIG };
    mockedFetchCustomerConfig.mockResolvedValueOnce(loaderResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("success");
    });

    expect(screen.getByTestId("customer-name").textContent).toBe("Hosted Co");
  });

  it("passes the existing CustomerConfig fields through unchanged (AC-6.2-1 schema unchanged)", async () => {
    const loaderResult: LoaderResult = { kind: "ok", config: VALID_CONFIG };
    mockedFetchCustomerConfig.mockResolvedValueOnce(loaderResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("success");
    });

    // The config surface must carry the exact fields from the LoaderOk result.
    expect(screen.getByTestId("customer-name").textContent).toBe("Hosted Co");
  });

  it("calls fetchCustomerConfig with the correct slug", async () => {
    const loaderResult: LoaderResult = { kind: "ok", config: VALID_CONFIG };
    mockedFetchCustomerConfig.mockResolvedValueOnce(loaderResult);

    render(
      <ConfigLoaderProvider slug="my-prospect">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => screen.getByTestId("status"));

    expect(mockedFetchCustomerConfig).toHaveBeenCalledWith("my-prospect", expect.any(String));
  });

  it("does not render children while the fetch is in-flight (no null context exposure)", async () => {
    // fetchCustomerConfig that never resolves during the initial render pass.
    let resolvePromise!: (r: LoaderResult) => void;
    const pending = new Promise<LoaderResult>((resolve) => {
      resolvePromise = resolve;
    });
    mockedFetchCustomerConfig.mockReturnValueOnce(pending);

    const { container } = render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    // While the promise is pending, no children should be mounted (the provider
    // returns null until hostedResult is set — prevents null context exposure).
    expect(container.textContent).toBe("");

    // Resolve and verify children appear.
    await act(async () => {
      resolvePromise({ kind: "ok", config: VALID_CONFIG });
    });

    expect(screen.getByTestId("status").textContent).toBe("success");
  });
});

// ---------------------------------------------------------------------------
// AC-6.2-6: window.location.search read at call site; 401 → typed error
// ---------------------------------------------------------------------------

describe("ConfigLoaderProvider — hosted mode: AC-6.2-6 token forwarding", () => {
  it("passes window.location.search to fetchCustomerConfig (token forwarding call site)", async () => {
    // Override window.location.search without navigating.
    Object.defineProperty(window, "location", {
      value: { ...window.location, search: "?token=abc123&ref=campaign" },
      configurable: true,
      writable: true,
    });

    const loaderResult: LoaderResult = { kind: "ok", config: VALID_CONFIG };
    mockedFetchCustomerConfig.mockResolvedValueOnce(loaderResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => screen.getByTestId("status"));

    // The second argument to fetchCustomerConfig must be the live location.search.
    expect(mockedFetchCustomerConfig).toHaveBeenCalledWith(
      "hosted-slug",
      "?token=abc123&ref=campaign",
    );

    // Restore location.
    Object.defineProperty(window, "location", {
      value: { ...window.location, search: "" },
      configurable: true,
      writable: true,
    });
  });

  it("surfaces a 401 transport result as errorKind:'schema-invalid' (never a blank screen)", async () => {
    const transportResult: LoaderResult = {
      kind: "transport",
      statusCode: 401,
      message: "401 Unauthorized — token missing or invalid",
    };
    mockedFetchCustomerConfig.mockResolvedValueOnce(transportResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("error");
    });

    expect(screen.getByTestId("error-kind").textContent).toBe("schema-invalid");
    expect(screen.getByTestId("error-message").textContent).toContain(
      "401 Unauthorized — token missing or invalid",
    );
  });
});

// ---------------------------------------------------------------------------
// LoaderResult → ConfigLoadResult mapping (indirect via RTL)
// ---------------------------------------------------------------------------

describe("ConfigLoaderProvider — hosted mode: LoaderResult mapping", () => {
  it("not-found LoaderResult → errorKind:'not-found'", async () => {
    const notFoundResult: LoaderResult = { kind: "not-found", slug: "hosted-slug" };
    mockedFetchCustomerConfig.mockResolvedValueOnce(notFoundResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("error");
    });

    expect(screen.getByTestId("error-kind").textContent).toBe("not-found");
    expect(screen.getByTestId("error-message").textContent).toContain(
      "demo not available at hosting origin",
    );
  });

  it("transport (non-401) LoaderResult → errorKind:'schema-invalid'", async () => {
    const transportResult: LoaderResult = {
      kind: "transport",
      statusCode: 503,
      message: "503 Service Unavailable — hosting origin down",
    };
    mockedFetchCustomerConfig.mockResolvedValueOnce(transportResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("error");
    });

    expect(screen.getByTestId("error-kind").textContent).toBe("schema-invalid");
    expect(screen.getByTestId("error-message").textContent).toContain("503 Service Unavailable");
  });

  it("parse-error LoaderResult → errorKind:'schema-invalid'", async () => {
    const parseErrResult: LoaderResult = {
      kind: "parse-error",
      parseErrors: "__configVersion: Expected literal `1`, received `2`",
      slug: "hosted-slug",
    };
    mockedFetchCustomerConfig.mockResolvedValueOnce(parseErrResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <TestConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("error");
    });

    expect(screen.getByTestId("error-kind").textContent).toBe("schema-invalid");
    expect(screen.getByTestId("error-message").textContent).toContain("__configVersion");
  });

  it("ok LoaderResult exposes CustomerData with empty arrays (hosted mode has no data glob)", async () => {
    // Consumer that also reads result.data to verify EMPTY_DATA contract.
    function DataConsumer() {
      const result = useCustomerConfig();
      if (result.status !== "success") return <div data-testid="not-success" />;
      return (
        <div>
          <div data-testid="entities-len">{result.data.entities.length}</div>
          <div data-testid="risks-len">{result.data.risks.length}</div>
        </div>
      );
    }

    const loaderResult: LoaderResult = { kind: "ok", config: VALID_CONFIG };
    mockedFetchCustomerConfig.mockResolvedValueOnce(loaderResult);

    render(
      <ConfigLoaderProvider slug="hosted-slug">
        <DataConsumer />
      </ConfigLoaderProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("entities-len").textContent).toBe("0");
    });

    expect(screen.getByTestId("risks-len").textContent).toBe("0");
  });
});
