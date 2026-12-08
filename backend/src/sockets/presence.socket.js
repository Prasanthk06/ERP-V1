import jwt from "jsonwebtoken";
import { z } from "zod";

import prisma from "../config/prisma.js";

import {
    registerEmployeeConnection,
    unregisterEmployeeConnection
} from "../services/presence.service.js";

// ==================== CONFIGURATION ====================

const STAFF_ROLES = [
    "AGENT",
    "SUPER_TECHNICIAN",
    "ADMIN"
];

const AUTHORIZATION_INTERVAL_MS = 15000;

const MAX_TIMER_DELAY = 2147483647;

// ==================== CREDENTIAL VALIDATION ====================

const credentialsSchema = z.object({

    token: z.string()
        .min(1)
        .max(4096)

}).strict();

// ==================== REGISTER PRESENCE SOCKET ====================

export function registerPresenceSocket(io) {

    const presence = io.of("/presence");

    // ==================== AUTHENTICATION ====================

    presence.use(async (socket, next) => {

        try {

            const parsed =
                credentialsSchema.safeParse(
                    socket.handshake.auth
                );

            if (
                !parsed.success ||
                !process.env.JWT_SECRET
            ) {

                return next(
                    new Error("Invalid credentials")
                );

            }

            const decoded = jwt.verify(

                parsed.data.token,

                process.env.JWT_SECRET,

                {
                    algorithms: ["HS256"]
                }

            );

            if (

                typeof decoded !== "object" ||

                decoded === null ||

                typeof decoded.sub !== "string" ||

                !z.string()
                    .uuid()
                    .safeParse(decoded.sub)
                    .success ||

                typeof decoded.exp !== "number" ||

                !Number.isFinite(decoded.exp) ||

                decoded.exp * 1000 <= Date.now()

            ) {

                return next(
                    new Error("Invalid staff token")
                );

            }

            const employee =
                await prisma.user.findUnique({

                    where: {
                        id: decoded.sub
                    },

                    select: {

                        id: true,

                        role: true,

                        active: true,

                        removedAt: true

                    }

                });

            if (

                !employee ||

                !employee.active ||

                employee.removedAt ||

                !STAFF_ROLES.includes(employee.role)

            ) {

                return next(
                    new Error("Staff access denied")
                );

            }

            socket.data.userId =
                employee.id;

            socket.data.role =
                employee.role;

            socket.data.expiresAt =
                decoded.exp * 1000;

            return next();

        } catch {

            return next(
                new Error("Authentication failed")
            );

        }

    });

    // ==================== CONNECTION ====================

    presence.on("connection", (socket) => {

        const {

            userId,

            role,

            expiresAt

        } = socket.data;

        let authorizationTimer;

        let expirationTimer;

        let checkingAuthorization = false;

        // ==================== DISCONNECT CLEANUP ====================

        socket.on("disconnect", () => {

            clearInterval(authorizationTimer);

            clearTimeout(expirationTimer);

            unregisterEmployeeConnection(

                userId,

                socket.id

            );

        });

        // ==================== TOKEN EXPIRY ====================

        function scheduleExpiration() {

            const remaining =
                expiresAt - Date.now();

            if (remaining <= 0) {

                socket.disconnect(true);

                return;

            }

            expirationTimer = setTimeout(

                scheduleExpiration,

                Math.min(
                    remaining,
                    MAX_TIMER_DELAY
                )

            );

        }

        // ==================== CONTINUOUS AUTHORIZATION ====================

        async function verifyAuthorization() {

            if (!socket.connected) return false;

            if (Date.now() >= expiresAt) {

                socket.disconnect(true);

                return false;

            }

            try {

                const employee =
                    await prisma.user.findUnique({

                        where: {
                            id: userId
                        },

                        select: {

                            active: true,

                            removedAt: true,

                            role: true

                        }

                    });

                const authorized = Boolean(

                    employee &&

                    employee.active &&

                    !employee.removedAt &&

                    employee.role === role

                );

                if (!authorized) {

                    socket.disconnect(true);

                    return false;

                }

                return socket.connected &&
                    Date.now() < expiresAt;

            } catch {

                socket.disconnect(true);

                return false;

            }

        }

        // ==================== INITIAL REGISTRATION ====================

        async function initialize() {

            scheduleExpiration();

            if (!(await verifyAuthorization())) {

                return;

            }

            if (!socket.connected) return;

            registerEmployeeConnection(

                userId,

                socket.id,

                expiresAt

            );

            socket.emit("presence:connected", {

                online: true

            });

            authorizationTimer = setInterval(

                async () => {

                    if (checkingAuthorization) return;

                    checkingAuthorization = true;

                    try {

                        await verifyAuthorization();

                    } finally {

                        checkingAuthorization = false;

                    }

                },

                AUTHORIZATION_INTERVAL_MS

            );

        }

        void initialize();

    });

    return presence;

}