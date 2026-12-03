import { z } from "zod";

export const createOrderSchema = z.object({
    serviceId: z.string().trim().min(1).max(100)
}).strict();