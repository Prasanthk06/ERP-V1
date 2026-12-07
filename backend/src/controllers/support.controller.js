
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { z } from "zod";

import {
    getSupportMetrics,
    sessionOverviewSelect
} from "../services/dispatch.service.js";

// ==================== VALIDATION SCHEMAS ====================

const uuidSchema = z.string().uuid();

const diagnosisSchema = z.object({
    diagnosis: z.string()
        .trim()
        .min(5)
        .max(10000)
}).strict();

const editSessionSchema = z.object({

    customerName: z.string()
        .trim()
        .min(2)
        .max(120)
        .optional(),

    customerEmail: z.string()
        .trim()
        .email()
        .max(254)
        .transform(value => value.toLowerCase())
        .optional(),

    customerPhone: z.string()
        .trim()
        .min(7)
        .max(25)
        .optional(),

    issue: z.string()
        .trim()
        .min(3)
        .max(10000)
        .optional(),

    diagnosis: z.string()
        .trim()
        .min(5)
        .max(10000)
        .optional()

}).strict().refine(
    data => Object.keys(data).length > 0,
    "At least one field is required"
);

// ==================== STAFF ACCESS CONTROL ====================

function verifyStaff(user) {

    if (!user || !user.active || user.removedAt) {

        throw new ApiError(
            401,
            "Authentication required"
        );

    }

    if (
        ![
            "ADMIN",
            "AGENT",
            "SUPER_TECHNICIAN"
        ].includes(user.role)
    ) {

        throw new ApiError(
            403,
            "Access denied"
        );

    }
}

// ==================== UUID VALIDATION ====================

function validateId(value, label = "ID") {

    const parsed = uuidSchema.safeParse(value);

    if (!parsed.success) {

        throw new ApiError(
            400,
            `Invalid ${label}`
        );

    }

    return parsed.data;
}

// ==================== ROLE-BASED SESSION SCOPE ====================

function getSessionScope(user) {

    verifyStaff(user);

    switch (user.role) {

        case "ADMIN":

            return {};

        case "AGENT":

            return {
                agentId: user.id
            };

        case "SUPER_TECHNICIAN":

            return {
                superTechnicianId: user.id
            };

        default:

            throw new ApiError(
                403,
                "Access denied"
            );

    }
}

// ==================== SESSION ACCESS CONTROL ====================

function sessionAccessWhere(user, sessionId) {

    const id = validateId(
        sessionId,
        "support session ID"
    );

    return {
        id,
        ...getSessionScope(user)
    };
}

// ==================== INVOICE PROJECTION ====================

const invoiceSummarySelect = {

    id: true,
    invoiceNumber: true,
    source: true,
    customerId: true,
    supportSessionId: true,
    status: true,
    billingCountry: true,
    currency: true,
    totalAmount: true,
    paymentValidityMinutes: true,
    publicTokenExpiresAt: true,
    publicTokenRevokedAt: true,
    createdAt: true,
    sentAt: true,
    paidAt: true,
    dueDate: true

};

const sessionInvoiceSelect = {

    ...invoiceSummarySelect,

    subtotal: true,
    taxAmount: true,
    discount: true,
    notes: true,
    serviceDiagnosis: true,
    updatedAt: true

};

// ==================== CUSTOMER PROJECTION ====================

const customerDetailsSelect = {

    id: true,
    customerNumber: true,
    name: true,
    email: true,
    phone: true,
    company: true,
    createdAt: true,
    updatedAt: true

};

// ==================== SAFE INVOICE RESPONSE ====================

function sanitizeInvoiceSummary(invoice) {

    const expiresAt =
        invoice.publicTokenExpiresAt;

    const payableStatus =
        ["SENT", "PROCESSING"]
            .includes(invoice.status);

    const paymentExpired =
        payableStatus &&
        Boolean(expiresAt) &&
        new Date(expiresAt).getTime() <= Date.now();

    return {

        ...invoice,

        paymentUrl: null,

        paymentExpired

    };
}

function sanitizeSession(session) {

    return {

        ...session,

        invoices: (session.invoices || [])
            .map(sanitizeInvoiceSummary)

    };

}

// ==================== CUSTOMER INVOICE ACCESS ====================

function getCustomerInvoiceScope(user) {

    verifyStaff(user);

    if (user.role === "ADMIN") {

        return {};

    }

    return {

        OR: [

            {
                source: "SUPPORT_SESSION",

                supportSession: {
                    is: getSessionScope(user)
                }
            },

            {
                source: "DIRECT_CALL",

                createdById: user.id
            }

        ]

    };

}

// ==================== ADMIN PENDING SUPPORT QUEUE ====================

export const getPendingSessions = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        if (req.user.role !== "ADMIN") {

            throw new ApiError(
                403,
                "Only administrators can access the support queue"
            );

        }

        const sessions =
            await prisma.supportSession.findMany({

                where: {

                    status: "PENDING",

                    agentId: null,

                    superTechnicianId: null,

                    mode: {
                        not: null
                    },

                    guestTokenExpiresAt: {
                        gt: new Date()
                    }

                },

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "asc"
                },

                take: 100

            });

        return res.status(200).json({

            success: true,

            data: sessions.map(sanitizeSession)

        });

    }

);

// ==================== GET ASSIGNED SESSIONS ====================

export const getAssignedSessions = asyncHandler(

    async (req, res) => {

        const scope =
            getSessionScope(req.user);

        const sessions =
            await prisma.supportSession.findMany({

                where: {

                    ...scope,

                    status: {
                        in: ["ACTIVE", "CLOSED"]
                    }

                },

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "desc"
                },

                take: 150

            });

        return res.status(200).json({

            success: true,

            data: sessions.map(sanitizeSession)

        });

    }

);

// ==================== GET EMPLOYEE METRICS ====================

export const getAgentMetrics = asyncHandler(

    async (req, res) => {

        const scope =
            getSessionScope(req.user);

        const staffId =
            req.user.role === "ADMIN"
                ? undefined
                : req.user.id;

        const metrics =
            await getSupportMetrics(
                scope,
                staffId
            );

        return res.status(200).json({

            success: true,

            data: metrics

        });

    }

);

// ==================== GET SESSION DETAILS ====================

export const getSessionDetails = asyncHandler(

    async (req, res) => {

        const session =
            await prisma.supportSession.findFirst({

                where: sessionAccessWhere(
                    req.user,
                    req.params.id
                ),

                select: {

                    ...sessionOverviewSelect,

                    invoices: {

                        select: sessionInvoiceSelect,

                        orderBy: {
                            createdAt: "desc"
                        }

                    }

                }

            });

        if (!session) {

            throw new ApiError(
                404,
                "Support session not found or access denied"
            );

        }

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            data: sanitizeSession(session)

        });

    }

);

// ==================== SERIALIZABLE TRANSACTION RETRY ====================

async function runSerializableTransaction(callback) {

    const maxAttempts = 3;

    for (
        let attempt = 1;
        attempt <= maxAttempts;
        attempt++
    ) {

        try {

            return await prisma.$transaction(

                callback,

                {
                    isolationLevel: "Serializable"
                }

            );

        } catch (error) {

            if (error.code !== "P2034") {

                throw error;

            }

            if (attempt === maxAttempts) {

                throw new ApiError(
                    409,
                    "The support session is being modified. Please retry."
                );

            }

            await new Promise(resolve => {

                setTimeout(
                    resolve,
                    attempt * 100
                );

            });

        }

    }

}

// ==================== UPDATE DIAGNOSIS ====================

export const updateDiagnosis = asyncHandler(

    async (req, res) => {

        const accessWhere = {

            ...sessionAccessWhere(
                req.user,
                req.params.id
            ),

            status: "ACTIVE"

        };

        const parsed =
            diagnosisSchema.safeParse(req.body);

        if (!parsed.success) {

            throw new ApiError(

                400,

                parsed.error.issues[0]?.message ||
                "Invalid technical diagnosis"

            );

        }

        const { diagnosis } = parsed.data;

        await runSerializableTransaction(

            async tx => {

                const locked =
                    await tx.supportSession.updateMany({

                        where: accessWhere,

                        data: {
                            updatedAt: new Date()
                        }

                    });

                if (locked.count !== 1) {

                    throw new ApiError(
                        404,
                        "Active support session not found or access denied"
                    );

                }

                // Published invoice diagnoses must
                // remain consistent with billing records.

                const publishedInvoice =
                    await tx.invoice.findFirst({

                        where: {

                            supportSessionId: req.params.id,

                            status: {
                                in: [
                                    "SENT",
                                    "PROCESSING",
                                    "PAID",
                                    "REFUNDED"
                                ]
                            }

                        },

                        select: {
                            id: true
                        }

                    });

                if (publishedInvoice) {

                    throw new ApiError(
                        409,
                        "Technical diagnosis cannot be changed after invoice publication"
                    );

                }

                await tx.supportSession.update({

                    where: {
                        id: req.params.id
                    },

                    data: {
                        diagnosis
                    }

                });

                // Synchronize unpublished invoice snapshots.

                await tx.invoice.updateMany({

                    where: {

                        supportSessionId: req.params.id,

                        status: "DRAFT"

                    },

                    data: {
                        serviceDiagnosis: diagnosis
                    }

                });

            }

        );

        return res.status(200).json({

            success: true,

            message:
                "Diagnosis recorded successfully",

            data: {

                sessionId: req.params.id,

                diagnosis

            }

        });

    }

);

// ==================== COMPLETE SUPPORT SESSION ====================

export const closeSession = asyncHandler(

    async (req, res) => {

        const accessWhere = {

            ...sessionAccessWhere(
                req.user,
                req.params.id
            ),

            status: "ACTIVE"

        };

        const session =
            await runSerializableTransaction(

                async tx => {

                    // ==================== VERIFY SESSION ====================

                    const existingSession =
                        await tx.supportSession.findFirst({

                            where: accessWhere,

                            select: {

                                id: true,

                                diagnosis: true,

                                invoices: {

                                    select: {

                                        id: true,

                                        invoiceNumber: true,

                                        status: true,

                                        paidAt: true

                                    }

                                }

                            }

                        });

                    if (!existingSession) {

                        throw new ApiError(
                            409,
                            "Active support session not found or access denied"
                        );

                    }

                    // ==================== VERIFY DIAGNOSIS ====================

                    if (
                        !existingSession.diagnosis?.trim()
                    ) {

                        throw new ApiError(
                            400,
                            "Record the technical diagnosis before closing the session"
                        );

                    }

                    // ==================== VERIFY INVOICES ====================

                    const validInvoices =
                        existingSession.invoices.filter(

                            invoice =>
                                invoice.status !== "CANCELLED"

                        );

                    if (validInvoices.length === 0) {

                        throw new ApiError(
                            400,
                            "Generate an invoice before closing the session"
                        );

                    }

                    // ==================== VERIFY PAYMENT ====================

                    const allInvoicesPaid =
                        validInvoices.every(

                            invoice =>

                                invoice.status === "PAID" &&

                                invoice.paidAt !== null

                        );

                    if (!allInvoicesPaid) {

                        throw new ApiError(
                            409,
                            "Payment must be completed before closing the session"
                        );

                    }

                    // ==================== CLOSE SESSION ====================

                    const updated =
                        await tx.supportSession.updateMany({

                            where: accessWhere,

                            data: {

                                status: "CLOSED",

                                closedAt: new Date(),

                                closedById: req.user.id

                            }

                        });

                    if (updated.count !== 1) {

                        throw new ApiError(
                            409,
                            "Support session cannot be closed"
                        );

                    }

                    // ==================== RETURN COMPLETED SESSION ====================

                    return tx.supportSession.findUnique({

                        where: {
                            id: existingSession.id
                        },

                        select: sessionOverviewSelect

                    });

                }

            );

        // ==================== STAFF HISTORY LOG ====================

        console.info("[SECURITY] Support session closed", {

            sessionId: session.id,

            closedById: req.user.id,

            role: req.user.role,

            timestamp: new Date().toISOString()

        });

        return res.status(200).json({

            success: true,

            message:
                "Support session completed successfully",

            data: sanitizeSession(session)

        });

    }

);

// ==================== EDIT CUSTOMER AND SESSION RESOLUTION ====================

export const editSessionCustomerAndResolution =
    asyncHandler(async (req, res) => {

        const accessWhere = {

            ...sessionAccessWhere(
                req.user,
                req.params.id
            ),

            status: "ACTIVE"

        };

        // ==================== VALIDATE REQUEST ====================

        const parsed =
            editSessionSchema.safeParse(req.body);

        if (!parsed.success) {

            throw new ApiError(

                400,

                parsed.error.issues[0]?.message ||
                "Invalid customer or resolution fields"

            );

        }

        const {

            customerName,

            customerEmail,

            customerPhone,

            issue,

            diagnosis

        } = parsed.data;

        // ==================== TRANSACTION ====================

        const updated =
            await runSerializableTransaction(

                async tx => {

                    // Lock the assigned active support session.

                    const locked =
                        await tx.supportSession.updateMany({

                            where: accessWhere,

                            data: {
                                updatedAt: new Date()
                            }

                        });

                    if (locked.count !== 1) {

                        throw new ApiError(
                            404,
                            "Active support session not found or access denied"
                        );

                    }

                    const existing =
                        await tx.supportSession.findUnique({

                            where: {
                                id: req.params.id
                            },

                            select: {

                                id: true,

                                customerId: true,

                                issue: true,

                                diagnosis: true,

                                customer: {

                                    select: {

                                        id: true,

                                        userId: true,

                                        name: true,

                                        email: true,

                                        phone: true

                                    }

                                }

                            }

                        });

                    if (!existing?.customer) {

                        throw new ApiError(
                            404,
                            "Customer record not found"
                        );

                    }

                    const customerPatch = {};

                    const sessionPatch = {};

                    // ==================== CUSTOMER NAME ====================

                    if (
                        customerName !== undefined &&
                        customerName !== existing.customer.name
                    ) {

                        customerPatch.name =
                            customerName;

                    }

                    // ==================== CUSTOMER EMAIL ====================

                    if (
                        customerEmail !== undefined &&
                        customerEmail !==
                            existing.customer.email?.toLowerCase()
                    ) {

                        if (existing.customer.userId) {

                            throw new ApiError(

                                409,

                                "Email changes for registered customers require a separate verified account update"

                            );

                        }

                        // Email controls invoice delivery.
                        // Require administrator approval for changes.

                        if (req.user.role !== "ADMIN") {

                            throw new ApiError(
                                403,
                                "Only administrators can change the customer's email address"
                            );

                        }

                        customerPatch.email =
                            customerEmail;

                    }

                    // ==================== CUSTOMER PHONE ====================

                    if (
                        customerPhone !== undefined &&
                        customerPhone !== existing.customer.phone
                    ) {

                        customerPatch.phone =
                            customerPhone;

                    }

                    // ==================== TECHNICAL ISSUE ====================

                    if (
                        issue !== undefined &&
                        issue !== existing.issue
                    ) {

                        sessionPatch.issue = issue;

                    }

                    // ==================== TECHNICAL DIAGNOSIS ====================

                    if (
                        diagnosis !== undefined &&
                        diagnosis !== existing.diagnosis
                    ) {

                        sessionPatch.diagnosis =
                            diagnosis;

                    }

                    // ==================== PROTECT PUBLISHED INVOICES ====================

                    const hasBillingChanges =

                        Object.keys(customerPatch).length > 0 ||

                        Object.keys(sessionPatch).length > 0;

                    if (hasBillingChanges) {

                        const publishedInvoice =
                            await tx.invoice.findFirst({

                                where: {

                                    supportSessionId:
                                        existing.id,

                                    status: {
                                        in: [
                                            "SENT",
                                            "PROCESSING",
                                            "PAID",
                                            "REFUNDED"
                                        ]
                                    }

                                },

                                select: {
                                    id: true
                                }

                            });

                        if (publishedInvoice) {

                            throw new ApiError(
                                409,
                                "Customer and resolution details cannot be changed through this session after invoice publication"
                            );

                        }

                    }

                    // ==================== SAVE CUSTOMER ====================

                    if (
                        Object.keys(customerPatch).length > 0
                    ) {

                        await tx.customer.update({

                            where: {
                                id: existing.customerId
                            },

                            data: customerPatch

                        });

                    }

                    // ==================== SAVE SESSION ====================

                    if (
                        Object.keys(sessionPatch).length > 0
                    ) {

                        await tx.supportSession.update({

                            where: {
                                id: existing.id
                            },

                            data: sessionPatch

                        });

                    }

                    // Synchronize the diagnosis snapshot
                    // on unpublished invoice drafts.

                    if (
                        sessionPatch.diagnosis !== undefined
                    ) {

                        await tx.invoice.updateMany({

                            where: {

                                supportSessionId:
                                    existing.id,

                                status: "DRAFT"

                            },

                            data: {

                                serviceDiagnosis:
                                    sessionPatch.diagnosis

                            }

                        });

                    }

                    return tx.supportSession.findUnique({

                        where: {
                            id: existing.id
                        },

                        select: sessionOverviewSelect

                    });

                }

            );

        // ==================== AUDIT LOG ====================

        console.info(

            "[SECURITY] Customer and resolution details updated",

            {

                sessionId: req.params.id,

                staffId: req.user.id,

                updatedFields: Object.keys(parsed.data),

                timestamp: new Date().toISOString()

            }

        );

        return res.status(200).json({

            success: true,

            message:
                "Customer and resolution details updated",

            data: sanitizeSession(updated)

        });

    });

// ==================== ROLE-SCOPED CUSTOMER LIST ====================

export const getAgentCustomers = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const sessionWhere =
            getSessionScope(req.user);

        const invoiceWhere =
            getCustomerInvoiceScope(req.user);

        const isAdmin =
            req.user.role === "ADMIN";

        // Employees can only access customers associated
        // with their assigned sessions or direct invoices.

        const customerWhere = isAdmin

            ? {}

            : {

                OR: [

                    {

                        supportSessions: {

                            some: sessionWhere

                        }

                    },

                    {

                        invoices: {

                            some: {

                                source: "DIRECT_CALL",

                                createdById: req.user.id

                            }

                        }

                    }

                ]

            };

        // ==================== GET INDIVIDUAL CUSTOMER ====================

        if (req.params.id) {

            const customerId = validateId(

                req.params.id,

                "customer ID"

            );

            const customer =
                await prisma.customer.findFirst({

                    where: {

                        id: customerId,

                        ...customerWhere

                    },

                    select: {

                        ...customerDetailsSelect,

                        supportSessions: {

                            where: sessionWhere,

                            select: sessionOverviewSelect,

                            orderBy: {
                                createdAt: "desc"
                            }

                        },

                        invoices: {

                            where: invoiceWhere,

                            select: invoiceSummarySelect,

                            orderBy: {
                                createdAt: "desc"
                            },

                            take: 100

                        }

                    }

                });

            if (!customer) {

                throw new ApiError(
                    404,
                    "Customer not found or access denied"
                );

            }

            res.set(
                "Cache-Control",
                "no-store"
            );

            return res.status(200).json({

                success: true,

                data: {

                    ...customer,

                    supportSessions:
                        customer.supportSessions.map(
                            sanitizeSession
                        ),

                    invoices:
                        customer.invoices.map(
                            sanitizeInvoiceSummary
                        )

                }

            });

        }

        // ==================== GET CUSTOMER LIST ====================

        const customers =
            await prisma.customer.findMany({

                where: customerWhere,

                select: {

                    ...customerDetailsSelect,

                    // Only administrators receive
                    // unrestricted customer order history.

                    ...(isAdmin

                        ? {

                            orders: {

                                select: {

                                    id: true,

                                    amount: true,

                                    status: true

                                }

                            }

                        }

                        : {}

                    ),

                    supportSessions: {

                        where: sessionWhere,

                        select: sessionOverviewSelect,

                        orderBy: {
                            createdAt: "desc"
                        }

                    },

                    invoices: {

                        where: invoiceWhere,

                        select: invoiceSummarySelect,

                        orderBy: {
                            createdAt: "desc"
                        },

                        take: 100

                    }

                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 100

            });

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            data: customers.map(customer => ({

                ...customer,

                orders: customer.orders || [],

                supportSessions:
                    customer.supportSessions.map(
                        sanitizeSession
                    ),

                invoices:
                    customer.invoices.map(
                        sanitizeInvoiceSummary
                    )

            }))

        });

    }

);
