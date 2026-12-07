
import express from "express";
import rateLimit from "express-rate-limit";

import {

    createInvoice,

    getInvoiceById,

    publishInvoice,

    getPublicInvoice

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
    publishInvoiceSchema

} from "../validators/invoice.validator.js";

const router = express.Router();

// ==================== PAYMENT RATE LIMIT ====================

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

// ==================== CUSTOMER PUBLIC INVOICE ====================

router.get(

    "/public/:token",

    getPublicInvoice

);

// ==================== PAYPAL WALLET CHECKOUT ====================

router.post(

    "/public/:token/paypal/create",

    paymentLimiter,

    createInvoicePayment

);

router.post(

    "/public/:token/paypal/capture",

    paymentLimiter,

    captureInvoicePayment

);

// ==================== ADVANCED CARD CHECKOUT ====================

router.post(

    "/public/:token/card/client-token",

    paymentLimiter,

    getInvoiceCardClientToken

);

router.post(

    "/public/:token/card/create",

    paymentLimiter,

    createInvoiceCardPayment

);

router.post(

    "/public/:token/card/capture",

    paymentLimiter,

    captureInvoiceCardPayment

);

// ==================== EMPLOYEE AUTHENTICATION ====================

router.use(

    authenticate,

    authorize(
        "AGENT",
        "SUPER_TECHNICIAN",
        "ADMIN"
    )

);

// ==================== CREATE INVOICE ====================

router.post(

    "/",

    validate(createInvoiceSchema),

    createInvoice

);

// ==================== GET INVOICE DETAILS ====================

router.get(

    "/:id",

    getInvoiceById

);

// ==================== PUBLISH INVOICE ====================

router.post(

    "/:id/publish",

    validate(publishInvoiceSchema),
    publishInvoice

);

export default router;
