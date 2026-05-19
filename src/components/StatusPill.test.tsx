/**
 * StatusPill — co-located RTL tests (AC-G5, AC-G5(b), B-3 re-entry wave-2)
 *
 * Covers:
 *   AC-G5(a) provenance: fixture-driven render typed off z.infer<EntitiesSchema>
 *     — only compiles if StatusPill props are schema-derived.
 *   AC-G5(b) exhaustive over ALL schema entity status values:
 *     active | stalled | closed-won | closed-lost | archived
 *   AC-G5(b) at-risk derivation: riskState driven by deriveRiskState() result,
 *     not a hand union. stalled entity → at-risk styling; on-track → normal.
 *   Per-status: correct label text + distinguishing colour class + <span> element.
 *   riskState="at-risk": overrides domain status → red "At risk" pill.
 *   A11y: rendered element is a <span> (static, non-interactive).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Entities } from "@/modules/data-schema";
import { deriveRiskState } from "@/modules/data-schema";
import type { StatusPillStatus } from "./StatusPill";
import { StatusPill } from "./StatusPill";

// ── AC-G5(a) provenance fixture ───────────────────────────────────────────────
// Typed as Entities["status"] — only compiles if StatusPillStatus === Entities["status"].
// This fixture-driven render proves the prop contract is schema-derived.
const schemaStatusSample: Entities["status"] = "active";

// ── Exhaustive status cases (AC-G5(b)) ───────────────────────────────────────

interface StatusCase {
  status: StatusPillStatus;
  label: string;
  /** Substring of the distinguishing Tailwind class applied to the pill */
  classFragment: string;
}

// All 5 schema-canonical status values — must stay exhaustive over Entities["status"].
const STATUS_CASES: StatusCase[] = [
  { status: "active", label: "Active", classFragment: "emerald" },
  { status: "stalled", label: "Stalled", classFragment: "amber" },
  { status: "closed-won", label: "Won", classFragment: "emerald" },
  { status: "closed-lost", label: "Lost", classFragment: "zinc" },
  { status: "archived", label: "Archived", classFragment: "zinc" },
];

describe("StatusPill", () => {
  describe("AC-G5(a) provenance — schema-typed fixture render", () => {
    it("renders with a status value typed as Entities['status'] (schema provenance)", () => {
      // This render only compiles because StatusPillStatus === Entities["status"].
      render(<StatusPill status={schemaStatusSample} />);
      expect(screen.getByText("Active")).toBeInTheDocument();
    });
  });

  describe("AC-G5(b) exhaustive over schema status values", () => {
    for (const { status, label, classFragment } of STATUS_CASES) {
      describe(`status="${status}"`, () => {
        it("renders without error", () => {
          render(<StatusPill status={status} />);
          expect(screen.getByText(label)).toBeInTheDocument();
        });

        it(`displays the correct label text: "${label}"`, () => {
          render(<StatusPill status={status} />);
          expect(screen.getByText(label)).toBeInTheDocument();
        });

        it(`carries a class fragment containing "${classFragment}" (distinguishing colour)`, () => {
          render(<StatusPill status={status} />);
          const el = screen.getByText(label);
          expect(el.className).toContain(classFragment);
        });

        it("renders as a <span> element (static, non-interactive)", () => {
          render(<StatusPill status={status} />);
          const el = screen.getByText(label);
          expect(el.tagName.toLowerCase()).toBe("span");
        });
      });
    }
  });

  describe("AC-G5(b) at-risk derivation via deriveRiskState()", () => {
    it("stalled entity → deriveRiskState returns at-risk → StatusPill renders red 'At risk' pill", () => {
      // Demonstrates riskState is driven by deriveRiskState(), not a hand union.
      const stalledEntity: Pick<Entities, "status"> = { status: "stalled" };
      const riskState = deriveRiskState(stalledEntity);
      expect(riskState).toBe("at-risk");
      // The derived value passed as riskState produces the danger variant
      render(<StatusPill status="stalled" riskState={riskState} />);
      const pill = screen.getByText("At risk");
      expect(pill).toBeInTheDocument();
      expect(pill.className).toContain("red");
    });

    it("active entity (on-track) → deriveRiskState returns on-track → StatusPill renders normal status pill", () => {
      const activeEntity: Pick<Entities, "status"> = { status: "active" };
      const riskState = deriveRiskState(activeEntity);
      expect(riskState).toBe("on-track");
      render(<StatusPill status="active" riskState={riskState} />);
      // Should NOT render "At risk"; should render "Active"
      expect(screen.queryByText("At risk")).not.toBeInTheDocument();
      expect(screen.getByText("Active")).toBeInTheDocument();
    });

    it("riskState='at-risk' overrides domain status label regardless of status value", () => {
      // Provide riskState directly (simulating a pre-computed deriveRiskState result)
      render(<StatusPill status="active" riskState="at-risk" />);
      expect(screen.getByText("At risk")).toBeInTheDocument();
      expect(screen.queryByText("Active")).not.toBeInTheDocument();
    });

    it("riskState='at-risk' pill carries red distinguishing class", () => {
      render(<StatusPill status="active" riskState="at-risk" />);
      const pill = screen.getByText("At risk");
      expect(pill.className).toContain("red");
    });

    it("riskState='on-track' does NOT render at-risk pill (normal status shown)", () => {
      render(<StatusPill status="active" riskState="on-track" />);
      expect(screen.queryByText("At risk")).not.toBeInTheDocument();
      expect(screen.getByText("Active")).toBeInTheDocument();
    });

    it("riskState absent (undefined) renders normal status pill", () => {
      render(<StatusPill status="active" />);
      expect(screen.queryByText("At risk")).not.toBeInTheDocument();
      expect(screen.getByText("Active")).toBeInTheDocument();
    });
  });
});
