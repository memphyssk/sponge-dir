import { z } from "zod";

/**
 * Tasks — the write side of Sponge: actionable work items orchestrated
 * across entities, agents, and processes in the portfolio.
 * Tasks are created from decisions or surfaced automatically by agents
 * monitoring entity state and exhaust streams.
 */
export const TasksSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  entityId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string(),
  status: z.enum(["todo", "in-progress", "blocked", "done", "cancelled"]),
  priority: z.enum(["critical", "high", "medium", "low"]),
  assigneeId: z.string().uuid().optional(),
  agentId: z.string().uuid().optional(),
  dueAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  tags: z.array(z.string()),
});

export type Tasks = z.infer<typeof TasksSchema>;
