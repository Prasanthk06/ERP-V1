import { z } from "zod";

export const diagnosisSchema = z.object({

    diagnosis: z.string()
        .trim()
        .min(5)
        .max(10000)

}).strict();