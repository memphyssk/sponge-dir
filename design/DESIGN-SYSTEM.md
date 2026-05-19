# Design System — Sponge Demo

Canonical design tokens + primitives for the project. All `design/*.html` mockups and all frontend code consume from this file. Extracted from approved `design/direction.html` (v7) against the locked `command-center/dev/module-list.md` (v6b).

Referenced from:

- `claudomat-brain/blocks/design/stages/D-3-review-and-adopt.md` (canonicalization target)
- `design/brief-template.md` (primitive references)
- `design/review-gate.md` (rubric citations)
- `command-center/dev/architecture/tools.md` (Tailwind 4 + shadcn/ui consumption)

---

## 0. Aesthetic DNA

> **v2 — Sponge brand-aligned, adapted (2026-05-19).** The demo is linked from spon.ge ("SEE DEMO") and must read as one continuous product, so the system was re-aligned to the live Sponge brand. Founder-directed, "brand-aligned, adapted" (not a literal full-bleed match — see `command-center/product/product-decisions.md`).
>
> **Sponge brand DNA.** Butter-yellow (`#fcf09d`) page chrome with the signature subtle black dot-grid; pure-black ink; **Geist Mono** throughout (the spon.ge typeface — 700 headings, 400 body). Raw, technical, founder-grade restraint. Type carries hierarchy; color carries semantics only.
>
> **Adapted for a dense data UI:** dense operating data (entity cards, risk feed, rails, tables) sits on a **crisp white surface** (`--color-ui-surface`) on top of the yellow chrome, so the data stays readable on a screen presented on a live call. Marketing site = sparse full-yellow hero; product = same brand language, white data surfaces. Numbers tabular and dated. Cards flat. Nothing flashes.
>
> Prior DNA (v1, superseded): "B2B Operational Calm — near-black monochrome on warm off-white." The restraint/flat-cards/semantics-only principles carry forward; the palette + typeface are now the Sponge brand.

Anti-DNA (do NOT drift toward): Salesforce Lightning busyness, HubSpot dashboard color-loudness, Material-style shadow stacking, KPI-tile-row dashboards, sidebar-nav admin templates. **Also:** full-bleed yellow *behind* dense data (readability), faux/synthetic bolding, or any non-`Geist Mono` typeface.

---

## 1. Color palette

### Primitive — neutral (Zinc scale)

| Token | Hex | Usage |
|---|---|---|
| `zinc.50` | `#fafafa` | Subtle alt background |
| `zinc.100` | `#f4f4f5` | Avatar bg, faint dividers |
| `zinc.200` | `#e4e4e7` | Subtle borders, selection bg |
| `zinc.300` | `#d4d4d8` | Scrollbar thumb, disabled borders |
| `zinc.400` | `#a1a1aa` | Tertiary text, scrollbar hover, time-ago meta |
| `zinc.500` | `#71717a` | Secondary text |
| `zinc.600` | `#52525b` | Body text muted, exhaust quote |
| `zinc.700` | `#3f3f46` | Body text |
| `zinc.800` | `#27272a` | Strong body text, hover states |
| `zinc.900` | `#18181b` | Primary body, headings |
| `zinc.950` | `#09090b` | Maximum contrast (rare; usually `zinc.900`) |

### Primitive — UI surfaces

| Token | Hex | Usage |
|---|---|---|
| `ui.base` | `#F9F9F8` | App background — warm off-white |
| `ui.surface` | `#FFFFFF` | Card / panel surface |
| `ui.border` | `#E8E8E6` | Default 1px border |
| `ui.hover` | `#F2F2F0` | Subtle hover bg (filter pill row container) |

### Semantic — status (low-saturation; tint backgrounds, deep foregrounds)

| Status | Bg (50/80) | Fg (700) | Ring (100) | Trajectory accent (600) |
|---|---|---|---|---|
| **active** (success) | `bg-emerald-50/80` `#ecfdf5cc` | `text-emerald-700` `#047857` | `ring-emerald-100` `#d1fae5` | `text-emerald-600/80` |
| **stalled** (warning) | `bg-amber-50/80` `#fffbebcc` | `text-amber-700` `#b45309` | `ring-amber-100/50` `#fef3c7` | `text-amber-700/90` |
| **at-risk** (danger) | `bg-red-50/80` `#fef2f2cc` | `text-red-700` `#b91c1c` | `ring-red-100` `#fee2e2` | `text-red-600/80` |

**Rule:** color carries semantic only. Never use status colors for chrome (filter pills, dropdowns, header band). Never use brand color to assert "primary action" — there is no primary action color in v1 (no CTAs).

### Accent / brand

**Brand chrome (v2):** the Sponge brand color is butter-yellow `--color-brand-yellow: #fcf09d` carrying the page/chrome surface (`--color-ui-base`) + the signature black dot-grid, with pure-black ink `--color-brand-ink: #000`. It is **chrome, not a semantic/CTA accent** — never use it to assert a "primary action" (there are still no CTAs in the demo scenes), and never use status colors for chrome. Dense data still sits on neutral white (`--color-ui-surface`); selection/focus/active states remain neutral (zinc) inversions. (v1 stated "no brand accent" — superseded by the spon.ge brand alignment.)

---

## 2. Typography

### Family

| Token | Value |
|---|---|
| `font.sans` / `font.mono` | **Geist Mono** (the spon.ge brand typeface), `ui-monospace, SFMono-Regular, "SF Mono", monospace` fallback. Self-hosted variable woff2: `public/fonts/GeistMono-Variable.woff2` (SIL OFL 1.1, © Vercel). One `@font-face` with `font-weight: 100 900` maps the full axis. Both `--font-sans` and `--font-mono` point to it (single typeface, app-wide). Vendored only — no CDN/@fontsource/pnpm (CSP `font-src 'self'`). |

Monospace, technical, founder-grade — matches spon.ge exactly. (v1 was Satoshi humanist-sans, superseded by the brand alignment.) Anti-references: any proportional/sans typeface, faux-bold synthesis, Google-Fonts-CDN loading.

### Scale

| Token | Tailwind | Usage |
|---|---|---|
| `text.h1` | `text-[22px] font-semibold tracking-tight leading-none` | Header band title ("Portfolio") |
| `text.section` | `text-xs font-semibold uppercase tracking-wider` | Right-rail section labels ("Current state", "Recent activity") |
| `text.card-title` | `text-base font-semibold tracking-tight leading-tight` | Entity name on entity card |
| `text.body` | `text-[13.5px] font-medium` | Filter pill labels, counts-list row labels |
| `text.body-quiet` | `text-[13px] leading-snug` | Activity feed items |
| `text.quote` | `text-[13px] leading-relaxed italic` | Exhaust snippet |
| `text.meta` | `text-xs` | Card foot row (owner, source icon, trajectory) |
| `text.micro` | `text-[11px] font-medium tracking-wide` | Time-ago, trajectory word, status pill |
| `text.numeric` | `font-semibold tabular-nums` | Counts-list values |
| `text.subtitle` | `text-[13px] font-medium` | Header band subtitle |

### Weight discipline

- `400` (regular) — almost unused; only for de-emphasized inline text.
- `500` (medium) — body text, labels, filter pills.
- `600` (semibold) — headings, entity names, status pills, counts values.
- `700` (bold) — never used in v1; reserved.

### Tracking

- `tracking-tight` (-0.025em) — headings and entity names.
- `default` — body text.
- `tracking-wide` (0.025em) — trajectory words, time-ago.
- `tracking-wider` (0.05em) — section labels.
- `tracking-widest` (0.1em) — status pills (uppercase).

---

## 3. Spacing scale

Tailwind 4-px scale with selected overrides:

| Token | px | Usage |
|---|---|---|
| `s-1` | 4 | Tightest inline gaps |
| `s-2` | 8 | Small inline gaps, py-2 in counts list |
| `s-3` | 12 | Card content vertical rhythm |
| `s-4` | 16 | Standard padding |
| `s-5` | 20 | Card foot top margin (`mt-5`) |
| `s-[18]` | 18 | Entity grid gap (Tailwind arbitrary) |
| `s-[22]` | 22 | Card inner padding (`p-[22px]`) |
| `s-6` | 24 | Header horizontal padding (`px-6`) |
| `s-8` | 32 | Page vertical padding (`py-8`) |
| `s-10` | 40 | Page padding desktop (`md:px-10`), aside section gap |
| `s-12` | 48 | Main-aside gap |
| `s-16` | 64 | Main-aside gap (lg+) |

**Container max-width:** `max-w-[1536px]`. Desktop primary; mobile not required. Aside collapses below `xl` (1280px) but the project's design assumption is ≥1280px.

---

## 4. Shape / radius

| Token | Value | Usage |
|---|---|---|
| `radius.sm` | `rounded-sm` (2px) | Status pills, small badges |
| `radius.default` | `rounded` (4px) | Segmented control items |
| `radius.md` | `rounded-md` (6px) | Segmented control container |
| `radius.lg` | `rounded-lg` (8px) | Cards |
| `radius.full` | `rounded-full` | Avatars |

**Rule:** no `rounded-xl` / `rounded-2xl` / `rounded-3xl` — those convey marketing softness, anti-DNA for this aesthetic.

---

## 5. Elevation / shadow

**Near-zero shadow language.** Cards and panels are flat — they're separated by 1px borders against the warm off-white background, not by elevation.

| Token | Value | Usage |
|---|---|---|
| `shadow.none` | (default) | All cards, panels, segmented control container |
| `shadow.subtle` | `shadow-[0_1px_2px_rgba(0,0,0,0.03)]` | ONLY the selected segmented-control item (provides the lifted-button affordance) |
| `shadow.ring` | `ring-1 ring-inset ring-ui-border` | Segmented control container, status pills, header avatar |
| `shadow.ring-black` | `ring-1 ring-black/5` | Header user avatar (subtle definition over zinc-200 bg) |

**Rule:** never combine `shadow.subtle` with a card; never stack shadows. If a future component needs more elevation, define an explicit new token here with a rationale.

---

## 6. Motion / transitions

| Token | Value | Usage |
|---|---|---|
| `motion.cascadeIn` | `cubic-bezier(0.16, 1, 0.3, 1)` over 0.6s | Initial render staggered entry on entity grid (`.animate-cascade > *:nth-child(N)` with 50ms increments). **OPEN ITEM**: v9 may kill this — flagged in product-decisions.md polish list. |
| `motion.transition.colors` | `transition-colors duration-150` | Dropdown text hover (zinc-600 → zinc-900) |
| `motion.transition.all` | `transition-all duration-200` | Segmented control item state changes |
| `motion.transition.transform` | `transition-transform duration-200` | Card press feedback (`active:scale-[0.99]`) |

**Rule:** no celebratory animation (toasts, confetti). No data-changing animation (number tickers). Entry animations only; state transitions only on user-initiated hover/active.

---

## 7. Iconography

Style: outline strokes, 1.75–2.5 weight, sized 12–20px.

| Source / token | Usage |
|---|---|
| Heroicons (outline) | Chevrons (`M19 9l-7 7-7-7`), search, generic UI |
| Lucide (inline SVG) | Source icons (Gmail envelope, Slack-bolt, Linear, HubSpot circle, Zoom), trajectory arrows (up/right/down) |
| Custom inline | Trajectory `up` (slim arrow up-left), `right` (slim arrow), `down` (slim chevron-down for "slipping") |

**Color:** icons inherit `currentColor`; tinted via `text-*` utilities. Status-context icons (slipping arrows in red, accelerating in emerald) use the semantic foreground tokens.

**Stroke-width:** prefer `stroke-width="2"` for body icons; `1.75` for larger search icon (slimmer at scale); `2.5` for micro-icons under 14px so they don't visually dissolve.

---

## 8. Component primitives

> **shadcn/ui-based.** Standard primitives (Button, Input, Select, Dialog, Tabs, DropdownMenu, Tooltip, Avatar, Popover) are consumed from shadcn/ui per stack-decisions.md and are NOT re-documented here. Tailwind classes below are the project-specific extension layer applied to those primitives.

### 8.1 EntityCard

Reusable card for the portfolio overview's entity grid. The most-used primitive.

**Visual anatomy:**

```html
<div class="flex flex-col justify-between bg-ui-surface p-[22px] rounded-lg border border-ui-border self-stretch min-h-[160px] group transition-transform duration-200 active:scale-[0.99]">
  <div class="flex flex-col gap-3">
    <div class="flex items-start justify-between gap-3">
      <h2 class="text-base font-semibold tracking-tight leading-tight text-zinc-900 pr-2"><!-- Entity name --></h2>
      <!-- StatusPill (8.2) -->
    </div>
    <p class="text-[13px] leading-relaxed text-zinc-600 italic exhaust-quote line-clamp-3"><!-- ExhaustSnippet body --></p>
  </div>
  <div class="mt-5 pt-3 border-t border-ui-border/50 flex items-center justify-between text-xs">
    <!-- OwnerRow (8.5) -->
    <div class="flex items-center gap-3">
      <!-- SourceTime (8.4) -->
      <!-- TrajectoryBadge (8.3) -->
    </div>
  </div>
</div>
```

**Tokens consumed:** `ui.surface`, `ui.border`, `radius.lg`, `s-[22]`, `text.card-title`, `text.quote`, `zinc.600`, `zinc.900`, `motion.transition.transform`.

**States:**
- **default** — as above.
- **opacity-80** — for stalled entities (and entities with zero recent exhaust). De-emphasizes the card.
- **hover** — none in v1 (no entity-detail navigation interactivity yet at the launcher level; clickability comes when implemented in B-block).
- **active** — `active:scale-[0.99]` press feedback.

**Accessibility:** semantic `<h2>` for entity name; outer wrapper becomes a `<Link>` to `/entity/:id` at implementation; ensure focus ring + role="link" when clickable.

**Usage:** in portfolio overview ONLY in v1. Other scenes use their own card primitives (decision card, risk card, task card) following the same anatomy with adapted content.

### 8.2 StatusPill

Tiny tracked-uppercase pill conveying entity / risk / task status.

```html
<span class="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-medium uppercase tracking-widest shrink-0
             bg-emerald-50/80 text-emerald-700 ring-1 ring-inset ring-emerald-100">Active</span>
```

Swap `emerald-*` for `amber-*` (stalled) or `red-*` (at-risk).

**Tokens consumed:** semantic status palette (§1), `radius.sm`, `text.micro`, `tracking-widest`.

**States:** static. No hover; pills are descriptive labels, not buttons.

**Accessibility:** sufficient color contrast at 700-on-50 (verified WCAG AA at normal text size, AAA at this micro size).

**Usage:** EntityCard, RiskCard, TaskCard, decision threads. Anywhere a one-word status descriptor lives.

### 8.3 TrajectoryBadge

Tiny icon + word indicator: `accelerating` / `stable` / `slipping`.

```html
<div class="flex items-center gap-1 text-emerald-600/80"><!-- or text-zinc-400 stable / text-red-600/80 slipping -->
  <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
    <!-- up arrow (accelerating) | right arrow (stable) | down chevron (slipping) -->
  </svg>
  <span class="text-[11px] font-medium tracking-wide">accelerating</span>
</div>
```

**Tokens consumed:** semantic palette `*-600/80`, `text.micro`, `tracking-wide`.

**States:** 3 fixed (accelerating / stable / slipping). Stable uses zinc-400 to recede; the other two carry semantic tint.

**Accessibility:** word is the source of truth (icon is decorative); add `aria-hidden="true"` on the SVG.

**Usage:** EntityCard foot row.

### 8.4 SourceTime

Tiny source-icon + relative-time pair. The "from where, when" microcopy.

```html
<div class="flex items-center gap-1.5 text-zinc-400">
  <svg class="h-3 w-3.5" /* Gmail envelope | Slack bolt | Linear circle | HubSpot disc | Zoom camera */></svg>
  <span class="text-[11px] text-zinc-500">2h ago</span>
</div>
```

**Tokens consumed:** `zinc.400` (icon), `zinc.500` (text), `text.micro`.

**States:** static. For empty state (no recent exhaust), render `<span>—</span>` only, no icon.

**Accessibility:** icon decorative; source name available via `aria-label="Gmail, 2 hours ago"` on the wrapper.

**Usage:** EntityCard foot row; activity feed items; potentially decision threads.

### 8.5 OwnerRow

Small avatar (initials-circle or photo) + name + role.

```html
<div class="flex items-center gap-2">
  <div class="h-4 w-4 bg-zinc-100 rounded-full flex items-center justify-center shrink-0">
    <span class="text-[9px] font-semibold text-zinc-600 block leading-none">MC</span>
  </div>
  <span class="font-medium text-zinc-800">Maya Chen <span class="text-zinc-400 font-normal mx-0.5">·</span> <span class="text-zinc-500 font-normal">GM</span></span>
</div>
```

**Tokens consumed:** `zinc.100` (avatar bg), `zinc.600` (initials), `zinc.800` (name), `zinc.500` (role), `radius.full`.

**Variants:**
- **micro** (h-4 w-4) — card foot row.
- **default** (h-8 w-8) — header band user avatar.
- **photo variant** — replace initials span with `<img>` (used only in header avatar for v1).

**Accessibility:** when photo variant, `alt="<name> profile picture"`. Initials variant should also have `aria-label="<name>"`.

**Usage:** EntityCard foot, activity feed items (smaller variant), entity detail header (larger variant).

### 8.6 FilterSegmented

Horizontal segmented control for the filter row.

```html
<div class="flex items-center p-0.5 bg-ui-hover rounded-md ring-1 ring-inset ring-ui-border">
  <button class="px-3.5 py-1.5 rounded bg-ui-surface text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-default transition-all">All</button>
  <button class="px-3.5 py-1.5 rounded text-zinc-500 hover:text-zinc-900 transition-colors">Active</button>
  <!-- ... -->
</div>
```

**Tokens consumed:** `ui.hover` (container bg), `ui.surface` (selected bg), `shadow.subtle`, `radius.default`, `radius.md`, `text.body`.

**States:**
- **selected** — white bg + zinc-900 fg + subtle shadow.
- **unselected** — transparent + zinc-500 fg, hover lifts to zinc-900.
- **disabled** — opacity-50, cursor-not-allowed (not used in v1).

**Accessibility:** `role="tablist"` on container, `role="tab"` + `aria-selected` on items; keyboard arrow navigation.

**Usage:** filter row in portfolio overview, risk feed, task assignment, decision routing, agent dispatch (status / state filters).

### 8.7 QuietDropdown

Inline dropdown trigger with chevron, no chrome/border by default.

```html
<button class="flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900 transition-colors">
  Owner
  <svg class="w-3.5 h-3.5 opacity-60"><!-- chevron-down --></svg>
</button>
```

**Tokens consumed:** `zinc.600` / `zinc.900`, `motion.transition.colors`.

**States:**
- **closed** (default) — as above.
- **open** — rotate chevron 180°, optionally `text-zinc-900`.
- **with-selection** — replace "Owner" with selected value; show small `(2)` count if multi-selected.

**Accessibility:** wired to shadcn/ui DropdownMenu underneath; this is the trigger styling only.

**Usage:** filter row dropdowns (Owner, Recency, etc.), composer secondary selectors.

### 8.8 SectionHeader

Small-caps title for right-rail sections + future grouped lists.

```html
<h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">Current state</h3>
```

**Tokens consumed:** `zinc.400`, `text.section`, `tracking-wider`.

**States:** static.

**Accessibility:** `<h3>` semantic level (appropriate beneath the `<h1>` page header).

**Usage:** right-rail sections, future modal sections, entity-detail tab content headers.

### 8.9 CountsList

Vertical label-value pairs with bottom-border separators, tabular numerics.

```html
<ul class="flex flex-col gap-0 text-[13.5px]">
  <li class="flex items-center justify-between py-2 border-b border-ui-border/60">
    <span class="text-zinc-600">Total entities</span>
    <span class="font-semibold text-zinc-900 tabular-nums">12</span>
  </li>
  <!-- repeat; final <li> drops the border-b -->
</ul>
```

**Tokens consumed:** `text.body`, `text.numeric`, `zinc.600`, `zinc.900`, `ui.border/60`.

**States:** static (clickable variant deferred).

**Accessibility:** semantic `<ul>` / `<li>`; consider `<dl>` if label-value is semantically a description list — TBD at B-block implementation.

**Usage:** right-rail "Current state", entity detail "Key dates", decision detail "Vote totals" (future).

### 8.10 ActivityFeedItem

Vertical stream of one-line events with time-ago beneath.

```html
<div class="flex flex-col gap-1">
  <p class="text-zinc-800">
    <span class="font-medium text-zinc-900">Maya</span> routed risk
    <span class="mx-0.5 text-zinc-400">→</span>
    portfolio committee
  </p>
  <span class="text-[11px] text-zinc-400 font-medium tracking-wide">18m ago</span>
</div>
```

**Tokens consumed:** `text.body-quiet`, `text.micro`, `zinc.800` (body), `zinc.900` (bold inline noun), `zinc.400` (meta + arrow).

**Variants:** semantic-tinted nouns when relevant (e.g., risk-surfaced events highlight the entity name in red-700/90; stalled-entity events in amber-700/90). Use sparingly — only when the noun's status is the point.

**Accessibility:** `<time datetime="...">` for time-ago at implementation; `<p>` for the body text.

**Usage:** right-rail "Recent activity", entity detail "Recent activity", decision thread inline events.

### 8.11 ExhaustSnippet

Italic single-line quote with optional source/time meta. Used inline in cards (8.1) but also as a standalone primitive when surfaced in modals (entity detail "Recent exhaust" tab).

```html
<p class="text-[13px] leading-relaxed text-zinc-600 italic exhaust-quote line-clamp-3">
  "We're behind on the EBITDA target for Q3, the integration synergies haven't landed yet"
</p>
```

Note `exhaust-quote { font-variant-numeric: tabular-nums }` is a tiny custom CSS rule — formalizes numeric content within prose.

**Tokens consumed:** `text.quote`, `zinc.600`, custom `exhaust-quote` class.

**Variants:**
- **standard** — as above.
- **empty** — render `(no activity in <N> days)` in zinc-400 instead of zinc-600, drop italic.
- **expanded** (no `line-clamp-3`) — for entity detail modal where full text is wanted.

**Accessibility:** wrap in `<blockquote>` semantically when standalone; inside cards, `<p>` is fine.

**Usage:** EntityCard, entity detail exhaust tab, risk source-evidence expansion, future decision-thread context preamble.

### 8.12 HeaderBand

Page header with title + subtitle + user avatar, slim, with bottom border separator.

```html
<header class="flex items-center justify-between pb-6 border-b border-ui-border">
  <div class="flex flex-col gap-1.5 cursor-default">
    <h1 class="text-[22px] font-semibold tracking-tight text-zinc-900 leading-none">Portfolio</h1>
    <p class="text-[13px] font-medium text-zinc-500">12 entities <span class="mx-1.5 opacity-50">·</span> synced 4 minutes ago from Slack, Gmail, HubSpot, Linear</p>
  </div>
  <div class="flex items-center gap-3">
    <!-- OwnerRow (8.5) default variant -->
  </div>
</header>
```

**Tokens consumed:** `text.h1`, `text.subtitle`, `ui.border`.

**States:** static.

**Accessibility:** semantic `<header>` + `<h1>`. Subtitle uses `<p>` (not part of heading).

**Usage:** every scene's top band. Title text varies per scene (Portfolio / Risks / Tasks / Decisions / etc.).

---

## 9. Responsive

| Breakpoint | Width | Behavior |
|---|---|---|
| `default` | < 768px | Not designed. Demo prototype is desktop-primary; if a presenter accidentally opens on a mobile device, layout will degrade but is not supported. |
| `md` | 768px+ | Two-column entity grid; aside collapses below main as a horizontal section with `border-t`. |
| `xl` | 1280px+ | Two-column main/aside split (72/28). Three-column entity grid kicks in at `2xl` (1536px+). |
| `2xl` | 1536px+ | Three-column entity grid (`grid-cols-3`). Max container width. |

**Primary target:** 1280–1920px desktop. Presenter laptops + Zoom screen-share.

**Aside behavior:** the right rail is `sticky top-[calc(theme(spacing.8)+72px)]` so it stays visible as the entity grid scrolls. On narrow viewports, aside drops below main.

---

## 10. Open polish items (deferred from v7)

Tracked here so v9 page generation + B-block implementation pick them up:

- **Cascade entry animation** — currently fires on initial render of the entity grid. Founder approval at v7 didn't explicitly want it; not in brief. Decide at v9: keep / soften (drop 50ms→30ms) / remove.
- **Vendor Satoshi locally** — direction.html uses Fontshare CDN. Production should `@fontsource/satoshi` or self-host. v8 wave (B-block).
- **Replace Tailwind CDN script** — direction.html uses `cdn.tailwindcss.com` for staging. B-block bootstrap wave switches to proper Tailwind 4 build + `tailwind.config.ts`.
- **Header avatar — initials vs photo** — direction.html uses Unsplash placeholder for Maya's photo. For consistency with card-foot avatars (initials), and to avoid demo state where prospect sees a placeholder face, switch to initials variant. v9 polish.
- **Stalled-card de-emphasis** — currently `opacity-80`. Verify legibility on projected screens at v9.
- **Search icon non-functional in v1** — present in header but doesn't open a search field. Either wire to shadcn/ui Command + keybind, or hide until functional. v9 decision.

---

## 11. Exit-criteria check (v8)

- ✅ Every module in `module-list.md` § MVP has been classified: business-logic modules (config-loader, scene-router, mock-data-layer, data-schema, realism-policy, icp-classifier, scene-catalog) are NOT UI primitives — they consume primitives but don't define them.
- ✅ Project-specific UI primitives (EntityCard, StatusPill, TrajectoryBadge, SourceTime, OwnerRow, FilterSegmented, QuietDropdown, SectionHeader, CountsList, ActivityFeedItem, ExhaustSnippet, HeaderBand) — 12 primitives — each has visual anatomy + tokens + states + a11y + usage notes.
- ✅ Every primitive has ≥1 state documented (most have multiple; static primitives explicitly noted as static).
- ✅ Standard shadcn/ui primitives (Button / Input / Select / Dialog / Tabs / DropdownMenu / Tooltip / Avatar / Popover) cited by reference, consumed not re-designed.
- ✅ Token references resolve consistently (no orphan tokens; no unreferenced primitives).
