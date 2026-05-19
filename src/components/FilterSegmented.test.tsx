/**
 * FilterSegmented — co-located RTL tests (AC-G5, B-3 re-entry wave-2)
 *
 * FilterSegmented props (options/value) are presentational strings —
 * no domain schema fields. AC-G5(a) provenance is not applicable to this
 * component (no z.infer domain types in its prop surface).
 *
 * Covers §8.6 states:
 *   - selected: active tab carries aria-selected="true"
 *   - unselected: inactive tabs carry aria-selected="false"
 *   - A11y: role="tablist" on container; role="tab" + aria-selected on each item
 *           (provided by Radix/shadcn primitives per AC-G8)
 *
 * CARVE-OUT: disabled state NOT tested (deferred per v1 spec, §8.6 carve-out).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FilterSegmentedOption } from "./FilterSegmented";
import { FilterSegmented } from "./FilterSegmented";

const OPTIONS: FilterSegmentedOption[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "stalled", label: "Stalled" },
];

describe("FilterSegmented", () => {
  it("renders without error and shows all option labels", () => {
    render(<FilterSegmented options={OPTIONS} value="all" onValueChange={vi.fn()} />);
    expect(screen.getByText("All")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Stalled")).toBeInTheDocument();
  });

  it("selected state: active tab has aria-selected='true'", () => {
    render(<FilterSegmented options={OPTIONS} value="active" onValueChange={vi.fn()} />);
    const activeTab = screen.getByRole("tab", { name: "Active" });
    expect(activeTab.getAttribute("aria-selected")).toBe("true");
  });

  it("unselected state: inactive tabs have aria-selected='false'", () => {
    render(<FilterSegmented options={OPTIONS} value="active" onValueChange={vi.fn()} />);
    const allTab = screen.getByRole("tab", { name: "All" });
    const stalledTab = screen.getByRole("tab", { name: "Stalled" });
    expect(allTab.getAttribute("aria-selected")).toBe("false");
    expect(stalledTab.getAttribute("aria-selected")).toBe("false");
  });

  it("a11y: renders role='tablist' container (provided by Radix Tabs)", () => {
    render(<FilterSegmented options={OPTIONS} value="all" onValueChange={vi.fn()} />);
    expect(screen.getByRole("tablist")).toBeInTheDocument();
  });

  it("a11y: each option renders as role='tab'", () => {
    render(<FilterSegmented options={OPTIONS} value="all" onValueChange={vi.fn()} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.length).toBe(OPTIONS.length);
  });
});
