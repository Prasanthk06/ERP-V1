import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";

export const socketAuth = async (socket, next) => {

    try {

        const {
            token,
            role,
            sessionId
        } = socket.handshake.auth;

        // ==================== VALIDATE CREDENTIALS ====================

        if (
            typeof token !== "string" ||
            typeof sessionId !== "string" ||
            token.length > 4096
        ) {

            return next(
                new Error("Invalid credentials")
            );

        }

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

                    }

                });

            if (!session) {

                return next(
                    new Error(
                        "Support session is unavailable or awaiting administrator assignment"
                    )
                );

            }

            socket.data.role = "CUSTOMER";

            socket.data.sessionId = session.id;

            socket.data.userId = session.customerId;

            socket.data.expiresAt =
                session.guestTokenExpiresAt.getTime();

            return next();

        }

        // ==================== STAFF AUTHENTICATION ====================

        if (
            role === "AGENT" ||
            role === "SUPER_TECHNICIAN"
        ) {

            const decoded = jwt.verify(

                token,

                process.env.JWT_SECRET,

                {
                    algorithms: ["HS256"]
                }

            );

            if (
                typeof decoded !== "object" ||
                typeof decoded.sub !== "string" ||
                typeof decoded.exp !== "number"
            ) {

                return next(
                    new Error("Invalid staff token")
                );

            }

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

            // ==================== VERIFY ADMIN ASSIGNMENT ====================

            const assignmentFilter =
                role === "AGENT"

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

                        ...assignmentFilter

                    },

                    select: {
                        id: true
                    }

                });

            if (!session) {

                return next(
                    new Error(
                        "Support session has not been assigned to you"
                    )
                );

            }

            // ==================== SOCKET IDENTITY ====================

            socket.data.role = user.role;

            socket.data.sessionId = session.id;

            socket.data.userId = user.id;

            socket.data.name = user.name;

            socket.data.expiresAt =
                decoded.exp * 1000;

            return next();

        }

        return next(
            new Error("Invalid role")
        );

    } catch {

        return next(
            new Error("Authentication failed")
        );

    }

};