import crypto from "node:crypto";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== GUEST AUTHENTICATION ====================

export const authenticateGuest = asyncHandler(
    async (req, res, next) => {

        const authorization = req.headers.authorization;

        if (!authorization?.startsWith("Bearer ")) {

            throw new ApiError(
                401,
                "Guest session token required"
            );

        }

        const token = authorization.slice(7).trim();

        if (!/^[a-f0-9]{64}$/.test(token)) {

            throw new ApiError(
                401,
                "Invalid guest session token"
            );

        }

        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const session = await prisma.supportSession.findUnique({

            where: {
                guestTokenHash: tokenHash
            },

            include: {
                customer: true
            }

        });

        if (
            !session ||
            !session.guestTokenExpiresAt ||
            session.guestTokenExpiresAt <= new Date()
        ) {

            throw new ApiError(
                401,
                "Guest session invalid or expired"
            );

        }

        req.guestSession = session;

        next();

    }
);