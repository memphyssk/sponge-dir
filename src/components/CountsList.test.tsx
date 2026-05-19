/**
 * CountsList — co-located RTL tests (AC-G5, B-3 re-entry wave-2)
 *
 * CountsList accepts { label: string; value: number | string }[] items —
 * no domain schema fields. AC-G5(a) provenance is not applicable
 * (no z.infer domain types in prop surface).
 *
 * Covers §8.9:
 *   - Renders without error with valid items
 *   - Renders a <ul> / <li> semantic list
 *   - Each item shows label and value
 *   - Last item does NOT carry border-b (border separator dropped)
 *   - A11y: list role present via <ul>/<li>
 *
 * CARVE-OUT: clickable variant is NOT tested (deferred per spec; does not exist).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CountsListItem } from "./CountsList";
import { CountsList } from "./CountsList";

const SAMPLE_ITEMS: CountsListItem[] = [
  { label: "Open tasks", value: 12 },
  { label: "Risks", value: 3 },
  { label: "Decisions", value: 7 },
];

describe("CountsList", () => {
  it("renders without error", () => {
    render(<CountsList items={SAMPLE_ITEMS} />);
    expect(screen.getByText("Open tasks")).toBeInTheDocument();
  });

  it("renders all item labels", () => {
    render(<CountsList items={SAMPLE_ITEMS} />);
    for (const item of SAMPLE_ITEMS) {
      expect(screen.getByText(item.label)).toBeInTheDocument();
    }
  });

  it("renders all item values", () => {
    render(<CountsList items={SAMPLE_ITEMS} />);
    for (const item of SAMPLE_ITEMS) {
      expect(screen.getByText(String(item.value))).toBeInTheDocument();
    }
  });

  it("renders a semantic <ul> list", () => {
    const { container } = render(<CountsList items={SAMPLE_ITEMS} />);
    const ul = container.querySelector("ul");
    expect(ul).toBeTruthy();
  });

  it("renders one <li> per item", () => {
    const { container } = render(<CountsList items={SAMPLE_ITEMS} />);
    const lis = container.querySelectorAll("li");
    expect(lis.length).toBe(SAMPLE_ITEMS.length);
  });

  it("last <li> does NOT carry border-b (separator dropped on final item)", () => {
    const { container } = render(<CountsList items={SAMPLE_ITEMS} />);
    const lis = container.querySelectorAll("li");
    const lastLi = lis[lis.length - 1] as HTMLElement;
    expect(lastLi.className).not.toContain("border-b");
  });

  it("non-last <li> items DO carry border-b separator", () => {
    const { container } = render(<CountsList items={SAMPLE_ITEMS} />);
    const lis = container.querySelectorAll("li");
    // All except the last should have the border class
    for (let i = 0; i < lis.length - 1; i++) {
      expect((lis[i] as HTMLElement).className).toContain("border-b");
    }
  });

  it("renders a string value correctly", () => {
    render(<CountsList items={[{ label: "Stage", value: "Series B" }]} />);
    expect(screen.getByText("Series B")).toBeInTheDocument();
  });
});
