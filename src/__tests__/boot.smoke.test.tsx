/**
 * Boot-page smoke test (AC4 + AC8 — RTL layer)
 *
 * Renders <App/> in jsdom and asserts:
 *   - "Hello Sponge" marker text is present in the document
 *   - A shadcn Button element (role="button") is rendered
 *
 * Kept intentionally minimal: structural presence only.
 * Visual/style correctness is the responsibility of e2e/boot.spec.ts.
 */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../App";

describe("Boot page smoke", () => {
  it('renders the "Hello Sponge" marker', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText("Hello Sponge")).toBeInTheDocument();
  });

  it("renders at least one shadcn Button (role=button)", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
  });
});
