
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
    captureInvoicePayment
} from "../controllers/invoice-payment.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    createInvoiceSchema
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
        message: "Too many payment requests. Please retry later."
    }

});

// ==================== CUSTOMER PUBLIC INVOICE ====================

router.get(
    "/public/:token",
    getPublicInvoice
);

// ==================== PAYPAL CHECKOUT ====================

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

// ==================== EMPLOYEE AUTHENTICATION ====================

router.use(
    authenticate,
    authorize("AGENT", "SUPER_TECHNICIAN", "ADMIN")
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
    publishInvoice
);

export default router;
