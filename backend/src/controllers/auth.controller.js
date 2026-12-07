
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== CONFIGURATION ====================

const BCRYPT_ROUNDS = 12;

// Used to reduce timing differences between
// existing and nonexistent login accounts.

const dummyPasswordHash = bcrypt.hashSync(
    randomBytes(32).toString("hex"),
    BCRYPT_ROUNDS
);

// ==================== JWT GENERATION ====================

const generateToken = (user) => {

    if (!process.env.JWT_SECRET) {

        throw new ApiError(
            503,
            "Authentication service unavailable"
        );

    }

    return jwt.sign(

        {
            sub: user.id
        },

        process.env.JWT_SECRET,

        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN || "1h"
        }

    );

};

// ==================== PUBLIC USER FIELDS ====================

const publicUser = {

    id: true,
    name: true,
    email: true,
    role: true

};

// ==================== INPUT VALIDATION ====================

function validateEmail(email) {

    return (

        typeof email === "string" &&

        email.length <= 254 &&

        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            email
        )

    );

}

function validatePassword(password) {

    return (

        typeof password === "string" &&

        password.length >= 15 &&

        Buffer.byteLength(
            password,
            "utf8"
        ) <= 72 &&

        !password.includes("\0")

    );

}

function optionalText(value, maximumLength) {

    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return null;
    }

    if (
        typeof value !== "string" ||
        value.length > maximumLength
    ) {

        throw new ApiError(
            400,
            "Invalid registration information"
        );

    }

    return value.trim() || null;

}

// ==================== REGISTER ====================

export const register = asyncHandler(
    async (req, res) => {

        res.set("Cache-Control", "no-store");

        const {
            name,
            email,
            password,
            phone,
            company
        } = req.body || {};

        if (
            typeof name !== "string" ||
            name.trim().length < 2 ||
            name.trim().length > 100
        ) {

            throw new ApiError(
                400,
                "Enter a valid name"
            );

        }

        if (typeof email !== "string") {

            throw new ApiError(
                400,
                "Enter a valid email address"
            );

        }

        const normalizedEmail =
            email.trim().toLowerCase();

        if (!validateEmail(normalizedEmail)) {

            throw new ApiError(
                400,
                "Enter a valid email address"
            );

        }

        if (!validatePassword(password)) {

            throw new ApiError(
                400,
                "Password must contain at least 15 characters and cannot exceed 72 bytes"
            );

        }

        const customerPhone =
            optionalText(phone, 30);

        const customerCompany =
            optionalText(company, 150);

        // Check the User model, not Service.

        const existingUser =
            await prisma.user.findUnique({

                where: {
                    email: normalizedEmail
                },

                select: {
                    id: true
                }

            });

        if (existingUser) {

            throw new ApiError(
                409,
                "Unable to register with these details"
            );

        }

        // Hash password before storing it.

        const passwordHash =
            await bcrypt.hash(
                password,
                BCRYPT_ROUNDS
            );

        // Public registration can only create
        // CUSTOMER accounts.

        const user = await prisma.user.create({

            data: {

                name: name.trim(),

                email: normalizedEmail,

                passwordHash,

                role: "CUSTOMER",

                customer: {

                    create: {

                        name: name.trim(),

                        email: normalizedEmail,

                        phone: customerPhone,

                        company: customerCompany

                    }

                }

            },

            select: publicUser

        });

        const token = generateToken(user);

        return res.status(201).json({

            success: true,

            message: "Registration successful",

            data: {
                user,
                token
            }

        });

    }
);

// ==================== LOGIN ====================

export const login = asyncHandler(
    async (req, res) => {

        res.set("Cache-Control", "no-store");

        const {
            email,
            password
        } = req.body || {};

        if (

            typeof email !== "string" ||

            typeof password !== "string" ||

            !password.length ||

            Buffer.byteLength(
                password,
                "utf8"
            ) > 72 ||

            password.includes("\0")

        ) {

            throw new ApiError(
                401,
                "Invalid credentials"
            );

        }

        const normalizedEmail =
            email.trim().toLowerCase();

        if (!validateEmail(normalizedEmail)) {

            throw new ApiError(
                401,
                "Invalid credentials"
            );

        }

        const user = await prisma.user.findUnique({

            where: {
                email: normalizedEmail
            },

            select: {
                id: true,
                name: true,
                email: true,
                passwordHash: true,
                role: true,
                active: true
            }

        });

        // Perform password verification even when
        // the account does not exist.

        const isPasswordValid =
            await bcrypt.compare(

                password,

                user?.passwordHash ||
                    dummyPasswordHash

            );

        if (

            !user ||

            !user.active ||

            !isPasswordValid

        ) {

            throw new ApiError(
                401,
                "Invalid credentials"
            );

        }

        const token = generateToken(user);

        return res.status(200).json({

            success: true,

            message: "Login successful",

            data: {

                user: {

                    id: user.id,

                    name: user.name,

                    email: user.email,

                    role: user.role

                },

                token

            }

        });

    }
);

// ==================== CURRENT USER ====================

export const getMe = asyncHandler(
    async (req, res) => {

        res.set("Cache-Control", "no-store");

        return res.status(200).json({

            success: true,

            data: req.user

        });

    }
);
