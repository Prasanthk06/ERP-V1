
import { z } from "zod";

// ==================== TECHNICAL DIAGNOSIS ====================

export const diagnosisSchema = z.object({

    diagnosis: z.string()
        .trim()
        .min(5, "Diagnosis must contain at least 5 characters")
        .max(10000)

}).strict();

// ==================== CUSTOMER AND SUPPORT CASE EDITING ====================

export const editSupportCaseSchema = z.object({

    customerName: z.string()
        .trim()
        .min(2)
        .max(120)
        .optional(),

    customerEmail: z.string()
        .trim()
        .email()
        .max(254)
        .transform(value => value.toLowerCase())
        .optional(),

    customerPhone: z.string()
        .trim()
        .min(7)
        .max(25)
        .optional(),

    issue: z.string()
        .trim()
        .min(3)
        .max(5000)
        .optional(),

    diagnosis: z.string()
        .trim()
        .min(5)
        .max(10000)
        .optional()

}).strict().refine(

    data => Object.keys(data).length > 0,

    "At least one field must be provided"

);
