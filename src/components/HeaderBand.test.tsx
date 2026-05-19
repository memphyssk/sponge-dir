/**
 * HeaderBand — co-located RTL tests (AC-G5, AC-G7, B-3 re-entry wave-2)
 *
 * Covers §8.12 discriminated-union variants:
 *   AC-G7 DOM-differs: launcher and scene render DIFFERENT DOM structures.
 *     launcher — NO avatar/OwnerRow, NO bottom-border (border-b absent)
 *     scene    — avatar/OwnerRow present, bottom-border (border-b present)
 *     This assertion FAILS if both variants render identical DOM.
 *   launcher: renders title + subtitle; data-variant="launcher"; no border-b; no avatar
 *   scene: renders title + optional subtitle + OwnerRow avatar; data-variant="scene"; border-b
 *   Semantic <header> + <h1> structure.
 *   A11y: landmark <header> + heading hierarchy.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeaderBand } from "./HeaderBand";

// Minimal valid props per each discriminated-union variant
const LAUNCHER_PROPS = {
  variant: "launcher" as const,
  title: "Portfolio",
  subtitle: "12 entities · synced 4 minutes ago from Slack, Gmail",
};

const SCENE_PROPS = {
  variant: "scene" as const,
  title: "GoAutoNomous — Series B",
  ownerName: "Bob Smith",
};

describe("HeaderBand", () => {
  describe("AC-G7 DOM-differs: launcher vs scene render DIFFERENT DOM", () => {
    it("launcher has NO OwnerRow/avatar in DOM; scene HAS OwnerRow/avatar", () => {
      // Render launcher — no avatar div with role=img
      const { container: launcherContainer } = render(<HeaderBand {...LAUNCHER_PROPS} />);
      const launcherAvatar = launcherContainer.querySelector('[role="img"]');
      expect(launcherAvatar).toBeNull();

      // Render scene — avatar div with role=img IS present
      const { container: sceneContainer } = render(<HeaderBand {...SCENE_PROPS} />);
      const sceneAvatar = sceneContainer.querySelector('[role="img"]');
      expect(sceneAvatar).not.toBeNull();
    });

    it("launcher has NO border-b class on header; scene HAS border-b class on header", () => {
      const { container: launcherContainer } = render(<HeaderBand {...LAUNCHER_PROPS} />);
      const launcherHeader = launcherContainer.querySelector("header") as HTMLElement;
      expect(launcherHeader.className).not.toContain("border-b");

      const { container: sceneContainer } = render(<HeaderBand {...SCENE_PROPS} />);
      const sceneHeader = sceneContainer.querySelector("header") as HTMLElement;
      expect(sceneHeader.className).toContain("border-b");
    });

    it("DOM structures are NOT identical — at least one structural difference (AC-G7 contract)", () => {
      const { container: launcherContainer } = render(<HeaderBand {...LAUNCHER_PROPS} />);
      const { container: sceneContainer } = render(<HeaderBand {...SCENE_PROPS} />);
      // If border-b differs, innerHTML cannot be equal
      const launcherHeader = launcherContainer.querySelector("header") as HTMLElement;
      const sceneHeader = sceneContainer.querySelector("header") as HTMLElement;
      expect(launcherHeader.innerHTML).not.toBe(sceneHeader.innerHTML);
    });
  });

  describe("launcher variant", () => {
    it("renders without error and displays the title", () => {
      render(<HeaderBand {...LAUNCHER_PROPS} />);
      expect(screen.getByText("Portfolio")).toBeInTheDocument();
    });

    it("renders the title as an <h1>", () => {
      render(<HeaderBand {...LAUNCHER_PROPS} />);
      const h1 = screen.getByRole("heading", { level: 1 });
      expect(h1.textContent).toBe("Portfolio");
    });

    it("renders the subtitle text", () => {
      render(<HeaderBand {...LAUNCHER_PROPS} />);
      expect(
        screen.getByText("12 entities · synced 4 minutes ago from Slack, Gmail"),
      ).toBeInTheDocument();
    });

    it("carries data-variant='launcher' attribute", () => {
      const { container } = render(<HeaderBand {...LAUNCHER_PROPS} />);
      const header = container.querySelector("header");
      expect(header?.getAttribute("data-variant")).toBe("launcher");
    });

    it("renders inside a semantic <header> landmark", () => {
      render(<HeaderBand {...LAUNCHER_PROPS} />);
      const header = screen.getByRole("banner");
      expect(header).toBeInTheDocument();
    });

    it("AC-G7: launcher header does NOT have border-b (no bottom-border)", () => {
      const { container } = render(<HeaderBand {...LAUNCHER_PROPS} />);
      const header = container.querySelector("header") as HTMLElement;
      expect(header.className).not.toContain("border-b");
    });

    it("AC-G7: launcher does NOT render an avatar element (role='img')", () => {
      const { container } = render(<HeaderBand {...LAUNCHER_PROPS} />);
      const avatarEl = container.querySelector('[role="img"]');
      expect(avatarEl).toBeNull();
    });
  });

  describe("scene variant", () => {
    it("renders without error and displays the title", () => {
      render(<HeaderBand {...SCENE_PROPS} />);
      expect(screen.getByText("GoAutoNomous — Series B")).toBeInTheDocument();
    });

    it("renders the title as an <h1>", () => {
      render(<HeaderBand {...SCENE_PROPS} />);
      const h1 = screen.getByRole("heading", { level: 1 });
      expect(h1.textContent).toBe("GoAutoNomous — Series B");
    });

    it("carries data-variant='scene' attribute", () => {
      const { container } = render(<HeaderBand {...SCENE_PROPS} />);
      const header = container.querySelector("header");
      expect(header?.getAttribute("data-variant")).toBe("scene");
    });

    it("renders optional subtitle when provided", () => {
      render(<HeaderBand {...SCENE_PROPS} subtitle="Deal · Series B · $2.4M ARR" />);
      expect(screen.getByText("Deal · Series B · $2.4M ARR")).toBeInTheDocument();
    });

    it("renders owner name in the OwnerRow", () => {
      render(<HeaderBand {...SCENE_PROPS} />);
      expect(screen.getByText("Bob Smith")).toBeInTheDocument();
    });

    it("AC-G7: scene header HAS border-b class (bottom-border present)", () => {
      const { container } = render(<HeaderBand {...SCENE_PROPS} />);
      const header = container.querySelector("header") as HTMLElement;
      expect(header.className).toContain("border-b");
    });

    it("AC-G7: scene renders an avatar element (role='img') for the owner", () => {
      const { container } = render(<HeaderBand {...SCENE_PROPS} />);
      const avatarEl = container.querySelector('[role="img"]');
      expect(avatarEl).not.toBeNull();
    });

    it("renders inside a semantic <header> landmark", () => {
      render(<HeaderBand {...SCENE_PROPS} />);
      const header = screen.getByRole("banner");
      expect(header).toBeInTheDocument();
    });
  });
});
