import { z } from "zod";

export const clientCreateSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  clientType: z.enum(["individual", "company"]),
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  nationalIdOrRc: z.string().trim().max(60).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const clientUpdateSchema = clientCreateSchema.extend({
  id: z.string().uuid(),
});

export const clientArchiveSchema = z.object({
  id: z.string().uuid(),
  locale: z.enum(["ar", "fr"]),
  status: z.enum(["active", "archived"]),
});
