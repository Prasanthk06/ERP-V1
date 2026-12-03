import { Server } from "socket.io";

import {
    socketAuth
} from "../sockets/auth.socket.js";

import {
    registerSupportSocket
} from "../sockets/support.socket.js";

export const initializeSocket = (httpServer) => {

    const allowedOrigins = (
        process.env.SOCKET_ALLOWED_ORIGINS ||
        "http://localhost:5173,http://localhost:8085,http://localhost:8086"
    )
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean);

    console.log("Socket.IO allowed origins:", allowedOrigins);

    const io = new Server(httpServer, {

        cors: {
            origin: allowedOrigins,
            methods: ["GET", "POST"],
            credentials: true
        },

        allowRequest: (req, callback) => {

            const origin = req.headers.origin;

            const allowed =
                !origin || allowedOrigins.includes(origin);

            if (!allowed) {
                console.log("Socket origin rejected:", origin);
            }

            callback(null, allowed);

        },

        maxHttpBufferSize: 100000,

        pingTimeout: 20000,

        pingInterval: 25000

    });

    io.engine.on("connection_error", (error) => {

        console.error(
            "Socket connection error:",
            error.code,
            error.message
        );

    });

    io.use(socketAuth);

    registerSupportSocket(io);

    console.log("Socket.IO initialized");

    return io;

};