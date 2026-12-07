
import jwt from "jsonwebtoken";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== AUTHENTICATION ====================

export const authenticate = asyncHandler(
    async (req, res, next) => {

        const authorization = req.headers.authorization;

        if (
            typeof authorization !== "string" ||
            authorization.length > 4096
        ) {
            throw new ApiError(
                401,
                "Authentication required"
            );
        }

        const match = authorization.match(
            /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i
        );

        if (!match) {
            throw new ApiError(
                401,
                "Authentication required"
            );
        }

        const token = match[1];

        if (!process.env.JWT_SECRET) {
            throw new ApiError(
                503,
                "Authentication service unavailable"
            );
        }

        let decoded;

        try {

            decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                {
                    algorithms: ["HS256"],
                    clockTolerance: 5
                }
            );

        } catch {

            throw new ApiError(
                401,
                "Invalid or expired token"
            );

        }

        // ==================== VALIDATE JWT PAYLOAD ====================

        if (
            typeof decoded !== "object" ||
            decoded === null ||
            typeof decoded.sub !== "string" ||
            typeof decoded.exp !== "number" ||
            !Number.isFinite(decoded.exp) ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded.sub)
        ) {

            throw new ApiError(
                401,
                "Invalid token payload"
            );

        }

        // ==================== VERIFY CURRENT USER ====================

        const user = await prisma.user.findUnique({

            where: {
                id: decoded.sub
            },

            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true
            }

        });

        if (!user || !user.active) {

            throw new ApiError(
                401,
                "Account unavailable"
            );

        }

        // Always use the current database role.
        // Never trust a role supplied by the browser.

        req.user = user;

        res.set("Cache-Control", "no-store");

        return next();

    }
);

// ==================== ROLE-BASED AUTHORIZATION ====================

export const authorize = (...allowedRoles) => {

    return (req, res, next) => {

        if (!req.user || !req.user.active) {

            return next(
                new ApiError(
                    401,
                    "Authentication required"
                )
            );

        }

        if (!allowedRoles.includes(req.user.role)) {

            return next(
                new ApiError(
                    403,
                    "Access denied"
                )
            );

        }

        return next();

    };

};
