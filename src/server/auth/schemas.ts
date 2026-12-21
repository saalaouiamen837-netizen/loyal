import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
  locale: z.enum(["ar", "fr"]),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  barRegistrationNumber: z.string().trim().max(60).optional(),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  locale: z.enum(["ar", "fr"]),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
  locale: z.enum(["ar", "fr"]),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(128),
  locale: z.enum(["ar", "fr"]),
});
