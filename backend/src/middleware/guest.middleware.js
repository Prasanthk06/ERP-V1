
import crypto from "node:crypto";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== GUEST AUTHENTICATION ====================

export const authenticateGuest = asyncHandler(
    async (req, res, next) => {

        const authorization =
            req.headers.authorization;

        if (
            typeof authorization !== "string" ||
            authorization.length > 100
        ) {

            throw new ApiError(
                401,
                "Guest session token required"
            );

        }

        const match = authorization.match(
            /^Bearer ([a-f0-9]{64})$/i
        );

        if (!match) {

            throw new ApiError(
                401,
                "Invalid guest session token"
            );

        }

        const token = match[1];

        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // Retrieve only authentication-related fields.

        const session =
            await prisma.supportSession.findUnique({

                where: {
                    guestTokenHash: tokenHash
                },

                select: {

                    id: true,
                    customerId: true,
                    status: true,
                    mode: true,
                    agentId: true,
                    superTechnicianId: true,
                    guestTokenExpiresAt: true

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

        if (
            !["PENDING", "ACTIVE", "CLOSED"]
                .includes(session.status)
        ) {

            throw new ApiError(
                403,
                "Guest session unavailable"
            );

        }

        req.guestSession = session;

        req.guestTokenHash = tokenHash;

        res.set("Cache-Control", "no-store");

        return next();

    }
);
