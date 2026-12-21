import { z } from "zod";

export const caseCreateSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  clientId: z.string().uuid().optional().or(z.literal("")),
  reference: z.string().trim().min(2).max(80),
  courtCaseNumber: z.string().trim().max(80).optional().or(z.literal("")),
  caseType: z.string().trim().min(2).max(120),
  courtName: z.string().trim().max(160).optional().or(z.literal("")),
  status: z.enum(["open", "pending", "closed", "archived"]),
  openedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export const caseUpdateSchema = caseCreateSchema.extend({
  id: z.string().uuid(),
  closedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export const caseEventCreateSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  caseId: z.string().uuid(),
  eventType: z.enum(["hearing", "filing", "judgment", "procedure", "other"]),
  title: z.string().trim().min(2).max(200),
  eventDate: z.string().min(1),
  courtRoom: z.string().trim().max(120).optional().or(z.literal("")),
  outcome: z.string().trim().max(500).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});
