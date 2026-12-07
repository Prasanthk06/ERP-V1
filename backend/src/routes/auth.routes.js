
import express from "express";
import rateLimit from "express-rate-limit";

import {
    register,
    login,
    getMe
} from "../controllers/auth.controller.js";

import {
    registerSchema,
    loginSchema
} from "../validators/auth.validator.js";

import validate from "../middleware/validate.middleware.js";

import {
    authenticate
} from "../middleware/auth.middleware.js";

const router = express.Router();

// ==================== LOGIN RATE LIMIT ====================

const loginLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many login attempts. Please try again later."
    }

});

// ==================== REGISTRATION RATE LIMIT ====================

const registerLimiter = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 5,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many registration attempts. Please try again later."
    }

});

// ==================== CURRENT USER RATE LIMIT ====================

const profileLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 60,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }

});

// ==================== PUBLIC AUTHENTICATION ====================

router.post(
    "/register",
    registerLimiter,
    validate(registerSchema),
    register
);

router.post(
    "/login",
    loginLimiter,
    validate(loginSchema),
    login
);

// ==================== AUTHENTICATED USER ====================

router.get(
    "/me",
    profileLimiter,
    authenticate,
    getMe
);

export default router;
