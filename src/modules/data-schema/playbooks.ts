import { z } from "zod";

/**
 * Playbooks — named, reusable process templates that define ordered steps
 * for handling recurring entity situations (e.g., "new-deal onboarding",
 * "stall recovery", "board-reporting"). Sponge's operating layer instantiates
 * a playbook against an entity to create a structured set of tasks.
 */
export const PlaybooksSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string(),
  applicableEntityTypes: z.array(
    z.enum(["deal", "portfolio-company", "project", "account", "other"]),
  ),
  steps: z.array(
    z.object({
      order: z.number().int().nonnegative(),
      title: z.string().min(1),
      description: z.string(),
      ownerRole: z.string(),
      estimatedDays: z.number().int().positive().optional(),
    }),
  ),
  tags: z.array(z.string()),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Playbooks = z.infer<typeof PlaybooksSchema>;
