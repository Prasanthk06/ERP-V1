import prisma from "../config/prisma.js";

const VALID_ROLES = new Set(["CUSTOMER", "AGENT", "SUPER_TECHNICIAN"]);

export const registerSupportSocket = (io) => {
    io.on("connection", async (socket) => {
        const { sessionId, role, userId, expiresAt } = socket.data;
        const room = `support:${sessionId}`;

        const isAuthorized = async () => {
            if (Date.now() >= expiresAt) {
                return false;
            }

            const session = await prisma.supportSession.findFirst({
                where: {
                    id: sessionId,
                    status: "ACTIVE",
                    ...(role === "AGENT"
                        ? {
                              agentId: userId,
                              agent: { active: true },
                          }
                        : role === "SUPER_TECHNICIAN"
                          ? {}
                          : {
                                customerId: userId,
                                guestTokenExpiresAt: { gt: new Date() },
                            }),
                },
                select: { id: true },
            });

            return Boolean(session);
        };

        try {
            if (!(await isAuthorized())) {
                return socket.disconnect(true);
            }

            const participants = await io.in(room).fetchSockets();

            if (participants.some((participant) => participant.data.role === role)) {
                socket.emit("support:error", {
                    message: "Participant already connected",
                });
                return socket.disconnect(true);
            }

            await socket.join(room);

            socket.emit("support:connected", {
                sessionId,
                role,
                customerAvailable: participants.some((p) => p.data.role === "CUSTOMER"),
                agentAvailable: participants.some((p) => p.data.role === "AGENT"),
                superTechAvailable: participants.some(
                    (p) => p.data.role === "SUPER_TECHNICIAN"
                ),
            });

            socket.to(room).emit("support:peer-joined", {
                role,
                name: socket.data.name ?? null,
            });

            // Relay authorized WebRTC signaling messages cleanly per peer targetRole when provided
            const relay = (event, validate) => {
                socket.on(event, async (rawPayload, ack) => {
                    const respond = typeof ack === "function" ? ack : () => {};

                    try {
                        const targetRole = rawPayload?.targetRole;
                        const sdpOrIce =
                            rawPayload && typeof rawPayload === "object" && "data" in rawPayload
                                ? rawPayload.data
                                : rawPayload;

                        if (!validate(sdpOrIce)) {
                            return respond({
                                success: false,
                                message: "Invalid payload",
                            });
                        }

                        if (!(await isAuthorized())) {
                            respond({
                                success: false,
                                message: "Session unavailable",
                            });
                            return socket.disconnect(true);
                        }

                        if (targetRole && VALID_ROLES.has(targetRole)) {
                            const roomSockets = await io.in(room).fetchSockets();
                            for (const peerSocket of roomSockets) {
                                if (peerSocket.data.role === targetRole) {
                                    peerSocket.emit(event, {
                                        from: role,
                                        payload: sdpOrIce,
                                    });
                                }
                            }
                        } else {
                            socket.to(room).emit(event, {
                                from: role,
                                payload: sdpOrIce,
                            });
                        }

                        respond({ success: true });
                    } catch {
                        respond({
                            success: false,
                            message: "Signaling failed",
                        });
                    }
                });
            };

            relay(
                "webrtc:offer",
                (payload) =>
                    payload?.type === "offer" &&
                    typeof payload.sdp === "string" &&
                    payload.sdp.length <= 65536
            );

            relay(
                "webrtc:answer",
                (payload) =>
                    payload?.type === "answer" &&
                    typeof payload.sdp === "string" &&
                    payload.sdp.length <= 65536
            );

            relay(
                "webrtc:ice-candidate",
                (payload) =>
                    typeof payload?.candidate === "string" &&
                    payload.candidate.length <= 4096
            );

            socket.on("support:end-call", () => {
                if (role === "SUPER_TECHNICIAN") {
                    socket.to(room).emit("support:peer-left", { role });
                } else {
                    socket.to(room).emit("support:call-ended", { role });
                }
                socket.disconnect(true);
            });

            let checking = false;
            const authorizationTimer = setInterval(async () => {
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

            socket.on("disconnect", () => {
                clearInterval(authorizationTimer);
                socket.to(room).emit("support:peer-left", { role });
            });
        } catch {
            socket.disconnect(true);
        }
    });
};
