
import { z } from "zod";

export const publishInvoiceSchema = z.object({
    expiresIn: z.object({
        value: z.number().int().min(1).max(365),
        unit: z.enum(["MINUTES", "HOURS", "DAYS", "MONTHS"]),
    }).strict().optional(),
}).strict().default({});

const moneySchema = z.string().regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Invalid monetary amount"
);

// ==================== INVOICE ITEM ====================

const invoiceItemSchema = z.object({

    description: z.string()
        .trim()
        .min(3)
        .max(500),

    quantity: z.number()
        .int()
        .min(1)
        .max(1000),

    unitPrice: moneySchema.refine(
        value => Number(value) > 0,
        "Unit price must be positive"
    )

}).strict();

// ==================== CREATE INVOICE ====================

export const createInvoiceSchema = z.object({

    supportSessionId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),

    billingCountry: z.enum(["US", "CA"]),

    currency: z.enum(["USD", "CAD"]),

    items: z.array(invoiceItemSchema)
        .min(1)
        .max(50),

    taxAmount: moneySchema.default("0"),

    discount: moneySchema.default("0"),

    technicalIssue: z.string().trim().max(5000).optional(),

    resolutionSummary: z.string().trim().max(10000).optional(),

    durationValue: z.number().int().min(1).max(365).optional(),

    durationUnit: z.enum(["HOURS", "DAYS", "MONTHS"]).optional(),

    notes: z.string()
        .trim()
        .max(5000)
        .optional()

}).strict().superRefine((data, ctx) => {

    if (Boolean(data.supportSessionId) === Boolean(data.customerId)) {
        ctx.addIssue({ code: "custom", path: ["customerId"], message: "Select one support case or customer" });
    }

    if ((data.durationValue === undefined) !== (data.durationUnit === undefined)) {
        ctx.addIssue({
            code: "custom",
            path: [data.durationValue === undefined ? "durationValue" : "durationUnit"],
            message: "Enter a duration count and unit together",
        });
    }

    const expectedCurrency =
        data.billingCountry === "US"
            ? "USD"
            : "CAD";

    if (data.currency !== expectedCurrency) {

        ctx.addIssue({
            code: "custom",
            path: ["currency"],
            message: `Expected currency: ${expectedCurrency}`
        });

    }

});
