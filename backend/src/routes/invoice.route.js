import express from "express";

import {
    createInvoice,
    getInvoiceById,
    publishInvoice,
    getPublicInvoice
} from "../controllers/invoice.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    createInvoiceSchema
} from "../validators/invoice.validator.js";

const router = express.Router();

// ==================== CUSTOMER PUBLIC INVOICE ====================

router.get(
    "/public/:token",
    getPublicInvoice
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