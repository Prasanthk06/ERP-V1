import { z } from "zod";

export const diagnosisSchema = z.object({

    diagnosis: z.string()
        .trim()
        .min(5)
        .max(10000)

}).strict();

export const editSupportCaseSchema = z.object({
    customerName: z.string().trim().min(2).max(120).optional(),
    customerEmail: z.string().trim().email().max(254).optional(),
    customerPhone: z.string().trim().min(7).max(25).optional(),
    issue: z.string().trim().min(3).max(5000).optional(),
    diagnosis: z.string().trim().min(3).max(10000).optional(),
}).strict();