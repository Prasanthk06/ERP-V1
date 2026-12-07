
import { z } from "zod";

// ==================== CUSTOMER INTAKE ====================

export const createGuestSchema = z.object({

    name: z.string()
        .trim()
        .min(2)
        .max(100),

    email: z.string()
        .trim()
        .max(254)
        .email()
        .transform(value => value.toLowerCase()),

    phone: z.string()
        .trim()
        .regex(
            /^\+1[2-9]\d{2}[2-9]\d{6}$/,
            "Enter a valid North American phone number with +1"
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
