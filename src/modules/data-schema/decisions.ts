import { z } from "zod";

/**
 * Decisions — discrete choices made about an entity, recorded with context
 * so the operating team has a traceable rationale thread.
 * Decisions may spawn tasks and are referenced in lineage edges.
 * "Decisions threads" is a UI sub-shape of this domain — not a 9th domain.
 */
export const DecisionsSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  entityId: z.string().uuid(),
  title: z.string().min(1),
  rationale: z.string(),
  outcome: z.enum(["approved", "rejected", "deferred", "superseded"]),
  madeBy: z.string().uuid(),
  madeAt: z.string().datetime(),
  relatedTaskIds: z.array(z.string().uuid()),
  relatedRiskIds: z.array(z.string().uuid()),
  threadEntries: z.array(
    z.object({
      id: z.string().uuid(),
      authorId: z.string().uuid(),
      body: z.string(),
      postedAt: z.string().datetime(),
    }),
  ),
});

export type Decisions = z.infer<typeof DecisionsSchema>;
