
import { z } from "zod";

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

    supportSessionId: z.string().uuid(),

    billingCountry: z.enum(["US", "CA"]),

    currency: z.enum(["USD", "CAD"]),

    items: z.array(invoiceItemSchema)
        .min(1)
        .max(50),

    taxAmount: moneySchema.default("0"),

    discount: moneySchema.default("0"),

    notes: z.string()
        .trim()
        .max(5000)
        .optional()

}).strict().superRefine((data, ctx) => {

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
