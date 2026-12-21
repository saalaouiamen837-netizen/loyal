import { z } from "zod";

export const noteCreateSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  clientId: z.string().uuid().optional().or(z.literal("")),
  caseId: z.string().uuid().optional().or(z.literal("")),
  content: z.string().trim().min(2).max(5000),
});

export const noteUpdateSchema = noteCreateSchema.extend({
  id: z.string().uuid(),
});
