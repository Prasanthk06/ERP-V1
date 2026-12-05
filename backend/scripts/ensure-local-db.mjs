import "dotenv/config";
import net from "node:net";
import { execSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL || "";

// Only auto-start local Prisma Postgres when configured for the default local prisma dev port (51214).
if (!dbUrl.includes("localhost:51214") && !dbUrl.includes("127.0.0.1:51214")) {
    process.exit(0);
}

function isPortOpen(port, host = "127.0.0.1") {
    return new Promise((resolve) => {
        const socket = new net.Socket();
        socket.setTimeout(500);
        socket.once("connect", () => {
            socket.destroy();
            resolve(true);
        });
        socket.once("timeout", () => {
            socket.destroy();
            resolve(false);
        });
        socket.once("error", () => {
            socket.destroy();
            resolve(false);
        });
        socket.connect(port, host);
    });
}

const alreadyRunning = await isPortOpen(51214);
if (alreadyRunning) {
    process.exit(0);
}

console.log("Local Prisma Postgres (lin-erp) is stopped. Starting lin-erp...");
execSync("npx prisma dev start lin-erp", { stdio: "inherit" });
