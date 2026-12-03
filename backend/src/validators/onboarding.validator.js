import { z } from "zod";

// ==================== CUSTOMER INTAKE ====================

export const createGuestSchema = z.object({

    name: z.string()
        .trim()
        .min(2)
        .max(100),

    email: z.string()
        .trim()
        .email()
        .max(254)
        .transform(value => value.toLowerCase()),

    phone: z.string()
        .trim()
        .regex(
            /^\+[1-9]\d{7,14}$/,
            "Enter a valid international phone number"
        ),

    category: z.enum([
        "PRINTER",
        "SERVER",
        "WIFI"
    ]),

    issue: z.string()
        .trim()
        .min(5)
        .max(5000)

}).strict();

// ==================== SUPPORT MODE ====================

export const selectModeSchema = z.object({

    mode: z.enum([
        "VOICE",
        "SCREEN_SHARE",
        "REMOTE_ACCESS"
    ])

}).strict();