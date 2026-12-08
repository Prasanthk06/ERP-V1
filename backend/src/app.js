import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import prisma from "./config/prisma.js";

// ==================== ROUTE IMPORTS ====================

import authRoutes from "./routes/auth.routes.js";
import serviceRoutes from "./routes/service.route.js";
import orderRoutes from "./routes/order.routes.js";
import paymentRoutes from "./routes/payment.route.js";
import webhookRoutes from "./routes/webhook.route.js";
import onboardingRoutes from "./routes/onboarding.route.js";
//import supportRoutes from "./routes/support.route.js";
import agentRoutes from "./routes/agent.route.js";
import adminRoutes from "./routes/admin.route.js";
import superTechRoutes from "./routes/super-tech.route.js";
import invoiceRoutes from "./routes/invoice.route.js";

// ==================== ERROR MIDDLEWARE ====================

import {
    notFound,
    errorHandler
} from "./middleware/error.middleware.js";

// ==================== INITIALIZATION ====================

const app = express();

app.disable("x-powered-by");

// ==================== GLOBAL MIDDLEWARE ====================

app.use(helmet());

app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({
    limit: "100kb"
}));

app.use(express.urlencoded({
    extended: false,
    limit: "100kb"
}));

// ==================== RATE LIMITING ====================

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests. Try again later."
    }
});

const supportLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many support requests."
    }
});

// ==================== CORS ====================

app.use(cors({
    origin: [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:8085"
    ],
    credentials: true,
    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],
    allowedHeaders: [
        "Content-Type",
        "Authorization"
    ]
}));

// ==================== HEALTH CHECK ====================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Backend is running"
    });
});

// ==================== DATABASE READINESS ====================

app.get("/api/ready", async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;

        res.status(200).json({
            success: true,
            database: "Connected"
        });

    } catch (error) {
        res.status(503).json({
            success: false,
            database: "Unavailable"
        });
    }
});

// ==================== AUTHENTICATION ====================

app.use("/api/auth", apiLimiter, authRoutes);

// ==================== SERVICES ====================

app.use("/api/services", apiLimiter, serviceRoutes);

// ==================== ORDERS ====================

app.use("/api/orders", apiLimiter, orderRoutes);

// ==================== PAYMENTS ====================

app.use("/api/checkout", apiLimiter, paymentRoutes);

// ==================== PAYPAL WEBHOOK ====================

app.use("/api/webhooks", webhookRoutes);

// ==================== QUESTIONNAIRE ====================

app.use("/api/onboarding", apiLimiter, onboardingRoutes);



// ==================== CUSTOMER SUPPORT ====================

//app.use("/api/support", supportLimiter, supportRoutes);

// ==================== AGENT MANAGEMENT ====================

app.use("/api/agent", supportLimiter, agentRoutes);

// ==================== ADMIN DISPATCH & PORTAL ====================

app.use("/api/admin", apiLimiter, adminRoutes);
app.use("/api/super-tech", apiLimiter, superTechRoutes);

// ==================== INVOICE MANAGEMENT =================

app.use("/api/invoices", apiLimiter, invoiceRoutes);

// ==================== ERROR HANDLING ====================

app.use(notFound);

app.use(errorHandler);

// ==================== EXPORT ====================

export default app;
