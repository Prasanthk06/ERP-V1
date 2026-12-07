
import express from "express";
import rateLimit from "express-rate-limit";

import {
    getQuestions,
    createGuestCustomer,
    selectSupportMode,
    getGuestSession
} from "../controllers/onboarding.controller.js";

import {
    authenticateGuest
} from "../middleware/guest.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    createGuestSchema,
    selectModeSchema
} from "../validators/onboarding.validator.js";

const router = express.Router();

const intakeLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many support requests"
    }

});

// ==================== PUBLIC ROUTES ====================

router.get("/questions", getQuestions);

router.post(
    "/submit",
    intakeLimiter,
    validate(createGuestSchema),
    createGuestCustomer
);

// ==================== PROTECTED GUEST ROUTES ====================

router.post(
    "/mode",
    authenticateGuest,
    validate(selectModeSchema),
    selectSupportMode
);

router.get(
    "/session",
    authenticateGuest,
    getGuestSession
);

export default router;
