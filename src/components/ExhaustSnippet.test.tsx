/**
 * ExhaustSnippet — co-located RTL tests (AC-G5, B-3 re-entry wave-2)
 *
 * ExhaustSnippet accepts presentational strings (text, emptyDays) —
 * no domain schema fields on the component's own prop surface.
 * AC-G5(a) provenance is not applicable (no z.infer domain types in props);
 * the text content originates from Exhaust.summary but is passed as a
 * pre-formatted string (component is intentionally decoupled from the schema).
 *
 * Covers §8.11 variants:
 *   - standard (default): italic class + line-clamp-3 class
 *   - empty: no-activity message text (zinc-400, non-italic)
 *   - expanded: no line-clamp-3 class (full text)
 *   - asBlockquote flag: renders <blockquote> vs <p>
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ExhaustSnippet } from "./ExhaustSnippet";

const SAMPLE_TEXT =
  "Strong fit on data-lineage use case. Follow-up with technical deep-dive requested.";

describe("ExhaustSnippet", () => {
  describe("standard variant (default)", () => {
    it("renders without error and displays the text", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="standard" />);
      expect(screen.getByText(SAMPLE_TEXT)).toBeInTheDocument();
    });

    it("carries the italic class (distinguishing class per §8.11)", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="standard" />);
      const el = screen.getByText(SAMPLE_TEXT);
      expect(el.className).toContain("italic");
    });

    it("carries line-clamp-3 class for truncation", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="standard" />);
      const el = screen.getByText(SAMPLE_TEXT);
      expect(el.className).toContain("line-clamp-3");
    });

    it("renders as a <p> element by default", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="standard" />);
      const el = screen.getByText(SAMPLE_TEXT);
      expect(el.tagName.toLowerCase()).toBe("p");
    });

    it("renders as <blockquote> when asBlockquote=true", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="standard" asBlockquote />);
      const el = screen.getByText(SAMPLE_TEXT);
      expect(el.tagName.toLowerCase()).toBe("blockquote");
    });
  });

  describe("empty variant", () => {
    it("renders the generic fallback message when no emptyDays provided", () => {
      render(<ExhaustSnippet variant="empty" />);
      expect(screen.getByText("(no recent activity)")).toBeInTheDocument();
    });

    it("renders a day-count message when emptyDays is provided", () => {
      render(<ExhaustSnippet variant="empty" emptyDays={7} />);
      expect(screen.getByText("(no activity in 7 days)")).toBeInTheDocument();
    });

    it("uses singular 'day' for emptyDays=1", () => {
      render(<ExhaustSnippet variant="empty" emptyDays={1} />);
      expect(screen.getByText("(no activity in 1 day)")).toBeInTheDocument();
    });

    it("does NOT carry the italic class (distinguishing class absent for empty)", () => {
      render(<ExhaustSnippet variant="empty" />);
      const el = screen.getByText("(no recent activity)");
      expect(el.className).not.toContain("italic");
    });

    it("carries the zinc-400 class (receded text for empty state)", () => {
      render(<ExhaustSnippet variant="empty" />);
      const el = screen.getByText("(no recent activity)");
      expect(el.className).toContain("zinc-400");
    });
  });

  describe("expanded variant", () => {
    it("renders the text without line-clamp-3 (distinguishing: no truncation)", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="expanded" />);
      const el = screen.getByText(SAMPLE_TEXT);
      expect(el.className).not.toContain("line-clamp-3");
    });

    it("still carries the italic class in expanded state", () => {
      render(<ExhaustSnippet text={SAMPLE_TEXT} variant="expanded" />);
      const el = screen.getByText(SAMPLE_TEXT);
      expect(el.className).toContain("italic");
    });
  });
});
