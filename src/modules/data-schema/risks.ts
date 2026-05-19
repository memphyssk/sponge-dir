import { z } from "zod";

/**
 * Risks — signals surfaced from entity state and exhaust that indicate
 * something may go wrong. Sponge synthesizes these across the portfolio
 * so the operating team sees cross-entity seams before they become crises.
 */
export const RisksSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  entityId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string(),
  severity: z.enum(["critical", "high", "medium", "low"]),
  status: z.enum(["open", "mitigated", "accepted", "resolved"]),
  detectedAt: z.string().datetime(),
  resolvedAt: z.string().datetime().optional(),
  sourceExhaustIds: z.array(z.string().uuid()),
  mitigationNotes: z.string().optional(),
});

export type Risks = z.infer<typeof RisksSchema>;
