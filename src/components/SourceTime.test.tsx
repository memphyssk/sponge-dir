/**
 * SourceTime — co-located RTL tests (AC-G5, AC-G5(a), B-3 re-entry wave-2)
 *
 * Covers §8.4 states:
 *   AC-G5(a) provenance: fixture-driven render typed off z.infer<ExhaustSchema>
 *     — only compiles if SourceApp === NonNullable<Exhaust["sourceApp"]>.
 *   All 6 vendor icons: gmail, slack, linear, hubspot, zoom, other.
 *   sourceChannelToApp mapping path: derive sourceApp from source channel, pass to SourceTime.
 *   Unknown/empty fallbacks: no source → time only (no icon); no timeAgo → em-dash only.
 *   A11y: source icons are aria-hidden (decorative); sr-only source label rendered.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Exhaust } from "@/modules/data-schema";
import { sourceChannelToApp } from "@/modules/data-schema";
import type { SourceApp } from "./SourceTime";
import { SourceTime } from "./SourceTime";

// ── AC-G5(a) provenance fixture ───────────────────────────────────────────────
// Typed as NonNullable<Exhaust["sourceApp"]> — only compiles if SourceApp matches.
const schemaSourceApp: NonNullable<Exhaust["sourceApp"]> = "zoom";

// ── All 6 vendor sources (schema-exhaustive) ──────────────────────────────────

const ALL_SOURCE_APPS: SourceApp[] = ["gmail", "slack", "linear", "hubspot", "zoom", "other"];

describe("SourceTime", () => {
  describe("AC-G5(a) provenance — schema-typed fixture render", () => {
    it("renders with sourceApp typed as NonNullable<Exhaust['sourceApp']> (schema provenance)", () => {
      // Only compiles because SourceApp === NonNullable<Exhaust["sourceApp"]>.
      render(<SourceTime source={schemaSourceApp} timeAgo="2h ago" />);
      expect(screen.getByText("2h ago")).toBeInTheDocument();
    });
  });

  describe("all 6 vendor icon states (schema-exhaustive)", () => {
    for (const source of ALL_SOURCE_APPS) {
      it(`renders an SVG icon and time text for source="${source}"`, () => {
        const { container } = render(<SourceTime source={source} timeAgo="3m ago" />);
        expect(screen.getByText("3m ago")).toBeInTheDocument();
        const svgs = container.querySelectorAll("svg");
        expect(svgs.length).toBeGreaterThan(0);
      });

      it(`a11y: SVG icon is aria-hidden for source="${source}"`, () => {
        const { container } = render(<SourceTime source={source} timeAgo="1d ago" />);
        const svgs = container.querySelectorAll("svg");
        expect(svgs.length).toBeGreaterThan(0);
        for (const svg of svgs) {
          expect(svg.getAttribute("aria-hidden")).toBe("true");
        }
      });
    }
  });

  describe("sourceChannelToApp mapping path", () => {
    it("email → gmail (sourceChannelToApp derives correct vendor)", () => {
      const app = sourceChannelToApp.email;
      expect(app).toBe("gmail");
      // Pass derived sourceApp to SourceTime — same render contract
      const { container } = render(<SourceTime source={app} timeAgo="2h ago" />);
      expect(screen.getByText("2h ago")).toBeInTheDocument();
      expect(container.querySelectorAll("svg").length).toBeGreaterThan(0);
    });

    it("chat → slack via sourceChannelToApp", () => {
      const app = sourceChannelToApp.chat;
      expect(app).toBe("slack");
      render(<SourceTime source={app} timeAgo="5m ago" />);
      expect(screen.getByText("5m ago")).toBeInTheDocument();
    });

    it("tracker → linear via sourceChannelToApp", () => {
      const app = sourceChannelToApp.tracker;
      expect(app).toBe("linear");
      render(<SourceTime source={app} timeAgo="1h ago" />);
      expect(screen.getByText("1h ago")).toBeInTheDocument();
    });

    it("crm → hubspot via sourceChannelToApp", () => {
      const app = sourceChannelToApp.crm;
      expect(app).toBe("hubspot");
      render(<SourceTime source={app} timeAgo="30m ago" />);
      expect(screen.getByText("30m ago")).toBeInTheDocument();
    });

    it("call → zoom via sourceChannelToApp", () => {
      const app = sourceChannelToApp.call;
      expect(app).toBe("zoom");
      render(<SourceTime source={app} timeAgo="4h ago" />);
      expect(screen.getByText("4h ago")).toBeInTheDocument();
    });

    it("doc → other via sourceChannelToApp", () => {
      const app = sourceChannelToApp.doc;
      expect(app).toBe("other");
      render(<SourceTime source={app} timeAgo="2d ago" />);
      expect(screen.getByText("2d ago")).toBeInTheDocument();
    });

    it("renders with Exhaust.sourceApp ?? sourceChannelToApp[source] pattern (as documented)", () => {
      // Simulate the canonical usage pattern from the data-schema docs:
      //   const app = exhaust.sourceApp ?? sourceChannelToApp[exhaust.source];
      const exhaustSource: Exhaust["source"] = "call";
      const exhaustSourceApp: Exhaust["sourceApp"] = undefined;
      const app = exhaustSourceApp ?? sourceChannelToApp[exhaustSource];
      expect(app).toBe("zoom");
      render(<SourceTime source={app} timeAgo="2h ago" />);
      expect(screen.getByText("2h ago")).toBeInTheDocument();
    });
  });

  describe("unknown/empty source fallback (§8.4)", () => {
    it("renders time text without SVG icon when source is omitted (fallback per §8.4)", () => {
      const { container } = render(<SourceTime timeAgo="1d ago" />);
      expect(screen.getByText("1d ago")).toBeInTheDocument();
      // No SVG icon rendered when source is undefined
      const svgs = container.querySelectorAll("svg");
      expect(svgs.length).toBe(0);
    });

    it("renders sr-only 'Unknown source' label when source is omitted", () => {
      render(<SourceTime timeAgo="1d ago" />);
      const srOnly = document.querySelector(".sr-only");
      expect(srOnly?.textContent).toContain("Unknown source");
    });
  });

  describe("empty state (no timeAgo)", () => {
    it("renders an em-dash only when no timeAgo is provided", () => {
      render(<SourceTime source="gmail" />);
      expect(screen.getByText("—")).toBeInTheDocument();
    });

    it("does not render an SVG icon in the empty state (no timeAgo)", () => {
      const { container } = render(<SourceTime source="gmail" />);
      const svgs = container.querySelectorAll("svg");
      expect(svgs.length).toBe(0);
    });

    it("renders em-dash when both source and timeAgo are omitted", () => {
      render(<SourceTime />);
      expect(screen.getByText("—")).toBeInTheDocument();
    });
  });
});
