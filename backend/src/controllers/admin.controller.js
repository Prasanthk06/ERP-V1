import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
    assignSessionManually,
    getTechnicianRoster,
    getSupportMetrics,
    sessionOverviewSelect,
} from "../services/dispatch.service.js";

import {
    sendSlackNotification,
    escapeSlackText
} from "../services/slack.service.js";

const createStaffSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z
        .string()
        .min(12, "Password must be at least 12 characters")
        .refine((val) => Buffer.byteLength(val, "utf8") <= 72, "Password too long"),
    role: z.enum(["AGENT", "SUPER_TECHNICIAN"]),
    maxConcurrentCalls: z.number().int().min(1).max(25).optional(),
});

const updateCustomerSchema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().min(7).max(25).optional(),
    company: z.string().trim().max(150).optional(),
}).strict();

const assignSessionSchema = z.object({

    agentId: z.string().uuid().optional(),

    superTechnicianId:
        z.string().uuid().nullable().optional(),

    force: z.literal(false).optional(),

}).strict();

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
        billingSessions,
        technicians,
        metrics,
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
        prisma.supportSession.findMany({
            where: { status: "BILLING" },
            select: sessionOverviewSelect,
            orderBy: { updatedAt: "desc" },
            take: 30,
        }),
        getTechnicianRoster(prisma),
        getSupportMetrics(),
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
            billingSessions,
            technicians,
            metrics,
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
    if (String(req.body?.role ?? "").toUpperCase() === "ADMIN") {
        throw new ApiError(403, "Administrators cannot create another Admin account.");
    }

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
        where: {
            id: req.params.id,
            removedAt: null,
            role: { in: ["AGENT", "SUPER_TECHNICIAN"] },
        },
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

export const deleteStaffAccount = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (req.user?.id === id) {
        throw new ApiError(400, "You cannot remove your own active administrator account.");
    }

    const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true, name: true },
    });

    if (!existing) {
        throw new ApiError(404, "Staff account not found");
    }

    if (!["AGENT", "SUPER_TECHNICIAN"].includes(existing.role)) {
        throw new ApiError(403, "Only staff accounts can be removed.");
    }

    await prisma.$transaction(async (tx) => {
        const removed = await tx.user.updateMany({
            where: { id, removedAt: null },
            data: { active: false, removedAt: new Date() },
        });
        if (removed.count && existing.role === "SUPER_TECHNICIAN") {
            await tx.supportSession.updateMany({
                where: { superTechnicianId: id, status: "ACTIVE" },
                data: { superTechnicianId: null, escalatedAt: null },
            });
        }
    });
    req.app.get("supportSocket")?.in(`support-staff:${id}`).disconnectSockets(true);

    res.status(200).json({
        success: true,
        message: `${existing.name} removed from staff roster`,
    });
});

// ==================== ADMIN SESSION DISPATCH & ROUND ROBIN ====================

// ==================== ADMIN MANUAL DISPATCH ====================


// ==================== ADMIN MANUAL DISPATCH ====================

export const assignSupportSession = asyncHandler(
    async (req, res) => {

        const parsed = assignSessionSchema.safeParse(
            req.body
        );

        if (!parsed.success) {

            throw new ApiError(
                400,
                parsed.error.issues[0]?.message ||
                "Invalid assignment request"
            );

        }

        const {
            agentId,
            superTechnicianId
        } = parsed.data;

        if (
            !agentId &&
            superTechnicianId === undefined
        ) {

            throw new ApiError(
                400,
                "Select an employee or super technician"
            );

        }

        // ==================== ASSIGN SESSION ====================

        const {

            session,

            employeeNewlyAssigned,
            previousAgentId,

            superTechnicianNewlyAssigned

        } = await assignSessionManually({

            sessionId: req.params.id,

            agentId,

            superTechnicianId

        });

        if (employeeNewlyAssigned && previousAgentId) {
            req.app.get("supportSocket")?.in(`support-staff:${previousAgentId}:${session.id}`).disconnectSockets(true);
        }

        // ==================== SLACK NOTIFICATIONS ====================

        try {

            const customerNumber =
                session.customer?.customerNumber ??
                "Unavailable";

            const employeeName = escapeSlackText(
                session.agent?.name || "Not assigned"
            );

            const superTechnicianName = escapeSlackText(
                session.superTechnician?.name ||
                "Not assigned"
            );

            const adminName = escapeSlackText(
                req.user?.name || "Administrator"
            );

            const serviceLabels = {

                PRINTER: "Printer Support",

                SERVER: "Server Support",

                WIFI: "Wi-Fi Support"

            };

            const modeLabels = {

                VOICE: "Voice Assistance",

                SCREEN_SHARE: "Screen Sharing",

                REMOTE_ACCESS: "Remote Assistance"

            };

            const serviceName =
                serviceLabels[session.category] ||
                session.category;

            const assistanceMode =
                modeLabels[session.mode] ||
                session.mode;

            // ==================== EMPLOYEE ASSIGNED ====================

            if (employeeNewlyAssigned) {

                const employeeMessage = [

                    ":technologist: *Employee Successfully Assigned*",

                    "",

                    "*CUSTOMER DETAILS*",

                    `*Customer ID:* ${customerNumber}`,

                    `*Session ID:* ${session.id}`,

                    `*Service:* ${serviceName}`,

                    `*Assistance Mode:* ${assistanceMode}`,

                    "",

                    "*ASSIGNMENT DETAILS*",

                    `*Assigned Employee:* ${employeeName}`,

                    `*Employee ID:* ${session.agentId}`,

                    `*Assigned By:* ${adminName}`,

                    `*Session Status:* ${session.status}`,

                    `*Assigned At (UTC):* ${session.assignedAt?.toISOString() || new Date().toISOString()}`,

                    "",

                    "_Lin & S ERP — Employee Dispatch_"

                ].join("\n");

                void sendSlackNotification(
                    employeeMessage,
                    "ERP"
                ).catch(() => {

                    console.error(
                        "[Slack] Employee assignment notification failed."
                    );

                });

            }

            // ==================== SUPER TECHNICIAN ASSIGNED ====================

            if (superTechnicianNewlyAssigned) {

                const escalationMessage = [

                    ":rotating_light: *Support Session Escalated*",

                    "",

                    "*CUSTOMER DETAILS*",

                    `*Customer ID:* ${customerNumber}`,

                    `*Session ID:* ${session.id}`,

                    `*Service:* ${serviceName}`,

                    `*Assistance Mode:* ${assistanceMode}`,

                    "",

                    "*ESCALATION DETAILS*",

                    `*Assigned Employee:* ${employeeName}`,

                    `*Super Technician:* ${superTechnicianName}`,

                    `*Super Technician ID:* ${session.superTechnicianId}`,

                    `*Escalated By:* ${adminName}`,

                    `*Session Status:* ${session.status}`,

                    `*Escalated At (UTC):* ${session.escalatedAt?.toISOString() || new Date().toISOString()}`,

                    "",

                    "_Lin & S ERP — Technical Escalation_"

                ].join("\n");

                void sendSlackNotification(
                    escalationMessage,
                    "ERP"
                ).catch(() => {

                    console.error(
                        "[Slack] Escalation notification failed."
                    );

                });

            }

        } catch (error) {

            console.error(
                "[Slack] Unable to prepare assignment notification:",
                error.code || "SLACK_NOTIFICATION_FAILED"
            );

        }

        // ==================== FINAL RESPONSE ====================

        res.status(200).json({

            success: true,

            message:
                "Support session assigned successfully by administrator",

            data: session

        });

    }
);


// ==================== CRM RESOURCES ====================

export const getCustomers = asyncHandler(async (req, res) => {
    const customers = await prisma.customer.findMany({
        include: {
            orders: { select: { id: true, amount: true, status: true } },
            supportSessions: {
                select: {
                    ...sessionOverviewSelect,
                },
                orderBy: { createdAt: "desc" },
            },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.status(200).json({ success: true, data: customers });
});

export const updateCustomerRecord = asyncHandler(async (req, res) => {
    const parsed = updateCustomerSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid customer fields");
    }

    const existing = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!existing) {
        throw new ApiError(404, "Customer not found");
    }

    const updated = await prisma.customer.update({
        where: { id: req.params.id },
        data: parsed.data,
    });

    res.status(200).json({ success: true, message: "Customer updated", data: updated });
});

export const getCustomerDetails = asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
        where: { id: req.params.id },
        include: {
            orders: true,
            supportSessions: {
                select: {
                    ...sessionOverviewSelect,
                    invoices: {
                        select: { ...sessionOverviewSelect.invoices.select, dueDate: true },
                        orderBy: { createdAt: "desc" },
                    },
                },
                orderBy: { createdAt: "desc" },
            },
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
        where: { status: { not: "BILLING" } },
        select: sessionOverviewSelect,
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.status(200).json({ success: true, data: sessions });
});

export const getSupportSessions = asyncHandler(async (req, res) => {
    const sessions = await prisma.supportSession.findMany({
        where: { status: { not: "BILLING" } },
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
