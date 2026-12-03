import prisma from "../config/prisma.js";

export const registerSupportSocket = (io) => {

    io.on("connection", async (socket) => {

        const {
            sessionId,
            role,
            userId,
            expiresAt
        } = socket.data;

        const room = `support:${sessionId}`;

        const isAuthorized = async () => {

            if (Date.now() >= expiresAt) {
                return false;
            }

            const session =
                await prisma.supportSession.findFirst({
                    where: {
                        id: sessionId,
                        status: "ACTIVE",
                        ...(role === "AGENT"
                            ? {
                                agentId: userId,
                                agent: { active: true }
                            }
                            : {
                                customerId: userId,
                                guestTokenExpiresAt: {
                                    gt: new Date()
                                }
                            })
                    },
                    select: {
                        id: true
                    }
                });

            return Boolean(session);

        };

        try {

            if (!(await isAuthorized())) {
                return socket.disconnect(true);
            }

            const participants =
                await io.in(room).fetchSockets();

            if (
                participants.some(
                    participant =>
                        participant.data.role === role
                )
            ) {
                socket.emit("support:error", {
                    message: "Participant already connected"
                });

                return socket.disconnect(true);
            }

            await socket.join(room);

            socket.emit("support:connected", {
    sessionId,
    role,

    customerAvailable: participants.some(
        participant =>
            participant.data.role === "CUSTOMER"
    ),

    agentAvailable: participants.some(
        participant =>
            participant.data.role === "AGENT"
    )
});

            socket.to(room).emit("support:peer-joined", {
                role
            });

            // Relay authorized WebRTC signaling messages

            const relay = (event, validate) => {

                socket.on(event, async (payload, ack) => {

                    const respond =
                        typeof ack === "function"
                            ? ack
                            : () => {};

                    try {

                        if (!validate(payload)) {
                            return respond({
                                success: false,
                                message: "Invalid payload"
                            });
                        }

                        if (!(await isAuthorized())) {

                            respond({
                                success: false,
                                message: "Session unavailable"
                            });

                            return socket.disconnect(true);

                        }

                        socket.to(room).emit(event, {
                            from: role,
                            payload
                        });

                        respond({
                            success: true
                        });

                    } catch {

                        respond({
                            success: false,
                            message: "Signaling failed"
                        });

                    }

                });

            };

            relay("webrtc:offer", payload =>
                payload?.type === "offer" &&
                typeof payload.sdp === "string" &&
                payload.sdp.length <= 65536
            );

            relay("webrtc:answer", payload =>
                payload?.type === "answer" &&
                typeof payload.sdp === "string" &&
                payload.sdp.length <= 65536
            );

            relay("webrtc:ice-candidate", payload =>
                typeof payload?.candidate === "string" &&
                payload.candidate.length <= 4096
            );

            // Notify the other participant when the call ends

            socket.on("support:end-call", () => {

                socket.to(room).emit("support:call-ended", {
                    role
                });

                socket.disconnect(true);

            });

            // Periodically verify session authorization

            let checking = false;

            const authorizationTimer = setInterval(
                async () => {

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

                },
                15000
            );

            socket.on("disconnect", () => {

                clearInterval(authorizationTimer);

                socket.to(room).emit("support:peer-left", {
                    role
                });

            });

        } catch {

            socket.disconnect(true);

        }

    });

};