import { z } from "zod";

export const createServiceSchema = z.object({

    name: z.string().trim().min(2).max(150),

    slug: z.string()
        .trim()
        .min(2)
        .max(150)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

    description: z.string().trim().min(10).max(5000),

    category: z.enum([
        "PRINTER",
        "SERVER",
        "WIFI"
    ]),

    price: z.string()
        .regex(/^\d{1,10}(\.\d{1,2})?$/)
        .refine(
            value => Number(value) > 0,
            "Price must be greater than zero"
        ),

    currency: z.enum([
        "USD",
        "EUR",
        "GBP"
    ]).default("USD"),

    specifications: z.record(
        z.string(),
        z.string().max(1000)
    ).optional(),

    active: z.boolean().default(true)

}).strict();


export const updateServiceSchema = createServiceSchema
    .partial()
    .extend({

        currency: z.enum([
            "USD",
            "EUR",
            "GBP"
        ]).optional(),

        active: z.boolean().optional()

    })
    .refine(
        data => Object.keys(data).length > 0,
        "At least one field is required"
    );