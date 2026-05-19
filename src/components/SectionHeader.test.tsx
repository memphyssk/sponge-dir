/**
 * SectionHeader — co-located RTL tests (AC-G5, B-3 re-entry wave-2)
 *
 * SectionHeader accepts ReactNode children — no domain schema fields.
 * AC-G5(a) provenance is not applicable (no z.infer domain types in prop surface).
 *
 * Covers §8.8:
 *   - Renders without error, displays children text
 *   - Emits a semantic <h3> element (appropriate beneath <h1>)
 *   - Carries the small-caps / uppercase styling class
 *   - A11y: heading role is present (via <h3> tag)
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SectionHeader } from "./SectionHeader";

describe("SectionHeader", () => {
  it("renders without error and displays children", () => {
    render(<SectionHeader>Activity</SectionHeader>);
    expect(screen.getByText("Activity")).toBeInTheDocument();
  });

  it("renders as a semantic <h3> element", () => {
    render(<SectionHeader>Risks</SectionHeader>);
    const heading = screen.getByRole("heading", { level: 3 });
    expect(heading).toBeInTheDocument();
    expect(heading.tagName.toLowerCase()).toBe("h3");
  });

  it("carries uppercase tracking class (distinguishing class per §8.8)", () => {
    render(<SectionHeader>Owners</SectionHeader>);
    const heading = screen.getByRole("heading", { level: 3 });
    expect(heading.className).toContain("uppercase");
    expect(heading.className).toContain("tracking-wider");
  });

  it("renders arbitrary ReactNode children", () => {
    render(
      <SectionHeader>
        <span>Nested span</span>
      </SectionHeader>,
    );
    expect(screen.getByText("Nested span")).toBeInTheDocument();
  });
});
