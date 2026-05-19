/**
 * wave4-verify.test.ts - Wave-4 B-5 PART-A verify assertions (Vitest)
 *
 * AC-A1..A4: falsifiable structural assertions over src/scenes/*.tsx.
 * A FAILED assertion signals a real regression -- it is NOT silently fixed here.
 *
 * AC-A1 COMMENT-EXCLUSION technique:
 *   Raw source is stripped of all comment forms before any keyword match.
 *   String/template/regex literals are replaced with placeholders FIRST so that
 *   in-string double-slashes, https:// URLs, or block-comment markers inside strings
 *   are never mistaken for comments and do not erase active code.
 *
 *   Strip order (defeat-proof):
 *     0. Template literals (incl. multi-line, incl. expressions)
 *     1. Double-quoted strings
 *     2. Single-quoted strings
 *     3. Regex literals (heuristic: only after certain tokens)
 *     4. JSX comments
 *     5. Block comments (incl. multi-line)
 *     6. Line comments
 *
 *   This prevents Portfolio.tsx:14 removal comment ("cascade animation removed...")
 *   from producing a false-positive AC-A1 failure, AND prevents an in-string URL
 *   or block-comment marker from erasing adjacent active code.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SCENES_DIR = join(import.meta.dirname, "../scenes");

/** Return only the non-test .tsx files (the production scene sources). */
function getSceneFiles(): string[] {
  return readdirSync(SCENES_DIR)
    .filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"))
    .map((f) => join(SCENES_DIR, f));
}

/**
 * stripComments - removes all comment forms from TypeScript/JSX source
 * without clobbering string/template/regex literals.
 *
 * Algorithm (defeat-proof):
 *   Phase A: replace every string/template/regex literal with a placeholder
 *            token so that none of the literal contents are analysed as comments.
 *   Phase B: strip JSX comments, then block comments, then line comments.
 *   Phase C: restore placeholders (keeps the output usable for keyword search).
 *
 * Why Phase-A must run before Phase-B:
 *   - `const url = "https://example.com"` -- the double-slash inside the string
 *     would erase everything from the comment marker to end-of-line, deleting
 *     ACTIVE code on the same line after the string.
 *   - Block-comment markers inside a string have the same problem.
 *   - Template literals can span many lines and contain interpolations with comments.
 *
 * Placeholder scheme: uses the Unicode Private Use Area character U+E000 as
 * delimiter () -- guaranteed absent from valid TS/JS/TSX source code.
 */
function stripComments(src: string): string {
  const placeholders: string[] = [];
  // U+E000 is in the Unicode Private Use Area and never appears in source code.
  // Using it as a delimiter avoids biome's noControlCharactersInRegex lint rule.
  const PUA = "";
  const TOKEN_RE = new RegExp(`${PUA}(\\d+)${PUA}`, "g");

  function saveLiteral(matched: string): string {
    const idx = placeholders.length;
    placeholders.push(matched);
    return `${PUA}${idx}${PUA}`;
  }

  let s = src;

  // Phase A-0 - template literals (multi-line; swallow nested expressions wholesale)
  s = s.replace(/`[\s\S]*?`/g, saveLiteral);

  // Phase A-1 - double-quoted strings (handles backslash-quote escapes)
  s = s.replace(/"(?:[^"\\]|\\.)*"/g, saveLiteral);

  // Phase A-2 - single-quoted strings
  s = s.replace(/'(?:[^'\\]|\\.)*'/g, saveLiteral);

  // Phase A-3 - regex literals (conservative: only after tokens that cannot
  // precede a division operator in valid TS/JS)
  s = s.replace(/(?<=[=([,!&|?:;{}\n]\s*)\/(?![/*])(?:[^/\\\n]|\\.)*\/[gimsuy]*/g, saveLiteral);

  // Phase B-1 - JSX block comments {/* ... */} (must precede plain block comments)
  s = s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

  // Phase B-2 - C-style block comments /* ... */ (multi-line via [\s\S])
  s = s.replace(/\/\*[\s\S]*?\*\//g, "");

  // Phase B-3 - line comments // ...
  s = s.replace(/\/\/.*/g, "");

  // Phase C - restore placeholders
  s = s.replace(TOKEN_RE, (_match, idxStr) => placeholders[Number(idxStr)] ?? "");

  return s;
}

/** Read a file and return its comment-stripped source. */
function strippedSource(filePath: string): string {
  return stripComments(readFileSync(filePath, "utf8"));
}

// ---------------------------------------------------------------------------
// stripComments self-tests - adversarial inputs (finding #2)
//
// These cases previously caused false-pass: in-string double-slashes,
// block-comment markers inside strings, and https:// URLs on watched lines
// would erase ACTIVE code after the string, making AC-A1/A2/A4 pass even
// when a keyword was genuinely present in active code.
// ---------------------------------------------------------------------------

describe("stripComments self-tests - string/template/URL literal safety (finding #2)", () => {
  it("in-string double-slash: active code after the string is preserved", () => {
    // The double-slash is inside the string -- must NOT remove cascade-active after it
    const src = 'const a = "// x"; const real = "cascade-active";';
    const stripped = stripComments(src);
    expect(
      stripped,
      "stripComments erased active code that followed an in-string double-slash -- literal safety broken",
    ).toContain("cascade-active");
  });

  it("in-string double-slash: the string content itself is preserved (not erased)", () => {
    const src = 'const a = "// x"; const real = "cascade-active";';
    const stripped = stripComments(src);
    expect(stripped).toContain('"// x"');
  });

  it("https:// URL on a watched line does NOT erase active code after the URL", () => {
    // Previously the double-slash in https:// would erase cascade-active
    const src = 'const url = "https://example.com"; const real = "cascade-active";';
    const stripped = stripComments(src);
    expect(
      stripped,
      "stripComments erased active code after an in-string https URL -- literal safety broken",
    ).toContain("cascade-active");
  });

  it("in-string block-comment marker: active code after the string is preserved", () => {
    // Block-comment markers inside a string must NOT be treated as a block comment
    const src = 'const x = "/* not a comment */"; const real = "cascade-active";';
    const stripped = stripComments(src);
    expect(
      stripped,
      "stripComments erased active code that followed an in-string block-comment marker -- literal safety broken",
    ).toContain("cascade-active");
  });

  it("template literal containing double-slash does not erase following active code", () => {
    const src = "const msg = `link: https://host`; const real = 'cascade-active';";
    const stripped = stripComments(src);
    expect(stripped).toContain("cascade-active");
  });

  it("actual line comment IS still removed after the literal-safety fix", () => {
    // Real comments must still be stripped -- regression guard on the fix itself
    const src = "const x = 1; // cascade this should be gone\nconst y = 2;";
    const stripped = stripComments(src);
    expect(stripped).not.toContain("cascade this should be gone");
    expect(stripped).toContain("const y = 2");
  });

  it("actual block comment IS still removed after the literal-safety fix", () => {
    const src = "const x = 1; /* cascade stagger */ const y = 2;";
    const stripped = stripComments(src);
    expect(stripped).not.toContain("cascade stagger");
    expect(stripped).toContain("const y = 2");
  });

  it("code structure remains intact after full adversarial stripping round-trip", () => {
    const src =
      'const url = "https://example.com"; /* block */ const ok = true; // line\nconst end = 1;';
    const stripped = stripComments(src);
    // Active variables survive
    expect(stripped).toContain("const ok = true");
    expect(stripped).toContain("const end = 1");
    // Comments gone
    expect(stripped).not.toContain("block");
    expect(stripped).not.toContain("line");
  });
});

// ---------------------------------------------------------------------------
// AC-A1 - no cascade / stagger / fadeInUp entry-animation classes or
//          @keyframes in src/scenes/*.tsx as ACTIVE CODE (comments excluded)
// ---------------------------------------------------------------------------

describe("AC-A1 - no entry-animation classes or @keyframes as active code in scenes", () => {
  const ANIMATION_PATTERNS = [/\bcascade\b/, /\bstagger\b/, /\bfadeInUp\b/, /@keyframes\b/];

  const sceneFiles = getSceneFiles();

  it("scene files list is non-empty (sanity)", () => {
    expect(sceneFiles.length).toBeGreaterThan(0);
  });

  for (const filePath of sceneFiles) {
    const fileName = filePath.split("/").at(-1) ?? filePath;
    it(`${fileName} - zero animation keywords in active (non-comment) code`, () => {
      const active = strippedSource(filePath);
      for (const pattern of ANIMATION_PATTERNS) {
        expect(
          pattern.test(active),
          `AC-A1 FAIL: ${fileName} contains animation keyword ${String(pattern)} in active code (after comment stripping). ` +
            "This is a regression -- route to P-1 sizing, do NOT silently fix.",
        ).toBe(false);
      }
    });
  }
});

// ---------------------------------------------------------------------------
// AC-A2 - no Unsplash URLs and no <img>-based avatars in src/scenes/*.tsx
// ---------------------------------------------------------------------------

describe("AC-A2 - no unsplash URLs and no <img> avatar markup in scenes", () => {
  const sceneFiles = getSceneFiles();

  for (const filePath of sceneFiles) {
    const fileName = filePath.split("/").at(-1) ?? filePath;
    it(`${fileName} - no unsplash URLs`, () => {
      // Check raw source (unsplash URLs would not typically appear in comments only)
      const raw = readFileSync(filePath, "utf8");
      expect(
        raw.includes("unsplash"),
        `AC-A2 FAIL: ${fileName} contains 'unsplash' URL reference. ` +
          "Route to P-1 sizing -- avatars must use OwnerRow/initials, not Unsplash.",
      ).toBe(false);
    });

    it(`${fileName} - no <img> avatar tags in active code`, () => {
      // Strip comments to avoid false positives from commented-out img tags
      const active = strippedSource(filePath);
      expect(
        /<img\b/i.test(active),
        `AC-A2 FAIL: ${fileName} contains a <img> tag in active code. ` +
          "Person/owner avatars must use the OwnerRow primitive / initials-circle, not <img>.",
      ).toBe(false);
    });
  }
});

// ---------------------------------------------------------------------------
// AC-A3 - no cdn.tailwindcss anywhere; @tailwindcss/vite in build config
// ---------------------------------------------------------------------------

describe("AC-A3 - no Tailwind CDN; @tailwindcss/vite in build config", () => {
  it("index.html has no cdn.tailwindcss reference", () => {
    const indexHtml = readFileSync(join(import.meta.dirname, "../../index.html"), "utf8");
    expect(
      indexHtml.includes("cdn.tailwindcss"),
      "AC-A3 FAIL: index.html contains cdn.tailwindcss -- the app must use @tailwindcss/vite (real build), not the CDN.",
    ).toBe(false);
  });

  it("src/ files have no cdn.tailwindcss reference", () => {
    const srcDir = join(import.meta.dirname, "..");
    // Exclude this verify harness itself (it contains the string as a literal in test assertions)
    const selfPath = join(import.meta.dirname, "wave4-verify.test.ts");
    function scanDir(dir: string): string[] {
      const hits: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          hits.push(...scanDir(full));
        } else if (entry.isFile() && /\.(ts|tsx|css|html)$/.test(entry.name) && full !== selfPath) {
          const content = readFileSync(full, "utf8");
          if (content.includes("cdn.tailwindcss")) hits.push(full);
        }
      }
      return hits;
    }
    const hits = scanDir(srcDir);
    expect(
      hits,
      `AC-A3 FAIL: cdn.tailwindcss found in src/ files: ${hits.join(", ")}`,
    ).toHaveLength(0);
  });

  it("vite.config.ts imports @tailwindcss/vite", () => {
    const viteConfig = readFileSync(join(import.meta.dirname, "../../vite.config.ts"), "utf8");
    expect(
      viteConfig.includes("@tailwindcss/vite"),
      "AC-A3 FAIL: vite.config.ts does not import @tailwindcss/vite -- Tailwind 4 build plugin is missing.",
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// AC-A4 - EmailDigestMock.tsx has no Calendar/Tasks decorative right-rail
// ---------------------------------------------------------------------------

describe("AC-A4 - EmailDigestMock.tsx has no Calendar/Tasks decorative right-rail", () => {
  const EMAIL_FILE = join(SCENES_DIR, "EmailDigestMock.tsx");

  it("EmailDigestMock.tsx: no decorative Calendar widget in active code", () => {
    const active = strippedSource(EMAIL_FILE);
    // Any of these would indicate a Calendar right-rail panel was reintroduced
    const calendarPatterns = [
      /CalendarWidget/,
      /calendar-rail/,
      /decorative.*calendar/i,
      /right-rail.*calendar/i,
      /<Calendar\b/,
    ];
    for (const pattern of calendarPatterns) {
      expect(
        pattern.test(active),
        `AC-A4 FAIL: EmailDigestMock.tsx appears to contain a decorative Calendar widget (${String(pattern)}). ` +
          "Only the email host-chrome should be present. Route to P-1 sizing.",
      ).toBe(false);
    }
  });

  it("EmailDigestMock.tsx: no decorative Tasks right-rail panel in active code", () => {
    const active = strippedSource(EMAIL_FILE);
    // Structural indicators of a decorative Tasks rail re-addition
    const taskRailPatterns = [
      /TasksRail/,
      /tasks-rail/,
      /decorative.*tasks/i,
      /right-rail.*tasks/i,
    ];
    for (const pattern of taskRailPatterns) {
      expect(
        pattern.test(active),
        `AC-A4 FAIL: EmailDigestMock.tsx appears to contain a decorative Tasks right-rail (${String(pattern)}). ` +
          "Only the email host-chrome should be present. Route to P-1 sizing.",
      ).toBe(false);
    }
  });

  it("EmailDigestMock.tsx: document structure has only sidebar + main reading pane (no extra right column)", () => {
    // The outer flex container should have exactly: one <aside> (email sidebar) +
    // one <main> (reading pane). A decorative right-rail would add a second aside
    // or a third flex-child div with a decorative column pattern.
    const raw = readFileSync(EMAIL_FILE, "utf8");
    // Count non-test <aside> occurrences in the JSX return region
    // (exact structural check: should be exactly 1 aside -- the left email nav sidebar)
    const asideCount = (raw.match(/<aside\b/g) ?? []).length;
    expect(
      asideCount,
      `AC-A4 FAIL: EmailDigestMock.tsx has ${asideCount} <aside> elements -- expected exactly 1 (the left email nav sidebar). ` +
        "A second <aside> would indicate a decorative right-rail was re-added. Route to P-1 sizing.",
    ).toBe(1);
  });
});
