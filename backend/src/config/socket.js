
import { Server } from "socket.io";

import {
    socketAuth
} from "../sockets/auth.socket.js";

import {
    registerSupportSocket
} from "../sockets/support.socket.js";

// ==================== SOCKET INITIALIZATION ====================

export const initializeSocket = (httpServer) => {

    const isProduction =
        process.env.NODE_ENV === "production";

    // ==================== ALLOWED ORIGINS ====================

    const configuredOrigins = (

        process.env.SOCKET_ALLOWED_ORIGINS || ""

    )
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean);

    const developmentOrigins = [

        "http://localhost:5173",

        "http://localhost:5174",

        "http://localhost:8085",

        "http://localhost:8086",

        "http://127.0.0.1:5173",

        "http://127.0.0.1:8085"

    ];

    const allowedOrigins = new Set([

        ...configuredOrigins,

        ...(!isProduction
            ? developmentOrigins
            : [])

    ]);

    if (
        isProduction &&
        allowedOrigins.size === 0
    ) {

        throw new Error(
            "Production Socket.IO origins must be configured"
        );

    }

    // ==================== SOCKET SERVER ====================

    const io = new Server(httpServer, {

        cors: {

            origin: [...allowedOrigins],

            methods: ["GET", "POST"],

            credentials: false

        },

        // Verify origins for incoming connections.

        allowRequest: (req, callback) => {

            const origin = req.headers.origin;

            if (!origin) {

                return callback(
                    null,
                    !isProduction
                );

            }

            return callback(

                null,

                allowedOrigins.has(origin)

            );

        },

        // Maximum incoming message size: 100 KB.

        maxHttpBufferSize: 100000,

        // Heartbeat configuration.

        pingTimeout: 20000,

        pingInterval: 25000,

        // Maximum time to establish a namespace connection.

        connectTimeout: 10000,

        // Disable unnecessary WebSocket compression.

        perMessageDeflate: false,

        // Disable legacy Engine.IO v3 clients.

        allowEIO3: false

    });

    // ==================== CONNECTION ERROR LOGGING ====================

    io.engine.on("connection_error", error => {

        console.warn(
            "[SOCKET] Connection rejected",
            {
                code: error.code,
                timestamp: new Date().toISOString()
            }
        );

    });

    // ==================== AUTHENTICATION ====================

    io.use(socketAuth);

    // ==================== SUPPORT HANDLERS ====================

    registerSupportSocket(io);

    console.log(
        "Socket.IO initialized successfully"
    );

    return io;

};
