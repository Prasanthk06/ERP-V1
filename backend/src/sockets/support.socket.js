import prisma from "../config/prisma.js";

const VALID_ROLES = new Set([

    "CUSTOMER",

    "AGENT",

    "SUPER_TECHNICIAN"

]);

export const registerSupportSocket = (io) => {

    io.on("connection", async (socket) => {

        const {
            sessionId,
            role,
            userId,
            expiresAt
        } = socket.data;

        const room = `support:${sessionId}`;

        // ==================== VERIFY SESSION ACCESS ====================

        const isAuthorized = async () => {

            if (
                !VALID_ROLES.has(role) ||
                !Number.isFinite(expiresAt) ||
                Date.now() >= expiresAt
            ) {

                return false;

            }

            let accessFilter;

            // ==================== CUSTOMER ====================

            if (role === "CUSTOMER") {

                accessFilter = {

                    customerId: userId,

                    guestTokenExpiresAt: {
                        gt: new Date()
                    },

                    agentId: {
                        not: null
                    },

                    agent: {
                        active: true,
                        role: "AGENT"
                    }

                };

            }

            // ==================== ASSIGNED EMPLOYEE ====================

            else if (role === "AGENT") {

                accessFilter = {

                    agentId: userId,

                    agent: {

                        active: true,

                        role: "AGENT"

                    }

                };

            }

            // ==================== ASSIGNED SUPER TECHNICIAN ====================

            else if (role === "SUPER_TECHNICIAN") {

                accessFilter = {

                    superTechnicianId: userId,

                    superTechnician: {

                        active: true,

                        role: "SUPER_TECHNICIAN"

                    }

                };

            }

            else {

                return false;

            }

            const session =
                await prisma.supportSession.findFirst({

                    where: {

                        id: sessionId,

                        status: "ACTIVE",

                        ...accessFilter

                    },

                    select: {
                        id: true
                    }

                });

            return Boolean(session);

        };

        try {

            // ==================== INITIAL AUTHORIZATION ====================

            if (!(await isAuthorized())) {

                return socket.disconnect(true);

            }

            // ==================== EXISTING PARTICIPANTS ====================

            const participants =
                await io.in(room).fetchSockets();

            const duplicateParticipant =
                participants.some(

                    participant =>
                        participant.data.role === role

                );

            if (duplicateParticipant) {

                socket.emit("support:error", {

                    message:
                        "Participant already connected"

                });

                return socket.disconnect(true);

            }

            // ==================== JOIN AUTHORIZED ROOM ====================

            if (role !== "CUSTOMER") {
                await socket.join([room, `support-staff:${userId}`, `support-staff:${userId}:${sessionId}`]);
                if (!(await isAuthorized())) return socket.disconnect(true);
            } else {
                await socket.join(room);
            }

            socket.emit("support:connected", {

                sessionId,

                role,

                customerAvailable:
                    participants.some(
                        p => p.data.role === "CUSTOMER"
                    ),

                agentAvailable:
                    participants.some(
                        p => p.data.role === "AGENT"
                    ),

                superTechAvailable:
                    participants.some(
                        p =>
                            p.data.role === "SUPER_TECHNICIAN"
                    )

            });

            socket.to(room).emit(
                "support:peer-joined",
                {

                    role,

                    name: socket.data.name ?? null

                }
            );

            // ==================== WEBRTC SIGNALING ====================

            const relay = (event, validate) => {

                socket.on(
                    event,

                    async (rawPayload, ack) => {

                        const respond =
                            typeof ack === "function"
                                ? ack
                                : () => {};

                        try {

                            const targetRole =
                                rawPayload?.targetRole;

                            const sdpOrIce =

                                rawPayload &&

                                typeof rawPayload === "object" &&

                                "data" in rawPayload

                                    ? rawPayload.data

                                    : rawPayload;

                            // ==================== VALIDATE PAYLOAD ====================

                            if (!validate(sdpOrIce)) {

                                return respond({

                                    success: false,

                                    message: "Invalid payload"

                                });

                            }

                            // ==================== RECHECK AUTHORIZATION ====================

                            if (!(await isAuthorized())) {

                                respond({

                                    success: false,

                                    message:
                                        "Session unavailable or access revoked"

                                });

                                return socket.disconnect(true);

                            }

                            // ==================== VALIDATE TARGET ====================

                            if (
                                targetRole !== undefined &&

                                (
                                    !VALID_ROLES.has(targetRole) ||
                                    targetRole === role
                                )
                            ) {

                                return respond({

                                    success: false,

                                    message:
                                        "Invalid participant role"

                                });

                            }

                            // ==================== TARGETED SIGNALING ====================

                            if (targetRole) {

                                const roomSockets =
                                    await io.in(room).fetchSockets();

                                for (
                                    const peerSocket of roomSockets
                                ) {

                                    if (
                                        peerSocket.id !== socket.id &&
                                        peerSocket.data.role === targetRole
                                    ) {

                                        peerSocket.emit(event, {

                                            from: role,

                                            payload: sdpOrIce

                                        });

                                    }

                                }

                            }

                            // ==================== BROADCAST SIGNALING ====================

                            else {

                                socket.to(room).emit(event, {

                                    from: role,

                                    payload: sdpOrIce

                                });

                            }

                            respond({
                                success: true
                            });

                        } catch {

                            respond({

                                success: false,

                                message: "Signaling failed"

                            });

                        }

                    }

                );

            };

            // ==================== WEBRTC OFFER ====================

            relay(

                "webrtc:offer",

                payload =>

                    payload?.type === "offer" &&

                    typeof payload.sdp === "string" &&

                    payload.sdp.length <= 65536

            );

            // ==================== WEBRTC ANSWER ====================

            relay(

                "webrtc:answer",

                payload =>

                    payload?.type === "answer" &&

                    typeof payload.sdp === "string" &&

                    payload.sdp.length <= 65536

            );

            // ==================== ICE CANDIDATE ====================

            relay(

                "webrtc:ice-candidate",

                payload =>

                    typeof payload?.candidate === "string" &&

                    payload.candidate.length <= 4096

            );

            // ==================== END LIVE CALL ====================

            socket.on(
                "support:end-call",

                async () => {

                    try {

                        if (!(await isAuthorized())) {

                            return socket.disconnect(true);

                        }

                        if (
                            role !== "SUPER_TECHNICIAN"
                        ) {

                            socket.to(room).emit(

                                "support:call-ended",

                                { role }

                            );

                        }

                        socket.disconnect(true);

                    } catch {

                        socket.disconnect(true);

                    }

                }

            );

            // ==================== PERIODIC AUTHORIZATION ====================

            let checking = false;

            const authorizationTimer =
                setInterval(async () => {

                    if (checking) return;

                    checking = true;

                    try {

                        if (!(await isAuthorized())) {

                            socket.disconnect(true);

                        }

                    } catch {

                        socket.disconnect(true);

                    } finally {

                        checking = false;

                    }

                }, 15000);

            // ==================== DISCONNECT CLEANUP ====================

            socket.on("disconnect", () => {

                clearInterval(authorizationTimer);

                socket.to(room).emit(

                    "support:peer-left",

                    { role }

                );

            });

        } catch {

            socket.disconnect(true);

        }

    });

};