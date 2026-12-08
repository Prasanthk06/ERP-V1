
import prisma from "../config/prisma.js";

import {
    registerPresenceSocket
} from "./presence.socket.js";

// ==================== CONFIGURATION ====================

const VALID_ROLES = new Set([
    "CUSTOMER",
    "AGENT",
    "SUPER_TECHNICIAN"
]);

const EVENT_WINDOW_MS = 10000;

const MAX_EVENTS_PER_WINDOW = 150;

const AUTHORIZATION_INTERVAL_MS = 15000;

const MAX_TIMER_DELAY = 2147483647;

// ==================== REGISTER SUPPORT SOCKET ====================

export const registerSupportSocket = (io) => {

    registerPresenceSocket(io);

    io.on("connection", async (socket) => {

        const {
            sessionId,
            role,
            userId,
            expiresAt
        } = socket.data;

        const room = `support:${sessionId}`;

        let authorizationTimer;

        let expirationTimer;

        let joinedRoom = false;

        // ==================== DISCONNECT CLEANUP ====================

        socket.on("disconnect", () => {

            clearInterval(authorizationTimer);

            clearTimeout(expirationTimer);

            if (joinedRoom) {

                socket.to(room).emit(

                    "support:peer-left",

                    { role }

                );

            }

        });

        // ==================== SOCKET EVENT RATE LIMIT ====================

        let windowStartedAt = Date.now();

        let eventCount = 0;

        socket.use((packet, next) => {

            const now = Date.now();

            if (
                now - windowStartedAt >= EVENT_WINDOW_MS
            ) {

                windowStartedAt = now;

                eventCount = 0;

            }

            eventCount++;

            if (
                eventCount > MAX_EVENTS_PER_WINDOW
            ) {

                socket.emit("support:error", {

                    message:
                        "Too many support requests"

                });

                socket.disconnect(true);

                return;

            }

            return next();

        });

        // ==================== CONTINUOUS AUTHORIZATION ====================

        const isAuthorized = async (
            participant = socket
        ) => {

            const {

                role: participantRole,

                userId: participantUserId,

                sessionId: participantSessionId,

                expiresAt: participantExpiresAt,

                guestTokenHash

            } = participant.data;

            if (

                !VALID_ROLES.has(participantRole) ||

                participantSessionId !== sessionId ||

                !Number.isFinite(participantExpiresAt) ||

                Date.now() >= participantExpiresAt

            ) {

                return false;

            }

            let accessFilter;

            // ==================== CUSTOMER ACCESS ====================

            if (participantRole === "CUSTOMER") {

                if (

                    typeof guestTokenHash !== "string" ||

                    !/^[a-f0-9]{64}$/.test(
                        guestTokenHash
                    )

                ) {

                    return false;

                }

                accessFilter = {

                    customerId: participantUserId,

                    guestTokenHash

                };

            }

            // ==================== AGENT ACCESS ====================

            else if (participantRole === "AGENT") {

                accessFilter = {

                    agentId: participantUserId

                };

            }

            // ==================== SUPER TECHNICIAN ACCESS ====================

            else if (
                participantRole === "SUPER_TECHNICIAN"
            ) {

                accessFilter = {

                    superTechnicianId:
                        participantUserId,

                    superTechnician: {

                        active: true,

                        role: "SUPER_TECHNICIAN"

                    }

                };

            } else {

                return false;

            }

            // ==================== DATABASE AUTHORIZATION ====================

            const session =
                await prisma.supportSession.findFirst({

                    where: {

                        id: sessionId,

                        status: "ACTIVE",

                        guestTokenExpiresAt: {

                            gt: new Date()

                        },

                        agent: {

                            active: true,

                            role: "AGENT"

                        },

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

            if (!socket.connected) {

                return;

            }

            // ==================== EXISTING PARTICIPANTS ====================

            const existingParticipants =
                await io.in(room).fetchSockets();

            const participants = [];

            for (
                const participant of existingParticipants
            ) {

                if (
                    !(await isAuthorized(participant))
                ) {

                    participant.disconnect(true);

                    continue;

                }

                participants.push(participant);

            }

            // ==================== DUPLICATE CONNECTION PROTECTION ====================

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

            if (!socket.connected) {

                return;

            }

            // ==================== JOIN AUTHORIZED ROOM ====================

            if (role !== "CUSTOMER") {
                await socket.join([room, `support-staff:${userId}`, `support-staff:${userId}:${sessionId}`]);
                if (!(await isAuthorized())) return socket.disconnect(true);
            } else {
                await socket.join(room);
            }

            joinedRoom = true;

            if (!socket.connected) {

                return;

            }

            // ==================== CONNECTION RESPONSE ====================

            socket.emit("support:connected", {

                sessionId,

                role,

                customerAvailable:

                    participants.some(

                        participant =>

                            participant.data.role ===
                            "CUSTOMER"

                    ),

                agentAvailable:

                    participants.some(

                        participant =>

                            participant.data.role ===
                            "AGENT"

                    ),

                superTechAvailable:

                    participants.some(

                        participant =>

                            participant.data.role ===
                            "SUPER_TECHNICIAN"

                    )

            });

            // ==================== NOTIFY PARTICIPANTS ====================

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

                            // ==================== VALIDATE REQUEST STRUCTURE ====================

                            if (

                                !rawPayload ||

                                typeof rawPayload !==
                                    "object" ||

                                Array.isArray(rawPayload)

                            ) {

                                return respond({

                                    success: false,

                                    message:
                                        "Invalid signaling payload"

                                });

                            }

                            const targetRole =
                                rawPayload.targetRole;

                            const sdpOrIce =

                                "data" in rawPayload

                                    ? rawPayload.data

                                    : rawPayload;

                            // ==================== VALIDATE PAYLOAD ====================

                            if (!validate(sdpOrIce)) {

                                return respond({

                                    success: false,

                                    message:
                                        "Invalid payload"

                                });

                            }

                            // ==================== VALIDATE TARGET ROLE ====================

                            if (

                                targetRole !== undefined &&

                                (

                                    !VALID_ROLES.has(
                                        targetRole
                                    ) ||

                                    targetRole === role

                                )

                            ) {

                                return respond({

                                    success: false,

                                    message:
                                        "Invalid participant role"

                                });

                            }

                            // ==================== VERIFY SENDER ====================

                            if (
                                !(await isAuthorized())
                            ) {

                                respond({

                                    success: false,

                                    message:
                                        "Session unavailable or access revoked"

                                });

                                return socket.disconnect(
                                    true
                                );

                            }

                            if (!socket.connected) {

                                return;

                            }

                            // ==================== FETCH ROOM PARTICIPANTS ====================

                            const roomSockets =
                                await io.in(room)
                                    .fetchSockets();

                            let delivered = false;

                            // ==================== AUTHORIZED SIGNALING ====================

                            for (
                                const peerSocket of roomSockets
                            ) {

                                // Do not relay to sender.

                                if (
                                    peerSocket.id ===
                                    socket.id
                                ) {

                                    continue;

                                }

                                // Restrict targeted signaling.

                                if (

                                    targetRole &&

                                    peerSocket.data.role !==
                                        targetRole

                                ) {

                                    continue;

                                }

                                // Verify recipient authorization.

                                const peerAuthorized =
                                    await isAuthorized(
                                        peerSocket
                                    );

                                if (!peerAuthorized) {

                                    peerSocket.disconnect(
                                        true
                                    );

                                    continue;

                                }

                                if (

                                    !socket.connected ||

                                    Date.now() >= expiresAt

                                ) {

                                    return socket.disconnect(
                                        true
                                    );

                                }

                                // ==================== FORWARD SIGNAL ====================

                                peerSocket.emit(

                                    event,

                                    {

                                        from: role,

                                        payload: sdpOrIce

                                    }

                                );

                                delivered = true;

                            }

                            // ==================== DELIVERY RESULT ====================

                            if (!delivered) {

                                return respond({

                                    success: false,

                                    message:
                                        "Participant unavailable"

                                });

                            }

                            return respond({

                                success: true

                            });

                        } catch {

                            respond({

                                success: false,

                                message:
                                    "Signaling failed"

                            });

                            return socket.disconnect(
                                true
                            );

                        }

                    }

                );

            };

            // ==================== WEBRTC OFFER ====================

            relay(

                "webrtc:offer",

                payload =>

                    Boolean(payload) &&

                    typeof payload === "object" &&

                    !Array.isArray(payload) &&

                    payload.type === "offer" &&

                    typeof payload.sdp === "string" &&

                    payload.sdp.length > 0 &&

                    payload.sdp.length <= 65536

            );

            // ==================== WEBRTC ANSWER ====================

            relay(

                "webrtc:answer",

                payload =>

                    Boolean(payload) &&

                    typeof payload === "object" &&

                    !Array.isArray(payload) &&

                    payload.type === "answer" &&

                    typeof payload.sdp === "string" &&

                    payload.sdp.length > 0 &&

                    payload.sdp.length <= 65536

            );

            // ==================== ICE CANDIDATE ====================

            relay(

                "webrtc:ice-candidate",

                payload =>

                    Boolean(payload) &&

                    typeof payload === "object" &&

                    !Array.isArray(payload) &&

                    typeof payload.candidate ===
                        "string" &&

                    payload.candidate.length <= 4096 &&

                    (

                        payload.sdpMid === undefined ||

                        payload.sdpMid === null ||

                        (

                            typeof payload.sdpMid ===
                                "string" &&

                            payload.sdpMid.length <= 256

                        )

                    ) &&

                    (

                        payload.sdpMLineIndex ===
                            undefined ||

                        payload.sdpMLineIndex === null ||

                        (

                            Number.isInteger(
                                payload.sdpMLineIndex
                            ) &&

                            payload.sdpMLineIndex >= 0 &&

                            payload.sdpMLineIndex <= 65535

                        )

                    ) &&

                    (

                        payload.usernameFragment ===
                            undefined ||

                        payload.usernameFragment ===
                            null ||

                        (

                            typeof payload.usernameFragment
                                === "string" &&

                            payload.usernameFragment
                                .length <= 256

                        )

                    )

            );

            // ==================== END LIVE CALL ====================

            socket.on(

                "support:end-call",

                async () => {

                    try {

                        if (!(await isAuthorized())) {

                            return socket.disconnect(
                                true
                            );

                        }

                        // Super technician leaving should
                        // not end the primary support call.

                        if (
                            role !== "SUPER_TECHNICIAN"
                        ) {

                            socket.to(room).emit(

                                "support:call-ended",

                                { role }

                            );

                        }

                        return socket.disconnect(true);

                    } catch {

                        return socket.disconnect(true);

                    }

                }

            );

            // ==================== TOKEN EXPIRATION ====================

            const scheduleExpiration = () => {

                const remainingLifetime =
                    expiresAt - Date.now();

                if (

                    !Number.isFinite(
                        remainingLifetime
                    ) ||

                    remainingLifetime <= 0

                ) {

                    socket.emit("support:error", {

                        message:
                            "Support authorization expired"

                    });

                    socket.disconnect(true);

                    return;

                }

                expirationTimer = setTimeout(

                    scheduleExpiration,

                    Math.min(

                        remainingLifetime,

                        MAX_TIMER_DELAY

                    )

                );

            };

            if (!socket.connected) {

                return;

            }

            scheduleExpiration();

            if (!socket.connected) {

                return;

            }

            // ==================== PERIODIC AUTHORIZATION ====================

            let checking = false;

            authorizationTimer = setInterval(

                async () => {

                    if (
                        checking || !socket.connected
                    ) {

                        return;

                    }

                    checking = true;

                    try {

                        if (!(await isAuthorized())) {

                            socket.emit("support:error", {

                                message:
                                    "Support session unavailable or access revoked"

                            });

                            socket.disconnect(true);

                        }

                    } catch {

                        socket.disconnect(true);

                    } finally {

                        checking = false;

                    }

                },

                AUTHORIZATION_INTERVAL_MS

            );

        } catch {

            socket.disconnect(true);

        }

    });

};
