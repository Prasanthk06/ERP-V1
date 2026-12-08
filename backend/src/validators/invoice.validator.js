import { z } from "zod";

// ==================== CONSTANTS ====================

const MAX_PAYMENT_VALIDITY_MINUTES = 43200;

const moneyRegex = /^\d{1,10}(\.\d{1,2})?$/;

// ==================== MONEY VALIDATION ====================

const moneySchema = z.string()

    .trim()

    .regex(

        moneyRegex,

        "Enter a valid monetary amount with up to two decimal places"

    );

// ==================== INVOICE ITEM ====================

const invoiceItemSchema = z.object({

    description: z.string()

        .trim()

        .min(3, "Service description is required")

        .max(500),

    quantity: z.number()

        .int()

        .min(1)

        .max(1000),

    unitPrice: moneySchema

}).strict();

// ==================== BILLING COUNTRY ====================

const billingCountrySchema = z.enum([

    "US",

    "CA"

]);

// ==================== CURRENCY ====================

const currencySchema = z.enum([

    "USD",

    "CAD"

]);

// ==================== SERVICE DURATION ====================

const serviceDurationUnitSchema = z.enum([

    "MINUTES",

    "HOURS",

    "DAYS",

    "MONTHS"

]);

// ==================== PAYMENT VALIDITY ====================

const paymentValiditySchema = z.number()

    .int()

    .min(

        1,

        "Payment validity must be at least one minute"

    )

    .max(

        MAX_PAYMENT_VALIDITY_MINUTES,

        "Payment validity cannot exceed 30 days"

    );

// ==================== COMMON INVOICE FIELDS ====================

const commonInvoiceFields = {

    billingCountry: billingCountrySchema,

    currency: currencySchema,

    items: z.array(invoiceItemSchema)

        .min(1, "At least one invoice item is required")

        .max(100),

    taxAmount: moneySchema.default("0"),

    discount: moneySchema.default("0"),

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

    durationUnit: serviceDurationUnitSchema.optional(),

    notes: z.string()

        .trim()

        .max(5000)

        .optional(),

    // Drafts can retain an optional validity value.
    // Publication requires an explicit staff selection.

    paymentValidityMinutes: paymentValiditySchema.optional()

};

// ==================== COMMON VALIDATION ====================

function validateCommonInvoice(data, ctx) {

    // United States invoices must use USD.

    if (

        data.billingCountry === "US" &&

        data.currency !== "USD"

    ) {

        ctx.addIssue({

            code: z.ZodIssueCode.custom,

            path: ["currency"],

            message:
                "United States invoices must use USD"

        });

    }

    // Canadian invoices must use CAD.

    if (

        data.billingCountry === "CA" &&

        data.currency !== "CAD"

    ) {

        ctx.addIssue({

            code: z.ZodIssueCode.custom,

            path: ["currency"],

            message:
                "Canadian invoices must use CAD"

        });

    }

    // Service duration and its unit must be provided together.

    const hasDurationValue =

        data.durationValue !== undefined;

    const hasDurationUnit =

        data.durationUnit !== undefined;

    if (hasDurationValue !== hasDurationUnit) {

        ctx.addIssue({

            code: z.ZodIssueCode.custom,

            path: ["durationValue"],

            message:
                "Provide both service duration and duration unit"

        });

    }

}

// ==================== SUPPORT SESSION INVOICE ====================

export const createInvoiceSchema = z.object({

    supportSessionId: z.string()

        .uuid("Invalid support session ID"),

    ...commonInvoiceFields

}).strict().superRefine((data, ctx) => {

    validateCommonInvoice(data, ctx);

});

// ==================== STANDALONE INVOICE ====================

export const createStandaloneInvoiceSchema = z.object({

    customerId: z.string()

        .uuid("Invalid customer ID"),

    serviceDiagnosis: z.string()

        .trim()

        .min(5)

        .max(10000)

        .optional(),

    ...commonInvoiceFields

}).strict().superRefine((data, ctx) => {

    validateCommonInvoice(data, ctx);

    // Direct-call invoices require a recorded diagnosis.

    if (

        !data.serviceDiagnosis &&

        !data.resolutionSummary

    ) {

        ctx.addIssue({

            code: z.ZodIssueCode.custom,

            path: ["serviceDiagnosis"],

            message:
                "A technical diagnosis or resolution summary is required"

        });

    }

});

// ==================== PAYMENT EXPIRATION ====================

const paymentExpirySchema = z.object({

    value: z.number()

        .int("Payment validity must be a whole number")

        .min(1, "Select a payment validity greater than zero")

        .max(MAX_PAYMENT_VALIDITY_MINUTES),

    unit: z.enum([

        "MINUTES",

        "HOURS",

        "DAYS"

    ])

}).strict().superRefine((data, ctx) => {

    const unitMultipliers = {

        MINUTES: 1,

        HOURS: 60,

        DAYS: 1440

    };

    const totalMinutes =

        data.value * unitMultipliers[data.unit];

    if (

        !Number.isSafeInteger(totalMinutes) ||

        totalMinutes < 1 ||

        totalMinutes > MAX_PAYMENT_VALIDITY_MINUTES

    ) {

        ctx.addIssue({

            code: z.ZodIssueCode.custom,

            path: ["value"],

            message:
                "Payment validity must be between one minute and 30 days"

        });

    }

});

// ==================== PUBLISH / REISSUE INVOICE ====================

export const publishInvoiceSchema = z.object({

    // Mandatory for both publication and reissue.
    // No automatically selected expiration period.

    expiresIn: paymentExpirySchema

}).strict();