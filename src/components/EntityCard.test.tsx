/**
 * EntityCard — co-located RTL tests (AC-G5, AC-G5(a), AC-G6 amended, B-3 re-entry wave-2)
 *
 * Covers §8.1 states:
 *   AC-G5(a) provenance: fixture-driven render using z.infer-typed objects for all
 *     domain fields (status, trajectory, source) — only compiles if EntityCardProps
 *     are schema-derived.
 *   default: standard rendering, name in a <div> with font-semibold; NO heading role
 *   opacity-80 de-emphasis: stalled status OR empty exhaustText → opacity-80 class
 *   active-press: active:scale-[0.99] class present on card
 *
 * AC-G6 amended assertions:
 *   - Default render: name element is a <div> (NOT a heading), has font-semibold class
 *   - Default render: NO heading role on the name element
 *   - headingLevel="h2": renders name inside an <h2>
 *   - headingLevel="h3": renders name inside an <h3>
 *   - onClick provided: wrapper carries role="link" + aria-label = entity name
 *
 * Carve-out reminder: opacity-80 from stalled and from empty exhaust are real states.
 * active-press transform is a CSS class (asserted via class presence).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Entities, Exhaust } from "@/modules/data-schema";
import type { EntityCardProps } from "./EntityCard";
import { EntityCard } from "./EntityCard";

// ── AC-G5(a) provenance fixtures ──────────────────────────────────────────────
// Domain fields typed directly off z.infer — only compiles if EntityCardProps use
// Entities["status"], Entities["trajectory"], NonNullable<Exhaust["sourceApp"]>.
const schemaStatus: Entities["status"] = "active";
const schemaTrajectory: Entities["trajectory"] = "accelerating";
const schemaSource: NonNullable<Exhaust["sourceApp"]> = "zoom";

const BASE_PROPS: EntityCardProps = {
  name: "GoAutoNomous — Series B Pipeline",
  status: schemaStatus,
  trajectory: schemaTrajectory,
  ownerName: "Alice Brown",
  exhaustText: "Strong fit on data-lineage use case. Follow-up requested.",
  source: schemaSource,
  timeAgo: "2h ago",
};

describe("EntityCard", () => {
  describe("AC-G5(a) provenance — schema-typed fixture render", () => {
    it("renders with status/trajectory/source typed off Entities/Exhaust z.infer (schema provenance)", () => {
      // This block only compiles if EntityCardProps.status === Entities["status"],
      // EntityCardProps.trajectory === Entities["trajectory"], and
      // EntityCardProps.source === NonNullable<Exhaust["sourceApp"]>.
      render(
        <EntityCard
          name="Schema-typed entity"
          status={schemaStatus}
          trajectory={schemaTrajectory}
          ownerName="Schema Owner"
          source={schemaSource}
          timeAgo="1h ago"
          exhaustText="Schema-driven exhaust text"
        />,
      );
      expect(screen.getByText("Schema-typed entity")).toBeInTheDocument();
    });
  });

  describe("default state", () => {
    it("renders without error and displays the entity name", () => {
      render(<EntityCard {...BASE_PROPS} />);
      expect(screen.getByText(BASE_PROPS.name)).toBeInTheDocument();
    });

    it("AC-G6: entity name is rendered in a <div> by default (headingLevel default='div')", () => {
      render(<EntityCard {...BASE_PROPS} />);
      const nameEl = screen.getByText(BASE_PROPS.name);
      expect(nameEl.tagName.toLowerCase()).toBe("div");
    });

    it("AC-G6: name element carries font-semibold class", () => {
      render(<EntityCard {...BASE_PROPS} />);
      const nameEl = screen.getByText(BASE_PROPS.name);
      expect(nameEl.className).toContain("font-semibold");
    });

    it("AC-G6: default name element has NO heading role (no h1/h2/h3/h4/h5/h6 tag)", () => {
      render(<EntityCard {...BASE_PROPS} />);
      const nameEl = screen.getByText(BASE_PROPS.name);
      const headingTags = ["h1", "h2", "h3", "h4", "h5", "h6"];
      expect(headingTags).not.toContain(nameEl.tagName.toLowerCase());
    });

    it("renders the StatusPill with the correct status text", () => {
      render(<EntityCard {...BASE_PROPS} />);
      expect(screen.getByText("Active")).toBeInTheDocument();
    });

    it("renders the exhaust snippet text", () => {
      render(<EntityCard {...BASE_PROPS} />);
      expect(
        screen.getByText("Strong fit on data-lineage use case. Follow-up requested."),
      ).toBeInTheDocument();
    });

    it("renders the owner name", () => {
      render(<EntityCard {...BASE_PROPS} />);
      expect(screen.getByText("Alice Brown")).toBeInTheDocument();
    });

    it("active-press: card container carries active:scale-[0.99] class", () => {
      const { container } = render(<EntityCard {...BASE_PROPS} />);
      // The inner card div (the content wrapper) has the active:scale class
      const cardDiv = container.querySelector('[class*="active:scale"]') as HTMLElement;
      expect(cardDiv).toBeTruthy();
      expect(cardDiv.className).toContain("active:scale-[0.99]");
    });
  });

  describe("opacity-80 de-emphasis state", () => {
    it("stalled status → card container carries opacity-80 class", () => {
      const { container } = render(
        <EntityCard {...BASE_PROPS} status="stalled" exhaustText="Some exhaust" />,
      );
      const cardDiv = container.querySelector('[class*="opacity-80"]') as HTMLElement;
      expect(cardDiv).toBeTruthy();
    });

    it("empty exhaustText → card container carries opacity-80 class", () => {
      const { container } = render(<EntityCard {...BASE_PROPS} exhaustText={undefined} />);
      const cardDiv = container.querySelector('[class*="opacity-80"]') as HTMLElement;
      expect(cardDiv).toBeTruthy();
    });

    it("active status + exhaustText present → card does NOT carry opacity-80", () => {
      const { container } = render(
        <EntityCard {...BASE_PROPS} status="active" exhaustText="Fresh exhaust" />,
      );
      const allEls = container.querySelectorAll('[class*="opacity-80"]');
      expect(allEls.length).toBe(0);
    });
  });

  describe("AC-G6: explicit headingLevel prop", () => {
    it("headingLevel='h2' renders the name inside an <h2> element", () => {
      render(<EntityCard {...BASE_PROPS} headingLevel="h2" />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toBeInTheDocument();
      expect(heading.textContent).toBe(BASE_PROPS.name);
    });

    it("headingLevel='h3' renders the name inside an <h3> element", () => {
      render(<EntityCard {...BASE_PROPS} headingLevel="h3" />);
      const heading = screen.getByRole("heading", { level: 3 });
      expect(heading).toBeInTheDocument();
      expect(heading.textContent).toBe(BASE_PROPS.name);
    });

    it("headingLevel='h2' name element still carries font-semibold class", () => {
      render(<EntityCard {...BASE_PROPS} headingLevel="h2" />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading.className).toContain("font-semibold");
    });
  });

  describe("AC-G6: clickable wrapper (onClick provided)", () => {
    it("outer wrapper carries role='link'", () => {
      render(<EntityCard {...BASE_PROPS} onClick={vi.fn()} />);
      expect(screen.getByRole("link")).toBeInTheDocument();
    });

    it("outer wrapper carries aria-label equal to the entity name (accessible name)", () => {
      render(<EntityCard {...BASE_PROPS} onClick={vi.fn()} />);
      const linkWrapper = screen.getByRole("link");
      expect(linkWrapper.getAttribute("aria-label")).toBe(BASE_PROPS.name);
    });

    it("wrapper is keyboard focusable (tabIndex=0)", () => {
      render(<EntityCard {...BASE_PROPS} onClick={vi.fn()} />);
      const linkWrapper = screen.getByRole("link");
      expect(linkWrapper.getAttribute("tabindex")).toBe("0");
    });

    it("no role='link' wrapper when onClick is not provided", () => {
      render(<EntityCard {...BASE_PROPS} />);
      const links = screen.queryAllByRole("link");
      expect(links.length).toBe(0);
    });
  });
});
