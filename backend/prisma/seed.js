import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../src/config/prisma.js";

const seed = async () => {

    try {

        if (process.env.NODE_ENV !== "development") {
            throw new Error("Development seed only");
        }

        const email = process.env.SEED_AGENT_EMAIL;
        const password = process.env.SEED_AGENT_PASSWORD;

        if (!email || !password || password.length < 12 ||
            Buffer.byteLength(password, "utf8") > 72) {
            throw new Error("Invalid employee credentials");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const agent = await prisma.user.upsert({

            where: {
                email: email.toLowerCase()
            },

            update: {},

            create: {
                name: "Test Employee",
                email: email.toLowerCase(),
                passwordHash,
                role: "AGENT",
                active: true
            }

        });

        if (agent.role !== "AGENT") {
            throw new Error("Email belongs to a different role");
        }

        console.log("Employee account ready");

    } catch (error) {

        console.error(error.message);
        process.exitCode = 1;

    } finally {

        await prisma.$disconnect();

    }

};

seed();