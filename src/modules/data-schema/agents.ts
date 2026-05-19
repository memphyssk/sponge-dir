import { z } from "zod";

/**
 * Agents — autonomous workers orchestrated by Sponge to monitor, surface,
 * and act on entity state. Agents watch exhaust streams, trigger tasks,
 * route decisions, and execute sub-processes without requiring manual dispatch.
 */
export const AgentsSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string(),
  role: z.enum([
    "monitor",
    "summarizer",
    "task-router",
    "decision-drafter",
    "risk-detector",
    "process-runner",
  ]),
  status: z.enum(["active", "paused", "error", "retired"]),
  watchedEntityIds: z.array(z.string().uuid()),
  lastRunAt: z.string().datetime().optional(),
  config: z.record(z.string(), z.unknown()),
  createdAt: z.string().datetime(),
});

export type Agents = z.infer<typeof AgentsSchema>;
