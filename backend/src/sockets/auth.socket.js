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

        if (
            typeof token !== "string" ||
            typeof sessionId !== "string" ||
            token.length > 4096
        ) {
            return next(new Error("Invalid credentials"));
        }

        // CUSTOMER AUTHENTICATION

        if (role === "CUSTOMER") {

            if (!/^[a-f0-9]{64}$/.test(token)) {
                return next(new Error("Invalid guest token"));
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
                        }
                    }

                });

            if (!session) {
                return next(new Error(
                    "Unauthorized support session"
                ));
            }

            socket.data.role = "CUSTOMER";
            socket.data.sessionId = session.id;
            socket.data.userId = session.customerId;
            socket.data.expiresAt =
                session.guestTokenExpiresAt.getTime();

            return next();

        }

        // EMPLOYEE AUTHENTICATION

        if (role === "AGENT") {

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                { algorithms: ["HS256"] }
            );

            if (
                typeof decoded !== "object" ||
                !decoded.sub ||
                !decoded.exp
            ) {
                return next(new Error("Invalid employee token"));
            }

            const user = await prisma.user.findUnique({

                where: {
                    id: decoded.sub
                },

                select: {
                    id: true,
                    role: true,
                    active: true
                }

            });

            if (
                !user ||
                !user.active ||
                user.role !== "AGENT"
            ) {
                return next(new Error("Unauthorized employee"));
            }

            const session =
                await prisma.supportSession.findFirst({

                    where: {
                        id: sessionId,
                        agentId: user.id,
                        status: "ACTIVE"
                    }

                });

            if (!session) {
                return next(new Error(
                    "Support session not assigned to you"
                ));
            }

            socket.data.role = "AGENT";
            socket.data.sessionId = session.id;
            socket.data.userId = user.id;
            socket.data.expiresAt = decoded.exp * 1000;

            return next();

        }

        return next(new Error("Invalid role"));

    } catch {

        return next(new Error("Authentication failed"));

    }

};