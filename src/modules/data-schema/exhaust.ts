import { z } from "zod";

/**
 * Exhaust — the existing activity artifacts a company already produces.
 * Sponge's read side synthesizes a live cross-entity picture from these streams:
 * calls, chats, email, CRM events, docs, and tracker activity.
 * Each artifact is linked to one or more entities by entityId.
 *
 * __schemaVersion 2 additions (additive, non-breaking):
 *   - sourceApp: optional enum — the vendor/brand identity of the source tool
 *     (e.g., "gmail", "slack"). Added alongside the existing `source` channel
 *     field (call/chat/email/crm/doc/tracker) because they are categorically
 *     different axes:
 *       source  = channel category (how the artifact was produced)
 *       sourceApp = vendor brand (which tool produced it, per §8.4 icon set)
 *     Callers may derive sourceApp from source using sourceChannelToApp, or
 *     override it when a specific app is known (e.g., a "chat" from Teams vs Slack).
 */
export const ExhaustSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  entityId: z.string().uuid(),
  /**
   * Channel category — the structural axis (how the artifact was produced).
   * This is the domain-canonical source field used for filtering, grouping,
   * and pipeline routing.
   */
  source: z.enum(["call", "chat", "email", "crm", "doc", "tracker"]),
  /**
   * Vendor/brand app identity — the visual axis (which tool produced it).
   * Used by SourceTime (§8.4) to render the correct brand icon.
   * Optional: consumers that only care about channel category can ignore it.
   * Derive with sourceChannelToApp(source) when not explicitly known.
   * Added at __schemaVersion 2.
   */
  sourceApp: z.enum(["gmail", "slack", "linear", "hubspot", "zoom", "other"]).optional(),
  title: z.string().min(1),
  summary: z.string(),
  participants: z.array(z.string()),
  timestamp: z.string().datetime(),
  url: z.string().url().optional(),
  sentiment: z.enum(["positive", "neutral", "negative"]).optional(),
  tags: z.array(z.string()),
});

export type Exhaust = z.infer<typeof ExhaustSchema>;

/**
 * sourceChannelToApp — canonical channel↔vendor mapping.
 *
 * Maps the domain-canonical `source` channel enum to the default vendor app
 * enum used by SourceTime (§8.4) for icon rendering.
 *
 * Rule (user-advocate, BOARD V-2 binding condition #3):
 *   email   → gmail    (default email client in demo context)
 *   chat    → slack    (default chat platform in demo context)
 *   tracker → linear   (default tracker in demo context)
 *   crm     → hubspot  (default CRM in demo context)
 *   call    → zoom     (default call platform in demo context)
 *   doc     → other    (no single dominant vendor; use generic icon)
 *
 * This is a DEFAULT mapping — callers that know the specific app (e.g., a
 * "chat" from Microsoft Teams) should pass sourceApp directly on the Exhaust
 * object rather than relying on this map.
 *
 * Usage:
 *   const app = exhaust.sourceApp ?? sourceChannelToApp[exhaust.source];
 *   // pass `app` to SourceTime for icon selection
 */
export const sourceChannelToApp: Record<Exhaust["source"], NonNullable<Exhaust["sourceApp"]>> = {
  email: "gmail",
  chat: "slack",
  tracker: "linear",
  crm: "hubspot",
  call: "zoom",
  doc: "other",
};
