/**
 * OwnerRow — co-located RTL tests (AC-G5, B-3 re-entry wave-2)
 *
 * OwnerRow props (name/role/initials/photoSrc) are presentational strings —
 * no domain schema fields. AC-G5(a) provenance is satisfied by the fixture-driven
 * renders in EntityCard.test.tsx and HeaderBand.test.tsx which compose OwnerRow
 * indirectly via schema-typed props. OwnerRow's own contract is purely structural.
 *
 * Covers §8.5 variants:
 *   - micro (default) avatar: h-4 w-4 class
 *   - default avatar: h-8 w-8 class
 *   - initials auto-computed from name
 *   - initials override prop
 *   - photo variant: renders <img> with alt text
 *   - optional role display
 *   - A11y: avatar div has role="img" with aria-label carrying the owner name
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OwnerRow } from "./OwnerRow";

describe("OwnerRow", () => {
  describe("micro variant (default)", () => {
    it("renders without error", () => {
      render(<OwnerRow name="Alice Brown" />);
      expect(screen.getByText("Alice Brown")).toBeInTheDocument();
    });

    it("carries the micro avatar size class h-4 w-4", () => {
      const { container } = render(<OwnerRow name="Alice Brown" />);
      const avatarEl = container.querySelector('[role="img"]') as HTMLElement;
      expect(avatarEl.className).toContain("h-4");
      expect(avatarEl.className).toContain("w-4");
    });

    it("auto-computes initials from a two-part name", () => {
      render(<OwnerRow name="Alice Brown" />);
      expect(screen.getByText("AB")).toBeInTheDocument();
    });
  });

  describe("default size variant", () => {
    it("carries the default avatar size class h-8 w-8", () => {
      const { container } = render(<OwnerRow name="Alice Brown" size="default" />);
      const avatarEl = container.querySelector('[role="img"]') as HTMLElement;
      expect(avatarEl.className).toContain("h-8");
      expect(avatarEl.className).toContain("w-8");
    });
  });

  describe("initials override", () => {
    it("shows provided initials instead of auto-computed ones", () => {
      render(<OwnerRow name="Alice Brown" initials="XY" />);
      expect(screen.getByText("XY")).toBeInTheDocument();
    });
  });

  describe("photo variant", () => {
    it("renders an <img> element with the owner name as alt text", () => {
      const { container } = render(
        <OwnerRow name="Alice Brown" photoSrc="https://example.com/avatar.jpg" />,
      );
      // The outer div[role=img] wraps the actual <img>; query the <img> directly
      const img = container.querySelector("img") as HTMLImageElement;
      expect(img).toBeTruthy();
      expect(img.tagName.toLowerCase()).toBe("img");
      expect(img.getAttribute("alt")).toBe("Alice Brown");
    });
  });

  describe("role display", () => {
    it("renders the optional role text when provided", () => {
      // biome-ignore lint/a11y/useValidAriaRole: `role` is the OwnerRow job-title prop, not an ARIA attribute
      render(<OwnerRow name="Alice Brown" role="GM" />);
      expect(screen.getByText("GM")).toBeInTheDocument();
    });

    it("does not render a role separator when role is omitted", () => {
      const { queryByText } = render(<OwnerRow name="Alice Brown" />);
      expect(queryByText("·")).not.toBeInTheDocument();
    });
  });

  describe("a11y", () => {
    it("avatar container carries role='img' with aria-label matching the owner name", () => {
      const { container } = render(<OwnerRow name="Bob Smith" />);
      const avatarEl = container.querySelector('[role="img"]');
      expect(avatarEl).toBeTruthy();
      expect(avatarEl?.getAttribute("aria-label")).toBe("Bob Smith");
    });
  });
});
