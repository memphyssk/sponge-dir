/**
 * TrajectoryBadge — co-located RTL tests (AC-G5, AC-G5(a), B-3 re-entry wave-2)
 *
 * Covers:
 *   AC-G5(a) provenance: fixture-driven render typed off z.infer<EntitiesSchema>
 *     — only compiles if TrajectoryValue === Entities["trajectory"].
 *   All 3 trajectory schema values: accelerating / stable / slipping
 *     (stable=zinc-400 — NOT a semantic status colour, per §8.3).
 *   Each variant displays its distinguishing word text.
 *   Each variant carries the distinguishing colour class (per §8.3).
 *   A11y: decorative SVG icon is aria-hidden (word is the a11y source of truth).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Entities } from "@/modules/data-schema";
import type { TrajectoryValue } from "./TrajectoryBadge";
import { TrajectoryBadge } from "./TrajectoryBadge";

// ── AC-G5(a) provenance fixture ───────────────────────────────────────────────
// Typed as Entities["trajectory"] — only compiles if TrajectoryValue === Entities["trajectory"].
const schemaTrajectory: Entities["trajectory"] = "stable";

// ── All 3 trajectory cases (schema-exhaustive) ────────────────────────────────

interface TrajectoryCase {
  trajectory: TrajectoryValue;
  /** Distinguishing colour class substring per §8.3 */
  classFragment: string;
}

const TRAJECTORY_CASES: TrajectoryCase[] = [
  { trajectory: "accelerating", classFragment: "emerald" },
  // stable = zinc-400 (receded, NOT a semantic status colour per §8.3 spec)
  { trajectory: "stable", classFragment: "zinc-400" },
  { trajectory: "slipping", classFragment: "red" },
];

describe("TrajectoryBadge", () => {
  describe("AC-G5(a) provenance — schema-typed fixture render", () => {
    it("renders with a trajectory value typed as Entities['trajectory'] (schema provenance)", () => {
      // Only compiles because TrajectoryValue === Entities["trajectory"].
      render(<TrajectoryBadge trajectory={schemaTrajectory} />);
      expect(screen.getByText("stable")).toBeInTheDocument();
    });
  });

  describe("all 3 schema trajectory values", () => {
    for (const { trajectory, classFragment } of TRAJECTORY_CASES) {
      describe(`trajectory="${trajectory}"`, () => {
        it("renders without error", () => {
          render(<TrajectoryBadge trajectory={trajectory} />);
          expect(screen.getByText(trajectory)).toBeInTheDocument();
        });

        it(`displays the word "${trajectory}"`, () => {
          render(<TrajectoryBadge trajectory={trajectory} />);
          expect(screen.getByText(trajectory)).toBeInTheDocument();
        });

        it(`wrapper carries the distinguishing class fragment "${classFragment}"`, () => {
          const { container } = render(<TrajectoryBadge trajectory={trajectory} />);
          // The outermost div carries the colour class
          const wrapper = container.firstChild as HTMLElement;
          expect(wrapper.className).toContain(classFragment);
        });
      });
    }
  });

  describe("stable=zinc-400 (non-semantic token per §8.3)", () => {
    it("stable wrapper carries zinc-400 (not emerald or red — receded per spec)", () => {
      const { container } = render(<TrajectoryBadge trajectory="stable" />);
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper.className).toContain("zinc-400");
      expect(wrapper.className).not.toContain("emerald");
      expect(wrapper.className).not.toContain("red");
    });
  });

  describe("a11y", () => {
    it("decorative SVG icons are aria-hidden (word is a11y source of truth)", () => {
      const { container } = render(<TrajectoryBadge trajectory="accelerating" />);
      const svgs = container.querySelectorAll("svg");
      expect(svgs.length).toBeGreaterThan(0);
      for (const svg of svgs) {
        expect(svg.getAttribute("aria-hidden")).toBe("true");
      }
    });
  });
});
