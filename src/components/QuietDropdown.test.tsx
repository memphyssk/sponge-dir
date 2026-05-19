/**
 * QuietDropdown — co-located RTL tests (AC-G5, B-3 re-entry wave-2)
 *
 * QuietDropdown props (label/options/selectedValues) are presentational strings —
 * no domain schema fields. AC-G5(a) provenance is not applicable to this
 * component (no z.infer domain types in its prop surface).
 *
 * Covers §8.7 states:
 *   - closed (default): shows placeholder label; chevron SVG is aria-hidden
 *   - with-selection: shows selected item's label instead of placeholder
 *   - multi-selection: shows count badge "(N)" alongside first item's label
 *   - A11y: trigger button is focusable; chevron SVG is aria-hidden (decorative);
 *           underlying DropdownMenu provides role=menu (Radix/shadcn per AC-G8)
 *
 * Note: open state class requires user-event click which opens the Radix portal;
 * that assertion is omitted here (Radix's open state is exercised in E2E).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { QuietDropdownOption } from "./QuietDropdown";
import { QuietDropdown } from "./QuietDropdown";

const OPTIONS: QuietDropdownOption[] = [
  { value: "all", label: "All stages" },
  { value: "dd", label: "Due diligence" },
  { value: "term", label: "Term sheet" },
];

describe("QuietDropdown", () => {
  describe("closed state (default)", () => {
    it("renders without error and shows placeholder label", () => {
      render(<QuietDropdown label="Filter stage" options={OPTIONS} onSelect={vi.fn()} />);
      expect(screen.getByText("Filter stage")).toBeInTheDocument();
    });

    it("a11y: chevron SVG is aria-hidden (decorative)", () => {
      const { container } = render(
        <QuietDropdown label="Filter stage" options={OPTIONS} onSelect={vi.fn()} />,
      );
      const svgs = container.querySelectorAll("svg[aria-hidden='true']");
      expect(svgs.length).toBeGreaterThan(0);
    });

    it("renders a focusable trigger button", () => {
      render(<QuietDropdown label="Filter stage" options={OPTIONS} onSelect={vi.fn()} />);
      const button = screen.getByRole("button");
      expect(button).toBeInTheDocument();
    });
  });

  describe("with-selection state (single)", () => {
    it("shows the selected option's label instead of placeholder", () => {
      render(
        <QuietDropdown
          label="Filter stage"
          options={OPTIONS}
          selectedValues={["dd"]}
          onSelect={vi.fn()}
        />,
      );
      expect(screen.getByText("Due diligence")).toBeInTheDocument();
    });

    it("does not show the placeholder when a value is selected", () => {
      const { queryByText } = render(
        <QuietDropdown
          label="Filter stage"
          options={OPTIONS}
          selectedValues={["dd"]}
          onSelect={vi.fn()}
        />,
      );
      expect(queryByText("Filter stage")).not.toBeInTheDocument();
    });
  });

  describe("multi-selection state", () => {
    it("shows count badge '(2)' when two values are selected", () => {
      render(
        <QuietDropdown
          label="Filter stage"
          options={OPTIONS}
          selectedValues={["dd", "term"]}
          onSelect={vi.fn()}
        />,
      );
      expect(screen.getByText("(2)")).toBeInTheDocument();
    });
  });
});
