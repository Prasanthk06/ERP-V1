import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import {
    getSupportMetrics,
    sessionOverviewSelect
} from "../services/dispatch.service.js";

// ==================== SESSION ACCESS CONTROL ====================

function sessionAccessWhere(user, sessionId) {

    if (user.role === "ADMIN") {

        return {
            id: sessionId
        };

    }

    if (user.role === "AGENT") {

        return {
            id: sessionId,
            agentId: user.id
        };

    }

    if (user.role === "SUPER_TECHNICIAN") {

        return {
            id: sessionId,
            superTechnicianId: user.id
        };

    }

    throw new ApiError(403, "Access denied");

}

// ==================== ADMIN PENDING SUPPORT QUEUE ====================

export const getPendingSessions = asyncHandler(
    async (req, res) => {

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

        res.status(200).json({

            success: true,

            data: sessions

        });

    }
);

// ==================== GET ASSIGNED SESSIONS ====================

export const getAssignedSessions = asyncHandler(
    async (req, res) => {

        const statusFilter = {

            status: {
                in: ["ACTIVE", "CLOSED"]
            }

        };

        let where;

        if (req.user.role === "ADMIN") {

            where = statusFilter;

        } else if (req.user.role === "AGENT") {

            where = {

                ...statusFilter,

                agentId: req.user.id

            };

        } else if (
            req.user.role === "SUPER_TECHNICIAN"
        ) {

            where = {

                ...statusFilter,

                superTechnicianId: req.user.id

            };

        } else {

            throw new ApiError(
                403,
                "Access denied"
            );

        }

        const sessions =
            await prisma.supportSession.findMany({

                where,

                select: sessionOverviewSelect,

                orderBy: {
                    createdAt: "desc"
                },

                take: 150

            });

        res.status(200).json({

            success: true,

            data: sessions

        });

    }
);

export const getAgentMetrics = asyncHandler(async (req, res) => {
    const scope = req.user.role === "ADMIN" ? {}
        : req.user.role === "SUPER_TECHNICIAN" ? { superTechnicianId: req.user.id }
        : { agentId: req.user.id };

    res.status(200).json({ success: true, data: await getSupportMetrics(scope, req.user.role === "ADMIN" ? undefined : req.user.id) });
});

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

                    invoices: true

                }

            });

        if (!session) {

            throw new ApiError(
                404,
                "Support session not found or access denied"
            );

        }

        // Never expose private invoice token hashes.

        const safeInvoices = session.invoices.map(
            ({ publicTokenHash, ...invoice }) => invoice
        );

        res.status(200).json({

            success: true,

            data: {

                ...session,

                invoices: safeInvoices

            }

        });

    }
);

// ==================== UPDATE DIAGNOSIS ====================

export const updateDiagnosis = asyncHandler(
    async (req, res) => {

        const { diagnosis } = req.body;

        const updated =
            await prisma.supportSession.updateMany({

                where: {

                    ...sessionAccessWhere(
                        req.user,
                        req.params.id
                    ),

                    status: "ACTIVE"

                },

                data: {
                    diagnosis
                }

            });

        if (updated.count === 0) {

            throw new ApiError(
                404,
                "Active support session not found or access denied"
            );

        }

        res.status(200).json({

            success: true,

            message: "Diagnosis recorded successfully",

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

        const session = await prisma.$transaction(

            async (tx) => {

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

                if (!existingSession.diagnosis?.trim()) {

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

                if (updated.count === 0) {

                    throw new ApiError(
                        409,
                        "Support session cannot be closed"
                    );

                }

                // ==================== RETURN COMPLETED SESSION ====================

                return tx.supportSession.findUnique({

                    where: {

                        id: req.params.id

                    },

                    select: sessionOverviewSelect

                });

            },

            {

                isolationLevel: "Serializable"

            }

        );

        res.status(200).json({

            success: true,

            message: "Support session completed successfully",

            data: session

        });

    }
);

// ==================== EDIT CUSTOMER & SESSION RESOLUTION ====================

export const editSessionCustomerAndResolution = asyncHandler(async (req, res) => {
    const accessWhere = sessionAccessWhere(req.user, req.params.id);
    const { customerName, customerEmail, customerPhone, issue, diagnosis } = req.body;

    const updated = await prisma.$transaction(async (tx) => {
        const locked = await tx.supportSession.updateMany({
            where: accessWhere,
            data: { updatedAt: new Date() },
        });
        if (!locked.count) {
            throw new ApiError(404, "Support session not found or access denied");
        }

        const existing = await tx.supportSession.findUniqueOrThrow({
            where: { id: req.params.id },
            select: { id: true, customerId: true },
        });

        const customerPatch = {};
        if (typeof customerName === "string" && customerName.trim().length >= 2) {
            customerPatch.name = customerName.trim();
        }
        if (typeof customerEmail === "string" && customerEmail.trim().includes("@")) {
            customerPatch.email = customerEmail.trim().toLowerCase();
        }
        if (typeof customerPhone === "string" && customerPhone.trim().length >= 7) {
            customerPatch.phone = customerPhone.trim();
        }

        if (Object.keys(customerPatch).length > 0) {
            await tx.customer.update({
                where: { id: existing.customerId },
                data: customerPatch,
            });
        }

        const sessionPatch = {};
        if (typeof issue === "string" && issue.trim().length >= 3) {
            sessionPatch.issue = issue.trim();
        }
        if (typeof diagnosis === "string" && diagnosis.trim().length >= 3) {
            sessionPatch.diagnosis = diagnosis.trim();
        }

        if (Object.keys(sessionPatch).length > 0) {
            await tx.supportSession.update({
                where: { id: existing.id },
                data: sessionPatch,
            });
        }

        return tx.supportSession.findUnique({
            where: { id: existing.id },
            select: sessionOverviewSelect,
        });
    });

    res.status(200).json({
        success: true,
        message: "Customer and resolution details updated",
        data: updated,
    });
});

// ==================== ROLE-SCOPED CUSTOMERS LIST ====================

export const getAgentCustomers = asyncHandler(async (req, res) => {
    const sessionWhere =
        req.user.role === "ADMIN"
            ? {}
            : req.user.role === "SUPER_TECHNICIAN"
              ? { superTechnicianId: req.user.id }
              : { agentId: req.user.id };

    if (req.params.id) {
        const customer = await prisma.customer.findFirst({
            where: { id: req.params.id, supportSessions: { some: sessionWhere } },
            select: {
                supportSessions: {
                    where: sessionWhere,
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
        if (!customer) throw new ApiError(404, "Customer not found");
        return res.status(200).json({ success: true, data: customer });
    }

    const customers = await prisma.customer.findMany({
        where:
            req.user.role === "ADMIN"
                ? undefined
                : { supportSessions: { some: sessionWhere } },
        include: {
            orders: { select: { id: true, amount: true, status: true } },
            supportSessions: {
                where: req.user.role === "ADMIN" ? undefined : sessionWhere,
                select: sessionOverviewSelect,
                orderBy: { createdAt: "desc" },
            },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.status(200).json({ success: true, data: customers });
});
