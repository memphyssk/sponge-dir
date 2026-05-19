import { z } from "zod";

/**
 * Lineage — directed edges that capture causal / provenance relationships
 * between entities and artifacts across the portfolio.
 * A lineage edge says "X caused / produced / depends on Y."
 * Cross-domain references use ids only — no embedded objects (keeps modules acyclic).
 */
export const LineageSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  fromEntityId: z.string().uuid(),
  toEntityId: z.string().uuid().optional(),
  relationshipType: z.enum(["spawned", "depends-on", "supersedes", "derived-from", "blocked-by"]),
  sourceArtifactKind: z.enum(["entity", "exhaust", "task", "decision"]),
  sourceArtifactId: z.string().uuid(),
  description: z.string().optional(),
  createdAt: z.string().datetime(),
});

export type Lineage = z.infer<typeof LineageSchema>;
