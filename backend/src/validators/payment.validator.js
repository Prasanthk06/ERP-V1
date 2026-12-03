import { z } from "zod";

export const checkoutSchema = z.object({
    orderId: z.string().trim().min(1).max(100)
}).strict();    