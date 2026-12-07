
import { z } from "zod";

// ==================== MONEY VALIDATION ====================

const moneySchema = z.string().regex(

    /^\d{1,10}(\.\d{1,2})?$/,

    "Invalid monetary amount"

);

// ==================== INVOICE ITEMS ====================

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

// ==================== COMMON INVOICE FIELDS ====================

const commonInvoiceFields = {

    billingCountry:
        z.enum(["US", "CA"]),

    currency:
        z.enum(["USD", "CAD"]),

    items: z.array(invoiceItemSchema)
        .min(1)
        .max(50),

    taxAmount:
        moneySchema.default("0"),

    discount:
        moneySchema.default("0"),

    technicalIssue: z.string()
        .trim()
        .min(3)
        .max(5000)
        .optional(),

    resolutionSummary: z.string()
        .trim()
        .min(5)
        .max(10000)
        .optional(),

    durationValue: z.number()
        .int()
        .min(1)
        .max(10000)
        .optional(),

    durationUnit: z.enum([

        "MINUTES",

        "HOURS",

        "DAYS",

        "MONTHS"

    ]).optional(),

    notes: z.string()
        .trim()
        .max(5000)
        .optional(),

    paymentValidityMinutes: z.number()
        .int()
        .min(1)
        .max(43200)
        .default(43200)

};

// ==================== COMMON VALIDATION ====================

function validateInvoiceFields(data, ctx) {

    const expectedCurrency =

        data.billingCountry === "US"

            ? "USD"

            : "CAD";

    if (data.currency !== expectedCurrency) {

        ctx.addIssue({

            code: "custom",

            path: ["currency"],

            message:
                `Expected currency: ${expectedCurrency}`

        });

    }

    // Service duration value and unit
    // must be supplied together.

    if (

        (data.durationValue !== undefined) !==

        (data.durationUnit !== undefined)

    ) {

        ctx.addIssue({

            code: "custom",

            path: ["durationValue"],

            message:
                "Service duration value and unit must be provided together"

        });

    }

}

// ==================== SESSION INVOICE ====================

export const createInvoiceSchema = z.object({

    supportSessionId:
        z.string().uuid(),

    ...commonInvoiceFields

})
    .strict()
    .superRefine(validateInvoiceFields);

// ==================== STANDALONE INVOICE ====================

export const createStandaloneInvoiceSchema = z.object({

    customerId:
        z.string().uuid(),

    serviceDiagnosis: z.string()
        .trim()
        .min(5)
        .max(10000)
        .optional(),

    ...commonInvoiceFields

})
    .strict()
    .superRefine((data, ctx) => {

        validateInvoiceFields(data, ctx);

        if (

            !data.serviceDiagnosis &&

            !data.resolutionSummary

        ) {

            ctx.addIssue({

                code: "custom",

                path: ["serviceDiagnosis"],

                message:
                    "Technical diagnosis or resolution summary is required"

            });

        }

    });

// ==================== PUBLISH INVOICE ====================

export const publishInvoiceSchema = z.object({

    expiresIn: z.object({

        value: z.number()
            .int()
            .min(1)
            .max(43200),

        unit: z.enum([

            "MINUTES",

            "HOURS",

            "DAYS",

            "MONTHS"

        ])

    })
        .strict()
        .optional()

}).strict().superRefine((data, ctx) => {

    if (!data.expiresIn) {
        return;
    }

    const multipliers = {

        MINUTES: 1,

        HOURS: 60,

        DAYS: 1440,

        MONTHS: 43200

    };

    const minutes =

        data.expiresIn.value *

        multipliers[data.expiresIn.unit];

    if (

        minutes < 1 ||

        minutes > 43200

    ) {

        ctx.addIssue({

            code: "custom",

            path: ["expiresIn"],

            message:
                "Payment link validity must be between 1 minute and 30 days"

        });

    }

});
