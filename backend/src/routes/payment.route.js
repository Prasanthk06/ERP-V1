import express from "express";

import {
    createCheckout,
    captureCheckout,
    getPaymentStatus
} from "../controllers/payment.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    checkoutSchema
} from "../validators/payment.validator.js";

const router = express.Router();

// ==================== PROTECT ROUTES ====================

router.use(authenticate, authorize("CUSTOMER"));

// ==================== CREATE PAYPAL ORDER ====================

router.post(
    "/create-order",
    validate(checkoutSchema),
    createCheckout
);

// ==================== CAPTURE PAYMENT ====================

router.post(
    "/capture-order",
    validate(checkoutSchema),
    captureCheckout
);

// ==================== GET PAYMENT STATUS ====================

router.get(
    "/status/:orderId",
    getPaymentStatus
);

export default router;