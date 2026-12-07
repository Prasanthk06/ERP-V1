import bcrypt from "bcryptjs";
import { z } from "zod";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import {
    assignSessionManually,
    getTechnicianRoster,
    getSupportMetrics,
    sessionOverviewSelect
} from "../services/dispatch.service.js";

import {
    sendSlackNotification,
    escapeSlackText
} from "../services/slack.service.js";

// ==================== VALIDATION SCHEMAS ====================

const createStaffSchema = z.object({

    name: z.string()
        .trim()
        .min(2)
        .max(120),

    email: z.string()
        .trim()
        .email()
        .max(254)
        .transform(value => value.toLowerCase()),

    password: z.string()
        .min(15, "Password must be at least 15 characters")
        .refine(
            value => Buffer.byteLength(value, "utf8") <= 72,
            "Password is too long"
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

const staffStatusSchema = z.object({

    active: z.boolean().optional(),

    maxConcurrentCalls: z.number()
        .int()
        .min(1)
        .max(25)
        .optional()

}).strict().refine(

    data => Object.keys(data).length > 0,

    "At least one staff field is required"

);

const updateCustomerSchema = z.object({

    name: z.string()
        .trim()
        .min(2)
        .max(120)
        .optional(),

    email: z.string()
        .trim()
        .email()
        .max(254)
        .optional(),

    phone: z.string()
        .trim()
        .min(7)
        .max(25)
        .optional(),

    company: z.string()
        .trim()
        .max(150)
        .optional()

}).strict().refine(

    data => Object.keys(data).length > 0,

    "At least one customer field is required"

);

const assignSessionSchema = z.object({

    agentId: z.string()
        .uuid()
        .optional(),

    superTechnicianId: z.string()
        .uuid()
        .nullable()
        .optional()

}).strict();

// ==================== COMMON HELPERS ====================

function validateId(value, label = "ID") {

    const parsed = z.string()
        .uuid()
        .safeParse(value);

    if (!parsed.success) {

        throw new ApiError(
            400,
            `Invalid ${label}`
        );

    }

    return parsed.data;

}

const staffRoles = [
    "AGENT",
    "SUPER_TECHNICIAN"
];

const staffSelect = {

    id: true,
    name: true,
    email: true,
    role: true,
    active: true,
    maxConcurrentCalls: true,
    lastAssignedAt: true,
    removedAt: true,
    createdAt: true

};

const customerInvoiceSelect = {

    id: true,
    invoiceNumber: true,
    source: true,
    status: true,
    currency: true,
    billingCountry: true,
    totalAmount: true,
    supportSessionId: true,
    customerId: true,
    paymentValidityMinutes: true,
    publicTokenExpiresAt: true,
    publicTokenRevokedAt: true,
    createdAt: true,
    sentAt: true,
    paidAt: true,
    dueDate: true

};

// ==================== ADMIN DASHBOARD ====================

export const getDashboard = asyncHandler(

    async (req, res) => {

        const [

            totalCustomers,

            totalOrders,

            paidOrders,

            pendingOrders,

            activeSessions,

            pendingSessions,

            completedSessions,

            queue,

            sessions,

            technicians,

            metrics

        ] = await Promise.all([

            prisma.customer.count(),

            prisma.order.count(),

            prisma.order.count({
                where: {
                    status: "PAID"
                }
            }),

            prisma.order.count({
                where: {
                    status: "PENDING"
                }
            }),

            prisma.supportSession.count({
                where: {
                    status: "ACTIVE"
                }
            }),

            prisma.supportSession.count({
                where: {
                    status: "PENDING"
                }
            }),

            prisma.supportSession.count({
                where: {
                    status: "CLOSED"
                }
            }),

            prisma.supportSession.findMany({

                where: {
                    status: "PENDING"
                },

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "asc"
                },

                take: 100

            }),

            prisma.supportSession.findMany({

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "desc"
                },

                take: 100

            }),

            getTechnicianRoster(prisma),

            getSupportMetrics()

        ]);

        return res.status(200).json({

            success: true,

            data: {

                totalCustomers,

                totalOrders,

                paidOrders,

                pendingOrders,

                activeSessions,

                pendingSessions,

                completedSessions,

                queue,

                sessions,

                technicians,

                metrics

            }

        });

    }

);

// ==================== GET TECHNICIANS ====================

export const getTechnicians = asyncHandler(

    async (req, res) => {

        const technicians =
            await getTechnicianRoster(prisma);

        return res.status(200).json({

            success: true,

            data: technicians

        });

    }

);

// ==================== CREATE STAFF ACCOUNT ====================

export const createStaffAccount = asyncHandler(

    async (req, res) => {

        if (
            String(req.body?.role ?? "")
                .toUpperCase() === "ADMIN"
        ) {

            throw new ApiError(
                403,
                "Administrators cannot create another Admin account."
            );

        }

        const parsed =
            createStaffSchema.safeParse(req.body);

        if (!parsed.success) {

            throw new ApiError(

                400,

                parsed.error.issues[0]?.message ||
                "Invalid staff details"

            );

        }

        const {

            name,

            email,

            password,

            role,

            maxConcurrentCalls = 2

        } = parsed.data;

        const existing =
            await prisma.user.findUnique({

                where: {
                    email
                },

                select: {
                    id: true
                }

            });

        if (existing) {

            throw new ApiError(
                409,
                "An account with this email already exists"
            );

        }

        const passwordHash =
            await bcrypt.hash(password, 12);

        let created;

        try {

            created = await prisma.user.create({

                data: {

                    name,

                    email,

                    passwordHash,

                    role,

                    active: true,

                    maxConcurrentCalls

                },

                select: staffSelect

            });

        } catch (error) {

            if (error.code === "P2002") {

                throw new ApiError(
                    409,
                    "An account with this email already exists"
                );

            }

            throw error;

        }

        console.info("[SECURITY] Staff account created", {

            administratorId: req.user.id,

            staffId: created.id,

            role: created.role,

            timestamp: new Date().toISOString()

        });

        return res.status(201).json({

            success: true,

            message: "Staff account created successfully",

            data: created

        });

    }

);

// ==================== UPDATE STAFF ACCOUNT ====================

export const updateStaffAccountStatus = asyncHandler(

    async (req, res) => {

        const staffId = validateId(
            req.params.id,
            "employee ID"
        );

        const parsed =
            staffStatusSchema.safeParse(req.body);

        if (!parsed.success) {

            throw new ApiError(

                400,

                parsed.error.issues[0]?.message ||
                "Invalid update payload"

            );

        }

        if (staffId === req.user.id) {

            throw new ApiError(
                403,
                "You cannot modify your own account here"
            );

        }

        const updated = await prisma.$transaction(

            async tx => {

                const staff = await tx.user.findFirst({

                    where: {

                        id: staffId,

                        removedAt: null,

                        role: {
                            in: staffRoles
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

                // Prevent disabling staff while
                // they are handling active sessions.

                if (parsed.data.active === false) {

                    const activeSessions =
                        await tx.supportSession.count({

                            where: {

                                status: "ACTIVE",

                                OR: [

                                    {
                                        agentId: staffId
                                    },

                                    {
                                        superTechnicianId: staffId
                                    }

                                ]

                            }

                        });

                    if (activeSessions > 0) {

                        throw new ApiError(

                            409,

                            "Complete the employee's active support sessions before disabling the account."

                        );

                    }

                }

                const result =
                    await tx.user.updateMany({

                        where: {

                            id: staffId,

                            removedAt: null,

                            role: {
                                in: staffRoles
                            }

                        },

                        data: {

                            ...(parsed.data.active !== undefined
                                ? {
                                    active:
                                        parsed.data.active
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

                    select: staffSelect

                });

            },

            {
                isolationLevel: "Serializable"
            }

        );

        if (!updated.active) {

            req.app
                .get("supportSocket")
                ?.in(`support-staff:${staffId}`)
                .disconnectSockets(true);

        }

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

// ==================== REMOVE STAFF ACCOUNT ====================

export const deleteStaffAccount = asyncHandler(

    async (req, res) => {

        const staffId = validateId(
            req.params.id,
            "employee ID"
        );

        if (staffId === req.user.id) {

            throw new ApiError(
                403,
                "You cannot remove your own account"
            );

        }

        const removedAt = new Date();

        const staff = await prisma.$transaction(

            async tx => {

                const existing = await tx.user.findFirst({

                    where: {

                        id: staffId,

                        removedAt: null,

                        role: {
                            in: staffRoles
                        }

                    },

                    select: {

                        id: true,

                        name: true,

                        role: true

                    }

                });

                if (!existing) {

                    throw new ApiError(
                        404,
                        "Staff account not found"
                    );

                }

                const activeSessions =
                    await tx.supportSession.count({

                        where: {

                            status: "ACTIVE",

                            OR: [

                                {
                                    agentId: staffId
                                },

                                {
                                    superTechnicianId: staffId
                                }

                            ]

                        }

                    });

                if (activeSessions > 0) {

                    throw new ApiError(

                        409,

                        "Staff member has active support sessions. Complete those sessions before removing the account."

                    );

                }

                const result =
                    await tx.user.updateMany({

                        where: {

                            id: staffId,

                            removedAt: null,

                            role: {
                                in: staffRoles
                            }

                        },

                        data: {

                            active: false,

                            removedAt

                        }

                    });

                if (result.count !== 1) {

                    throw new ApiError(
                        409,
                        "Staff account could not be removed"
                    );

                }

                return existing;

            },

            {
                isolationLevel: "Serializable"
            }

        );

        req.app
            .get("supportSocket")
            ?.in(`support-staff:${staffId}`)
            .disconnectSockets(true);

        console.info("[SECURITY] Staff account removed", {

            administratorId: req.user.id,

            staffId,

            role: staff.role,

            timestamp: removedAt.toISOString()

        });

        return res.status(200).json({

            success: true,

            message:
                `${staff.name} removed from staff roster`

        });

    }

);

// ==================== ADMIN MANUAL DISPATCH ====================

export const assignSupportSession = asyncHandler(

    async (req, res) => {

        const sessionId = validateId(
            req.params.id,
            "support session ID"
        );

        const parsed =
            assignSessionSchema.safeParse(req.body);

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

            sessionId,

            agentId,

            superTechnicianId

        });

        // Disconnect previously assigned agent
        // if reassignment is permitted by dispatch service.

        if (

            employeeNewlyAssigned &&

            previousAgentId &&

            previousAgentId !== session.agentId

        ) {

            req.app
                .get("supportSocket")
                ?.in(
                    `support-staff:${previousAgentId}:${session.id}`
                )
                .disconnectSockets(true);

        }

        // ==================== SLACK NOTIFICATIONS ====================

        try {

            const customerNumber =
                session.customer?.customerNumber ??
                "Unavailable";

            const employeeName = escapeSlackText(

                session.agent?.name ||
                "Not assigned"

            );

            const superTechnicianName = escapeSlackText(

                session.superTechnician?.name ||
                "Not assigned"

            );

            const adminName = escapeSlackText(

                req.user?.name ||
                "Administrator"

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

                session.category ||

                "Unavailable";

            const assistanceMode =

                modeLabels[session.mode] ||

                session.mode ||

                "Unavailable";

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

                    `*Assigned At (UTC):* ${
                        session.assignedAt?.toISOString() ||
                        new Date().toISOString()
                    }`,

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

                    `*Escalated At (UTC):* ${
                        session.escalatedAt?.toISOString() ||
                        new Date().toISOString()
                    }`,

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

                error.code ||
                "SLACK_NOTIFICATION_FAILED"

            );

        }

        return res.status(200).json({

            success: true,

            message:
                "Support session assigned successfully by administrator",

            data: session

        });

    }

);

// ==================== GET CUSTOMERS ====================

export const getCustomers = asyncHandler(

    async (req, res) => {

        const customers =
            await prisma.customer.findMany({

                include: {

                    orders: {

                        select: {

                            id: true,

                            amount: true,

                            status: true

                        }

                    },

                    supportSessions: {

                        select: sessionOverviewSelect,

                        orderBy: {
                            createdAt: "desc"
                        }

                    },

                    invoices: {

                        select: customerInvoiceSelect,

                        orderBy: {
                            createdAt: "desc"
                        }

                    }

                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 100

            });

        return res.status(200).json({

            success: true,

            data: customers

        });

    }

);

// ==================== UPDATE CUSTOMER RECORD ====================

export const updateCustomerRecord = asyncHandler(

    async (req, res) => {

        const customerId = validateId(

            req.params.id,

            "customer ID"

        );

        const parsed =
            updateCustomerSchema.safeParse(req.body);

        if (!parsed.success) {

            throw new ApiError(

                400,

                parsed.error.issues[0]?.message ||
                "Invalid customer fields"

            );

        }

        const updated = await prisma.$transaction(

            async tx => {

                const existing =
                    await tx.customer.findUnique({

                        where: {
                            id: customerId
                        },

                        select: {

                            id: true,

                            userId: true,

                            email: true

                        }

                    });

                if (!existing) {

                    throw new ApiError(
                        404,
                        "Customer not found"
                    );

                }

                // Registered user email changes
                // require a separate verified account update.

                if (

                    existing.userId &&

                    parsed.data.email !== undefined &&

                    parsed.data.email !== existing.email

                ) {

                    throw new ApiError(

                        409,

                        "Email changes for registered customers require a separate verified account update"

                    );

                }

                return tx.customer.update({

                    where: {
                        id: existing.id
                    },

                    data: parsed.data

                });

            },

            {
                isolationLevel: "Serializable"
            }

        );

        console.info("[SECURITY] Customer record updated", {

            administratorId: req.user.id,

            customerId: updated.id,

            updatedFields: Object.keys(parsed.data),

            timestamp: new Date().toISOString()

        });

        return res.status(200).json({

            success: true,

            message: "Customer updated",

            data: updated

        });

    }

);

// ==================== GET CUSTOMER DETAILS ====================

export const getCustomerDetails = asyncHandler(

    async (req, res) => {

        const customerId = validateId(

            req.params.id,

            "customer ID"

        );

        const customer =
            await prisma.customer.findUnique({

                where: {
                    id: customerId
                },

                include: {

                    orders: true,

                    supportSessions: {

                        select: {

                            ...sessionOverviewSelect,

                            invoices: {

                                select: {

                                    id: true,

                                    invoiceNumber: true,

                                    status: true,

                                    totalAmount: true,

                                    currency: true,

                                    paidAt: true,

                                    createdAt: true,

                                    dueDate: true,

                                    source: true,

                                    publicTokenExpiresAt: true

                                },

                                where: {

                                    status: {
                                        not: "CANCELLED"
                                    }

                                },

                                orderBy: {
                                    createdAt: "desc"
                                }

                            }

                        },

                        orderBy: {
                            createdAt: "desc"
                        }

                    },

                    // Includes standalone invoices.

                    invoices: {

                        select: customerInvoiceSelect,

                        orderBy: {
                            createdAt: "desc"
                        }

                    }

                }

            });

        if (!customer) {

            throw new ApiError(
                404,
                "Customer not found"
            );

        }

        return res.status(200).json({

            success: true,

            data: customer

        });

    }

);

// ==================== GET ORDERS ====================

export const getOrders = asyncHandler(

    async (req, res) => {

        const [orders, invoices] =
            await Promise.all([

                prisma.order.findMany({

                    include: {

                        customer: true,

                        service: true

                    },

                    orderBy: {
                        createdAt: "desc"
                    },

                    take: 100

                }),

                prisma.invoice.findMany({

                    select: {

                        ...customerInvoiceSelect,

                        subtotal: true,

                        taxAmount: true,

                        discount: true,

                        notes: true,

                        serviceDiagnosis: true,

                        items: true,

                        customer: {

                            select: {

                                id: true,

                                customerNumber: true,

                                name: true,

                                email: true,

                                phone: true,

                                company: true

                            }

                        },

                        createdBy: {

                            select: {

                                id: true,

                                name: true,

                                role: true

                            }

                        },

                        supportSession: {

                            select: sessionOverviewSelect

                        }

                    },

                    orderBy: {
                        createdAt: "desc"
                    },

                    take: 100

                })

            ]);

        return res.status(200).json({

            success: true,

            data: {

                orders,

                invoices

            }

        });

    }

);

// ==================== GET PAYMENTS ====================

export const getPayments = asyncHandler(

    async (req, res) => {

        const payments =
            await prisma.payment.findMany({

                include: {

                    order: {

                        include: {

                            customer: true,

                            service: true

                        }

                    }

                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 100

            });

        return res.status(200).json({

            success: true,

            data: payments

        });

    }

);

// ==================== GET ONBOARDING RECORDS ====================

export const getOnboardingRecords = asyncHandler(

    async (req, res) => {

        const sessions =
            await prisma.supportSession.findMany({

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "desc"
                },

                take: 100

            });

        return res.status(200).json({

            success: true,

            data: sessions

        });

    }

);

// ==================== GET SUPPORT SESSIONS ====================

export const getSupportSessions = asyncHandler(

    async (req, res) => {

        const sessions =
            await prisma.supportSession.findMany({

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "desc"
                },

                take: 150

            });

        return res.status(200).json({

            success: true,

            data: sessions

        });

    }

);

// ==================== GET SUPPORT CONVERSATION ====================

export const getConversation = asyncHandler(

    async (req, res) => {

        const sessionId = validateId(

            req.params.id,

            "support session ID"

        );

        const session =
            await prisma.supportSession.findUnique({

                where: {
                    id: sessionId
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

                    {
                        createdAt: "desc"
                    },

                    {
                        id: "desc"
                    }

                ],

                take: 200

            });

        return res.status(200).json({

            success: true,

            data: messages.reverse()

        });

    }

);

// ==================== GET NOTIFICATION LOGS ====================

export const getNotificationLogs = asyncHandler(

    async (req, res) => {

        const logs =
            await prisma.notificationLog.findMany({

                orderBy: {
                    createdAt: "desc"
                },

                take: 50

            });

        return res.status(200).json({

            success: true,

            data: logs

        });

    }

);
