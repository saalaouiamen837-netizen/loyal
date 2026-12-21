import { z } from "zod";

export const taskCreateSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  caseId: z.string().uuid().optional().or(z.literal("")),
  clientId: z.string().uuid().optional().or(z.literal("")),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z.enum(["todo", "in_progress", "done", "cancelled"]),
  dueAt: z.string().optional().or(z.literal("")),
});

export const taskStatusSchema = z.object({
  id: z.string().uuid(),
  locale: z.enum(["ar", "fr"]),
  status: z.enum(["todo", "in_progress", "done", "cancelled"]),
});
