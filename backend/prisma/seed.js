import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../src/config/prisma.js";

async function ensureUser({ name, email, password, role, maxConcurrentCalls = 2 }) {
    const normalizedEmail = email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (existing) {
        if (existing.role !== role) {
            throw new Error(`Email ${normalizedEmail} belongs to a different role (${existing.role})`);
        }
        return existing;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    return prisma.user.create({
        data: {
            name,
            email: normalizedEmail,
            passwordHash,
            role,
            active: true,
            maxConcurrentCalls,
        },
    });
}

const seed = async () => {
    try {
        if (process.env.NODE_ENV !== "development") {
            throw new Error("Development seed only");
        }

        const agentEmail = process.env.SEED_AGENT_EMAIL;
        const agentPassword = process.env.SEED_AGENT_PASSWORD;

        if (
            !agentEmail ||
            !agentPassword ||
            agentPassword.length < 12 ||
            Buffer.byteLength(agentPassword, "utf8") > 72
        ) {
            throw new Error("Invalid employee credentials");
        }

        await ensureUser({
            name: "Alex Mercer (Employee 1)",
            email: agentEmail,
            password: agentPassword,
            role: "AGENT",
            maxConcurrentCalls: 2,
        });

        await ensureUser({
            name: "Priya Nair (Employee 2)",
            email: process.env.SEED_TECH2_EMAIL || "tech2@linandscorporation.com",
            password: process.env.SEED_TECH2_PASSWORD || "TechnicianDev2026!",
            role: "AGENT",
            maxConcurrentCalls: 2,
        });

        await ensureUser({
            name: "System Administrator",
            email: process.env.SEED_ADMIN_EMAIL || "admin@linandscorporation.com",
            password: process.env.SEED_ADMIN_PASSWORD || "AdminDevPass2026!",
            role: "ADMIN",
            maxConcurrentCalls: 10,
        });

        await ensureUser({
            name: "Elena Vance (Super Technician)",
            email: process.env.SEED_SUPER_TECH_EMAIL || "supertech@linandscorporation.com",
            password: process.env.SEED_SUPER_TECH_PASSWORD || "SuperTechDev2026!",
            role: "SUPER_TECHNICIAN",
            maxConcurrentCalls: 10,
        });

        console.log("Development accounts ready (Technician 1, Technician 2, Admin, Super Technician)");
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
};

seed();
