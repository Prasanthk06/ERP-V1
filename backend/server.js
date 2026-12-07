
import "dotenv/config";
import http from "node:http";

import app from "./src/app.js";
import prisma from "./src/config/prisma.js";

import {
    initializeSocket
} from "./src/config/socket.js";

const PORT = Number(process.env.PORT || 5000);

let server;
let io;
let shuttingDown = false;

// ==================== START SERVER ====================

const startServer = async () => {
    try {

        if (
            !Number.isInteger(PORT) ||
            PORT < 1 ||
            PORT > 65535
        ) {
            throw new Error("Invalid server port");
        }

        // Validate environment variables
        if (!process.env.DATABASE_URL) {
            throw new Error("DATABASE_URL is missing");
        }

        if (
            !process.env.JWT_SECRET ||
            process.env.JWT_SECRET.length < 32
        ) {
            throw new Error("A strong JWT_SECRET is required");
        }

        // Connect to PostgreSQL
        await prisma.$connect();

        console.log("PostgreSQL connected successfully");

        // Create HTTP server
        // ==================== SECURE HTTP SERVER ====================

            server = http.createServer({

                maxHeaderSize: 16 * 1024,

                requestTimeout: 30000,

                headersTimeout: 15000,

                keepAliveTimeout: 5000

            }, app);

            server.maxHeadersCount = 100;

        // Initialize Socket.IO
        io = initializeSocket(server);
        app.set("supportSocket", io);

        // Handle server errors
        server.on("error", async (error) => {
            console.error("Server error:", error.code || error.name);

            await prisma.$disconnect();

            process.exit(1);
        });

        // Start HTTP server
        server.listen(PORT, () => {

            console.log(`Server running on port ${PORT}`);

            console.log(`Environment: ${process.env.NODE_ENV}`);

            console.log(`Health: http://localhost:${PORT}/api/health`);

            console.log(`Database: http://localhost:${PORT}/api/ready`);

            console.log(`Socket.IO: http://localhost:${PORT}`);

        });

    } catch (error) {

        console.error(
            "Server startup failed:",
            error.code || error.name
        );

        await prisma.$disconnect();

        process.exit(1);

    }
};

// ==================== GRACEFUL SHUTDOWN ====================

const shutdown = async (signal) => {

    if (shuttingDown) return;

    shuttingDown = true;

    console.log(`${signal} received. Shutting down...`);

    const timeout = setTimeout(() => {
        process.exit(1);
    }, 10000);

    try {

        // Socket.IO also closes its attached HTTP server
        if (io) {

            await new Promise(resolve => {
                io.close(resolve);
            });

            console.log("Socket.IO disconnected");

        } else if (server?.listening) {

            await new Promise(resolve => {
                server.close(resolve);
            });

        }

        // Disconnect database
        await prisma.$disconnect();

        clearTimeout(timeout);

        console.log("Database disconnected");

        console.log("Server stopped successfully");

        process.exit(0);

    } catch (error) {

        console.error("Shutdown failed:", error.name);

        clearTimeout(timeout);

        process.exit(1);

    }

};

process.once("SIGINT", () => shutdown("SIGINT"));

process.once("SIGTERM", () => shutdown("SIGTERM"));

// ==================== INITIALIZE ====================

startServer();
