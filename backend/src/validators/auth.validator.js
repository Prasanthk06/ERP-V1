
import { z } from "zod";

// ==================== EMAIL VALIDATION ====================

const emailSchema = z.string()
    .trim()
    .max(254)
    .email()
    .transform(value => value.toLowerCase());

// ==================== PASSWORD VALIDATION ====================

const passwordSchema = z.string()
    .min(1)
    .max(72)
    .refine(
        value => Buffer.byteLength(value, "utf8") <= 72,
        "Password exceeds bcrypt byte limit"
    )
    .refine(
        value => !value.includes("\0"),
        "Invalid password"
    );

// ==================== REGISTER ====================

export const registerSchema = z.object({

    name: z.string()
        .trim()
        .min(2)
        .max(100),

    email: emailSchema,

    password: passwordSchema.refine(
        value => value.length >= 15,
        "Password must contain at least 15 characters"
    ),

    phone: z.string()
        .trim()
        .max(20)
        .optional(),

    company: z.string()
        .trim()
        .max(150)
        .optional()

}).strict();

// ==================== LOGIN ====================

export const loginSchema = z.object({

    email: emailSchema,

    password: passwordSchema

}).strict();
