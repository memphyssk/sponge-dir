/**
 * ActivityFeedItem — co-located RTL tests (AC-G5, AC-G5(a), B-3 re-entry wave-2)
 *
 * Covers §8.10 states:
 *   AC-G5(a) provenance: ActivityTint derives from Entities["riskState"] and
 *     Entities["status"] — render with schema-typed tint values confirms the
 *     type contract (only compiles if ActivityTint matches schema union members).
 *   standard (tint="none"): renders actor + action + timeAgo
 *   with destination: renders arrow glyph + destination text
 *   tint="at-risk": actor span carries red-700 class (from Entities["riskState"])
 *   tint="stalled": actor span carries amber-700 class (from Entities["status"])
 *   tint="on-track": actor span carries normal zinc-900 class
 *   A11y: arrow glyph → span is aria-hidden; <time> element with dateTime attr
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Entities } from "@/modules/data-schema";
import type { ActivityTint } from "./ActivityFeedItem";
import { ActivityFeedItem } from "./ActivityFeedItem";

// ── AC-G5(a) provenance fixtures ──────────────────────────────────────────────
// ActivityTint is derived from Entities["riskState"] (NonNullable) and
// Entities["status"] (Extract<..., "stalled">). These assignments only compile
// if ActivityTint union is aligned with the schema types.
const schemaAtRiskTint: NonNullable<Entities["riskState"]> = "at-risk";
const schemaStalledTint: Extract<Entities["status"], "stalled"> = "stalled";
// Downcast to ActivityTint — confirms union membership
const atRiskActivity: ActivityTint = schemaAtRiskTint;
const stalledActivity: ActivityTint = schemaStalledTint;

describe("ActivityFeedItem", () => {
  describe("AC-G5(a) provenance — schema-typed tint values", () => {
    it("renders with tint='at-risk' typed from NonNullable<Entities['riskState']> (schema provenance)", () => {
      render(
        <ActivityFeedItem
          actor="Schema Entity"
          action="flagged"
          timeAgo="1h ago"
          tint={atRiskActivity}
        />,
      );
      const actorEl = screen.getByText("Schema Entity");
      expect(actorEl.className).toContain("red-700");
    });

    it("renders with tint='stalled' typed from Entities['status'] subset (schema provenance)", () => {
      render(
        <ActivityFeedItem
          actor="Schema Entity"
          action="stalled"
          timeAgo="2h ago"
          tint={stalledActivity}
        />,
      );
      const actorEl = screen.getByText("Schema Entity");
      expect(actorEl.className).toContain("amber-700");
    });
  });

  describe("standard (tint=none)", () => {
    it("renders without error and shows actor + action + timeAgo", () => {
      render(
        <ActivityFeedItem
          actor="Alice Brown"
          action="moved deal to due diligence"
          timeAgo="18m ago"
        />,
      );
      expect(screen.getByText("Alice Brown")).toBeInTheDocument();
      expect(screen.getByText(/moved deal to due diligence/)).toBeInTheDocument();
      expect(screen.getByText("18m ago")).toBeInTheDocument();
    });

    it("renders the timeAgo inside a <time> element", () => {
      render(<ActivityFeedItem actor="Alice" action="did something" timeAgo="5m ago" />);
      const timeEl = screen.getByText("5m ago");
      expect(timeEl.tagName.toLowerCase()).toBe("time");
    });
  });

  describe("with destination", () => {
    it("renders the destination text", () => {
      render(
        <ActivityFeedItem
          actor="Bob"
          action="escalated"
          destination="Legal review"
          timeAgo="1h ago"
        />,
      );
      // Destination is a bare text node inside the <p> — use a partial matcher
      expect(screen.getByText(/Legal review/)).toBeInTheDocument();
    });

    it("a11y: arrow glyph span is aria-hidden", () => {
      const { container } = render(
        <ActivityFeedItem
          actor="Bob"
          action="escalated"
          destination="Legal review"
          timeAgo="1h ago"
        />,
      );
      const arrowSpan = container.querySelector('[aria-hidden="true"]');
      expect(arrowSpan).toBeTruthy();
      expect(arrowSpan?.textContent).toBe("→");
    });
  });

  describe('tint="at-risk"', () => {
    it("actor span carries the red-700 distinguishing class", () => {
      render(
        <ActivityFeedItem actor="Alice" action="flagged entity" timeAgo="2h ago" tint="at-risk" />,
      );
      const actorEl = screen.getByText("Alice");
      expect(actorEl.className).toContain("red-700");
    });
  });

  describe('tint="stalled"', () => {
    it("actor span carries the amber-700 distinguishing class", () => {
      render(<ActivityFeedItem actor="Bob" action="stall noted" timeAgo="3h ago" tint="stalled" />);
      const actorEl = screen.getByText("Bob");
      expect(actorEl.className).toContain("amber-700");
    });
  });

  describe('tint="on-track"', () => {
    it("actor span carries zinc-900 class (normal state, not at-risk or stalled)", () => {
      render(
        <ActivityFeedItem actor="Carol" action="progressed" timeAgo="4h ago" tint="on-track" />,
      );
      const actorEl = screen.getByText("Carol");
      expect(actorEl.className).toContain("zinc-900");
      expect(actorEl.className).not.toContain("red-700");
      expect(actorEl.className).not.toContain("amber-700");
    });
  });

  describe("a11y", () => {
    it("<time> element carries the datetime attribute when provided", () => {
      render(
        <ActivityFeedItem
          actor="Alice"
          action="did thing"
          timeAgo="10m ago"
          datetime="2026-05-15T10:00:00.000Z"
        />,
      );
      const timeEl = screen.getByText("10m ago");
      expect(timeEl.getAttribute("dateTime")).toBe("2026-05-15T10:00:00.000Z");
    });
  });
});
