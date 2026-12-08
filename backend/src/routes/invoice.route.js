import express from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import ApiError from "../utils/ApiError.js";

import {
    createInvoice,
    createStandaloneInvoice,
    getInvoiceById,
    getCustomerInvoices,
    publishInvoice,
    getPublicInvoice,

    // Invoice renewal
    getRenewalStatus,
    requestRenewal,
    reissueInvoice,
    createReplacementDraft

} from "../controllers/invoice.controller.js";

import {
    createInvoicePayment,
    captureInvoicePayment,
    getInvoiceCardClientToken,
    createInvoiceCardPayment,
    captureInvoiceCardPayment
} from "../controllers/invoice-payment.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    createInvoiceSchema,
    createStandaloneInvoiceSchema,
    publishInvoiceSchema
} from "../validators/invoice.validator.js";

const router = express.Router();

// ==================== SECURITY HEADERS ====================

router.use((req, res, next) => {

    res.set("Cache-Control", "no-store");

    res.set("Referrer-Policy", "no-referrer");

    return next();

});

// ==================== TOKEN VALIDATION ====================

function validateInvoiceToken(req, res, next) {

    const { token } = req.params;

    if (

        typeof token !== "string" ||

        !/^[a-f0-9]{64}$/.test(token)

    ) {

        return next(

            new ApiError(
                404,
                "Invoice not found"
            )

        );

    }

    return next();

}

// ==================== UUID VALIDATION ====================

function validateUuid(parameter) {

    return (req, res, next) => {

        const result = z.string()
            .uuid()
            .safeParse(req.params[parameter]);

        if (!result.success) {

            return next(

                new ApiError(
                    400,
                    `Invalid ${parameter}`
                )

            );

        }

        return next();

    };

}

// ==================== RATE LIMITING ====================

const publicInvoiceLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 60,

    standardHeaders: true,

    legacyHeaders: false,

    message: {

        success: false,

        message:
            "Too many invoice requests"

    }

});

const paymentLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 15,

    standardHeaders: true,

    legacyHeaders: false,

    message: {

        success: false,

        message:
            "Too many payment requests. Please retry later."

    }

});

const invoiceCreationLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 30,

    standardHeaders: true,

    legacyHeaders: false,

    message: {

        success: false,

        message:
            "Too many invoice creation requests"

    }

});

// ==================== RENEWAL REQUEST LIMITER ====================

const renewalRequestLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: true,

    legacyHeaders: false,

    message: {

        success: false,

        message:
            "Too many invoice renewal requests. Please retry later."

    }

});

// ==================== STAFF REISSUE LIMITER ====================

const reissueInvoiceLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {

        success: false,

        message:
            "Too many replacement invoice requests"

    }

});

// ==================== PUBLIC INVOICE ====================

router.get(

    "/public/:token",

    publicInvoiceLimiter,

    validateInvoiceToken,

    getPublicInvoice

);

// ==================== CHECK EXPIRED INVOICE ====================

router.get(

    "/public/:token/renewal-status",

    publicInvoiceLimiter,

    validateInvoiceToken,

    getRenewalStatus

);

// ==================== REQUEST NEW INVOICE ====================

router.post(

    "/public/:token/request-renewal",

    renewalRequestLimiter,

    validateInvoiceToken,

    validate(z.object({}).strict()),

    requestRenewal

);

// ==================== PAYPAL WALLET ====================

router.post(

    "/public/:token/paypal/create",

    paymentLimiter,

    validateInvoiceToken,

    createInvoicePayment

);

router.post(

    "/public/:token/paypal/capture",

    paymentLimiter,

    validateInvoiceToken,

    captureInvoicePayment

);

// ==================== ADVANCED CARD CHECKOUT ====================

router.post(

    "/public/:token/card/client-token",

    paymentLimiter,

    validateInvoiceToken,

    getInvoiceCardClientToken

);

router.post(

    "/public/:token/card/create",

    paymentLimiter,

    validateInvoiceToken,

    createInvoiceCardPayment

);

router.post(

    "/public/:token/card/capture",

    paymentLimiter,

    validateInvoiceToken,

    captureInvoiceCardPayment

);

// ==================== STAFF AUTHENTICATION ====================

router.use(

    authenticate,

    authorize(

        "ADMIN",

        "AGENT",

        "SUPER_TECHNICIAN"

    )

);

// ==================== SESSION INVOICE ====================

router.post(

    "/",

    invoiceCreationLimiter,

    validate(createInvoiceSchema),

    createInvoice

);

// ==================== STANDALONE INVOICE ====================

router.post(

    "/standalone",

    invoiceCreationLimiter,

    validate(createStandaloneInvoiceSchema),

    createStandaloneInvoice

);

// ==================== CUSTOMER INVOICE HISTORY ====================

router.get(

    "/customer/:customerId",

    validateUuid("customerId"),

    getCustomerInvoices

);

// ==================== GET INVOICE ====================

router.get(

    "/:id",

    validateUuid("id"),

    getInvoiceById

);

// ==================== PUBLISH INVOICE ====================

router.post(

    "/:id/publish",

    validateUuid("id"),

    (req, res, next) => {

        req.body ??= {};

        return next();

    },

    validate(publishInvoiceSchema),

    publishInvoice

);

// ==================== REISSUE EXPIRED INVOICE ====================

router.post(

    "/:id/reissue",

    reissueInvoiceLimiter,

    validateUuid("id"),

    (req, res, next) => {

        req.body ??= {};

        return next();

    },

    validate(publishInvoiceSchema),

    reissueInvoice

);

// ==================== CREATE REPLACEMENT DRAFT ====================

router.post(

    "/:id/replacement-draft",

    reissueInvoiceLimiter,

    validateUuid("id"),

    (req, res, next) => {

        req.body ??= {};

        return next();

    },

    validate(z.object({}).strict()),

    createReplacementDraft

);

export default router;