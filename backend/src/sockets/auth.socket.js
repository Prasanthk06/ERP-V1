
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";

import prisma from "../config/prisma.js";

// ==================== CREDENTIAL VALIDATION ====================

const socketCredentialsSchema = z.object({

    token: z.string()
        .min(1)
        .max(4096),

    role: z.enum([
        "CUSTOMER",
        "AGENT",
        "SUPER_TECHNICIAN"
    ]),

    sessionId: z.string().uuid()

}).strict();

// ==================== SOCKET AUTHENTICATION ====================

export const socketAuth = async (socket, next) => {

    try {

        const parsed =
            socketCredentialsSchema.safeParse(
                socket.handshake.auth
            );

        if (!parsed.success) {

            return next(
                new Error("Invalid credentials")
            );

        }

        const {
            token,
            role,
            sessionId
        } = parsed.data;

        // ==================== CUSTOMER AUTHENTICATION ====================

        if (role === "CUSTOMER") {

            if (!/^[a-f0-9]{64}$/.test(token)) {

                return next(
                    new Error("Invalid guest token")
                );

            }

            const tokenHash = crypto
                .createHash("sha256")
                .update(token)
                .digest("hex");

            const session =
                await prisma.supportSession.findFirst({

                    where: {

                        id: sessionId,

                        guestTokenHash: tokenHash,

                        guestTokenExpiresAt: {
                            gt: new Date()
                        },

                        status: "ACTIVE",

                        agentId: {
                            not: null
                        },

                        agent: {
                            active: true,
                            role: "AGENT"
                        }

                    },

                    select: {

                        id: true,

                        customerId: true,

                        mode: true,

                        guestTokenExpiresAt: true

                    }

                });

            if (!session) {

                return next(
                    new Error(
                        "Support session unavailable or awaiting assignment"
                    )
                );

            }

            socket.data.role = "CUSTOMER";

            socket.data.sessionId = session.id;

            socket.data.userId = session.customerId;

            socket.data.mode = session.mode;

            socket.data.guestTokenHash = tokenHash;

            socket.data.expiresAt =
                session.guestTokenExpiresAt.getTime();

            return next();

        }

        // ==================== STAFF AUTHENTICATION ====================

        if (!process.env.JWT_SECRET) {

            return next(
                new Error("Authentication unavailable")
            );

        }

        const decoded = jwt.verify(

            token,

            process.env.JWT_SECRET,

            {
                algorithms: ["HS256"]
            }

        );

        if (

            typeof decoded !== "object" ||

            decoded === null ||

            typeof decoded.sub !== "string" ||

            !z.string().uuid().safeParse(decoded.sub).success ||

            typeof decoded.exp !== "number" ||

            !Number.isFinite(decoded.exp) ||

            decoded.exp * 1000 <= Date.now()

        ) {

            return next(
                new Error("Invalid staff token")
            );

        }

        // ==================== VERIFY STAFF ACCOUNT ====================

        const user = await prisma.user.findUnique({

            where: {
                id: decoded.sub
            },

            select: {

                id: true,

                name: true,

                role: true,

                active: true

            }

        });

        if (

            !user ||

            !user.active ||

            user.role !== role

        ) {

            return next(
                new Error(
                    "Unauthorized support personnel"
                )
            );

        }

        // ==================== VERIFY SESSION ASSIGNMENT ====================

        const assignmentFilter =
            user.role === "AGENT"

                ? {
                    agentId: user.id
                }

                : {
                    superTechnicianId: user.id
                };

        const session =
            await prisma.supportSession.findFirst({

                where: {

                    id: sessionId,

                    status: "ACTIVE",

                    ...assignmentFilter,

                    guestTokenExpiresAt: {
                        gt: new Date()
                    },

                    agent: {

                        active: true,

                        role: "AGENT"

                    }

                },

                select: {

                    id: true,

                    mode: true,

                    guestTokenExpiresAt: true

                }

            });

        if (!session) {

            return next(
                new Error(
                    "Support session unavailable or access denied"
                )
            );

        }

        // ==================== VERIFIED SOCKET IDENTITY ====================

        socket.data.role = user.role;

        socket.data.sessionId = session.id;

        socket.data.userId = user.id;

        socket.data.name = user.name;

        socket.data.mode = session.mode;

        // Connection must not outlive either the staff
        // authentication token or the guest session.

        socket.data.expiresAt = Math.min(

            decoded.exp * 1000,

            session.guestTokenExpiresAt.getTime()

        );

        return next();

    } catch {

        return next(
            new Error("Authentication failed")
        );

    }

};
