import { z } from "zod";

export const appointmentCreateSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  title: z.string().trim().min(2).max(200),
  appointmentType: z.enum(["hearing", "meeting", "consultation", "deadline"]),
  caseId: z.string().uuid().optional().or(z.literal("")),
  clientId: z.string().uuid().optional().or(z.literal("")),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  location: z.string().trim().max(200).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const appointmentUpdateSchema = appointmentCreateSchema.extend({
  id: z.string().uuid(),
});
