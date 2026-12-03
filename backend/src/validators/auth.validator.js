import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),

  email: z.string().trim().email()
    .transform((value) => value.toLowerCase()),

  password: z.string()
    .min(8)
    .max(72)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password exceeds bcrypt byte limit"
    ),

  phone: z.string().trim().max(20).optional(),

  company: z.string().trim().max(150).optional()
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().email()
    .transform((value) => value.toLowerCase()),

  password: z.string().min(1).max(72)
}).strict();