import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
    assignSessionManually,
    getTechnicianRoster,
    sessionOverviewSelect,
} from "../services/dispatch.service.js";

import {
    sendSlackNotification,
    escapeSlackText
} from "../services/slack.service.js";


const createStaffSchema = z.object({

    name: z.string()
        .trim()
        .min(2)
        .max(100),

    email: z.string()
        .trim()
        .max(254)
        .email()
        .transform(value => value.toLowerCase()),

    password: z.string()

        .min(
            15,
            "Password must be at least 15 characters"
        )

        .refine(
            value => Buffer.byteLength(
                value,
                "utf8"
            ) <= 72,
            "Password is too long"
        )

        .refine(
            value => !value.includes("\0"),
            "Invalid password"
        ),

    role: z.enum([
        "AGENT",
        "SUPER_TECHNICIAN"
    ]),

    maxConcurrentCalls: z.number()
        .int()
        .min(1)
        .max(25)
        .optional()

}).strict();


const assignSessionSchema = z.object({

    agentId: z.string().uuid().optional(),

    superTechnicianId:
        z.string().uuid().nullable().optional(),

    force: z.literal(false).optional(),

}).strict();


const staffStatusSchema = z.object({

    active: z.boolean().optional(),

    maxConcurrentCalls: z.number()
        .int()
        .min(1)
        .max(25)
        .optional()

}).strict().refine(

    value =>
        value.active !== undefined ||
        value.maxConcurrentCalls !== undefined,

    {
        message: "At least one update field is required"
    }

);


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

    console.info("[SECURITY] Staff account created", {

    administratorId: req.user.id,

    staffId: created.id,

    role: created.role,

    timestamp: new Date().toISOString()

   });

    res.status(201).json({
        success: true,
        message: "Staff account created successfully",
        data: created,
    });
});


// ==================== UPDATE STAFF ACCOUNT ====================

export const updateStaffAccountStatus = asyncHandler(
    async (req, res) => {

        const idResult = z.string().uuid().safeParse(
            req.params.id
        );

        if (!idResult.success) {

            throw new ApiError(
                400,
                "Invalid employee ID"
            );

        }

        const parsed = staffStatusSchema.safeParse(
            req.body
        );

        if (!parsed.success) {

            throw new ApiError(
                400,
                parsed.error.issues[0]?.message ||
                "Invalid update payload"
            );

        }

        const staffId = idResult.data;

        // Prevent modification of the acting account.

        if (staffId === req.user.id) {

            throw new ApiError(
                403,
                "You cannot modify your own account here"
            );

        }

        // ==================== SECURE STAFF UPDATE ====================

        const updated = await prisma.$transaction(
            async tx => {

                const staff =
                    await tx.user.findFirst({

                        where: {

                            id: staffId,

                            role: {
                                in: [
                                    "AGENT",
                                    "SUPER_TECHNICIAN"
                                ]
                            }

                        },

                        select: {

                            id: true,
                            active: true,
                            role: true

                        }

                    });

                if (!staff) {

                    throw new ApiError(
                        404,
                        "Staff account not found"
                    );

                }

                const result =
                    await tx.user.updateMany({

                        where: {

                            id: staffId,

                            role: {
                                in: [
                                    "AGENT",
                                    "SUPER_TECHNICIAN"
                                ]
                            }

                        },

                        data: {

                            ...(parsed.data.active !== undefined
                                ? {
                                    active: parsed.data.active
                                }
                                : {}
                            ),

                            ...(parsed.data.maxConcurrentCalls !== undefined
                                ? {
                                    maxConcurrentCalls:
                                        parsed.data.maxConcurrentCalls
                                }
                                : {}
                            )

                        }

                    });

                if (result.count !== 1) {

                    throw new ApiError(
                        409,
                        "Staff account could not be updated"
                    );

                }

                return tx.user.findUnique({

                    where: {
                        id: staffId
                    },

                    select: {

                        id: true,
                        name: true,
                        email: true,
                        role: true,
                        active: true,
                        maxConcurrentCalls: true

                    }

                });

            }
        );

        // ==================== ADMIN ACTIVITY LOG ====================

        console.info("[SECURITY] Staff account updated", {

            administratorId: req.user.id,

            staffId: updated.id,

            active: updated.active,

            maxConcurrentCalls:
                updated.maxConcurrentCalls,

            timestamp: new Date().toISOString()

        });

        return res.status(200).json({

            success: true,

            data: updated

        });

    }
);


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

            superTechnicianNewlyAssigned

        } = await assignSessionManually({

            sessionId: req.params.id,

            agentId,

            superTechnicianId

        });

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


// ==================== GET SUPPORT CONVERSATION ====================

export const getConversation = asyncHandler(
    async (req, res) => {

        const idResult = z.string().uuid().safeParse(
            req.params.id
        );

        if (!idResult.success) {

            throw new ApiError(
                400,
                "Invalid support session ID"
            );

        }

        const session =
            await prisma.supportSession.findUnique({

                where: {
                    id: idResult.data
                },

                select: {
                    id: true
                }

            });

        if (!session) {

            throw new ApiError(
                404,
                "Support session not found"
            );

        }

        const messages =
            await prisma.message.findMany({

                where: {
                    sessionId: session.id
                },

                include: {

                    sender: {

                        select: {
                            id: true,
                            name: true,
                            role: true
                        }

                    }

                },

                orderBy: [
                    { createdAt: "desc" },
                    { id: "desc" }
                ],

                take: 200

            });

        return res.status(200).json({

            success: true,

            data: messages.reverse()

        });

    }
);


export const getNotificationLogs = asyncHandler(async (req, res) => {
    const logs = await prisma.notificationLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
    });

    res.status(200).json({ success: true, data: logs });
});
