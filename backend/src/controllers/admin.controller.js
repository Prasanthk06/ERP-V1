import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
    assignSessionManually,
    autoAssignRoundRobin,
    getTechnicianRoster,
    sessionOverviewSelect,
} from "../services/dispatch.service.js";

const createStaffSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z
        .string()
        .min(12, "Password must be at least 12 characters")
        .refine((val) => Buffer.byteLength(val, "utf8") <= 72, "Password too long"),
    role: z.enum(["AGENT", "SUPER_TECHNICIAN", "ADMIN"]),
    maxConcurrentCalls: z.number().int().min(1).max(25).optional(),
});

const assignSessionSchema = z.object({
    agentId: z.string().uuid().optional(),
    superTechnicianId: z.string().uuid().nullable().optional(),
    force: z.boolean().optional(),
});

const staffStatusSchema = z.object({
    active: z.boolean().optional(),
    maxConcurrentCalls: z.number().int().min(1).max(25).optional(),
});

// ==================== DASHBOARD & DISPATCH OVERVIEW ====================

export const getDashboard = asyncHandler(async (req, res) => {
    const [
        totalCustomers,
        totalOrders,
        pendingCount,
        activeCount,
        closedCount,
        revenueAgg,
        queue,
        sessions,
        technicians,
    ] = await Promise.all([
        prisma.customer.count(),
        prisma.order.count(),
        prisma.supportSession.count({ where: { status: "PENDING" } }),
        prisma.supportSession.count({ where: { status: "ACTIVE" } }),
        prisma.supportSession.count({ where: { status: "CLOSED" } }),
        prisma.payment.aggregate({
            where: { status: "COMPLETED" },
            _sum: { amount: true },
        }),
        prisma.supportSession.findMany({
            where: {
                status: "PENDING",
                guestTokenExpiresAt: { gt: new Date() },
            },
            select: sessionOverviewSelect,
            orderBy: { createdAt: "asc" },
            take: 100,
        }),
        prisma.supportSession.findMany({
            where: { status: { in: ["ACTIVE", "CLOSED"] } },
            select: sessionOverviewSelect,
            orderBy: { createdAt: "desc" },
            take: 100,
        }),
        getTechnicianRoster(prisma),
    ]);

    res.status(200).json({
        success: true,
        data: {
            kpis: {
                totalCustomers,
                totalOrders,
                pendingCount,
                activeCount,
                closedCount,
                totalRevenue: Number(revenueAgg._sum.amount ?? 0),
            },
            queue,
            sessions,
            technicians,
        },
    });
});

// ==================== TECHNICIAN ROSTER & MANAGEMENT ====================

export const getTechnicians = asyncHandler(async (req, res) => {
    const roster = await getTechnicianRoster(prisma);
    res.status(200).json({
        success: true,
        data: roster,
    });
});

export const createStaffAccount = asyncHandler(async (req, res) => {
    const parsed = createStaffSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid staff details");
    }

    const { name, email, password, role, maxConcurrentCalls } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
        throw new ApiError(409, "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await prisma.user.create({
        data: {
            name,
            email: normalizedEmail,
            passwordHash,
            role,
            active: true,
            maxConcurrentCalls: maxConcurrentCalls ?? (role === "AGENT" ? 2 : 10),
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            active: true,
            maxConcurrentCalls: true,
            createdAt: true,
        },
    });

    res.status(201).json({
        success: true,
        message: "Staff account created successfully",
        data: created,
    });
});

export const updateStaffAccountStatus = asyncHandler(async (req, res) => {
    const parsed = staffStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid update payload");
    }

    const updated = await prisma.user.update({
        where: { id: req.params.id },
        data: {
            ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
            ...(parsed.data.maxConcurrentCalls !== undefined
                ? { maxConcurrentCalls: parsed.data.maxConcurrentCalls }
                : {}),
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            active: true,
            maxConcurrentCalls: true,
        },
    });

    res.status(200).json({
        success: true,
        data: updated,
    });
});

// ==================== ADMIN SESSION DISPATCH & ROUND ROBIN ====================

export const assignSupportSession = asyncHandler(async (req, res) => {
    const parsed = assignSessionSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid assignment request");
    }

    const { agentId, superTechnicianId, force = true } = parsed.data;

    if (!agentId && superTechnicianId === undefined) {
        throw new ApiError(400, "Provide a technician or super technician to assign");
    }

    const session = await assignSessionManually({
        sessionId: req.params.id,
        agentId,
        superTechnicianId,
        force,
    });

    res.status(200).json({
        success: true,
        message: "Support session assigned successfully",
        data: session,
    });
});

export const autoAssignSupportSession = asyncHandler(async (req, res) => {
    const result = await autoAssignRoundRobin(req.params.id);

    if (!result.assigned) {
        throw new ApiError(
            409,
            "All technicians are currently at capacity. Use manual assignment to override."
        );
    }

    res.status(200).json({
        success: true,
        message: "Session assigned to next available technician via round-robin",
        data: result.session,
    });
});

// ==================== CRM RESOURCES ====================

export const getCustomers = asyncHandler(async (req, res) => {
    const customers = await prisma.customer.findMany({
        include: {
            orders: { select: { id: true, amount: true, status: true } },
            supportSessions: {
                select: { id: true, status: true, category: true, createdAt: true },
                orderBy: { createdAt: "desc" },
            },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.status(200).json({ success: true, data: customers });
});

export const getCustomerDetails = asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
        where: { id: req.params.id },
        include: {
            orders: true,
            supportSessions: { select: sessionOverviewSelect },
        },
    });

    if (!customer) {
        throw new ApiError(404, "Customer not found");
    }

    res.status(200).json({ success: true, data: customer });
});

export const getOrders = asyncHandler(async (req, res) => {
    const [orders, invoices] = await Promise.all([
        prisma.order.findMany({
            include: { customer: true, service: true },
            orderBy: { createdAt: "desc" },
            take: 100,
        }),
        prisma.invoice.findMany({
            include: {
                items: true,
                supportSession: { select: sessionOverviewSelect },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
        }),
    ]);

    res.status(200).json({ success: true, data: { orders, invoices } });
});

export const getPayments = asyncHandler(async (req, res) => {
    const payments = await prisma.payment.findMany({
        include: {
            order: { include: { customer: true, service: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.status(200).json({ success: true, data: payments });
});

export const getOnboardingRecords = asyncHandler(async (req, res) => {
    const sessions = await prisma.supportSession.findMany({
        select: sessionOverviewSelect,
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.status(200).json({ success: true, data: sessions });
});

export const getSupportSessions = asyncHandler(async (req, res) => {
    const sessions = await prisma.supportSession.findMany({
        select: sessionOverviewSelect,
        orderBy: { createdAt: "desc" },
        take: 150,
    });

    res.status(200).json({ success: true, data: sessions });
});

export const getConversation = asyncHandler(async (req, res) => {
    const messages = await prisma.message.findMany({
        where: { sessionId: req.params.id },
        include: { sender: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
    });

    res.status(200).json({ success: true, data: messages });
});

export const getNotificationLogs = asyncHandler(async (req, res) => {
    const logs = await prisma.notificationLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
    });

    res.status(200).json({ success: true, data: logs });
});
