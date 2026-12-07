import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { z } from "zod";

import {
    sessionOverviewSelect
} from "../services/dispatch.service.js";


// ==================== SESSION ACCESS CONTROL ====================

function sessionAccessWhere(user, sessionId) {

    if (!user || !user.active) {

        throw new ApiError(
            401,
            "Authentication required"
        );

    }

    const parsedId = z.string()
        .uuid()
        .safeParse(sessionId);

    if (!parsedId.success) {

        throw new ApiError(
            400,
            "Invalid support session ID"
        );

    }

    const id = parsedId.data;

    switch (user.role) {

        case "ADMIN":

            return {
                id
            };

        case "AGENT":

            return {
                id,
                agentId: user.id
            };

        case "SUPER_TECHNICIAN":

            return {
                id,
                superTechnicianId: user.id
            };

        default:

            throw new ApiError(
                403,
                "Access denied"
            );

    }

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

                        select: {

                            id: true,

                            invoiceNumber: true,

                            status: true,

                            billingCountry: true,

                            currency: true,

                            subtotal: true,

                            taxAmount: true,

                            discount: true,

                            totalAmount: true,

                            paymentUrl: true,

                            notes: true,

                            dueDate: true,

                            sentAt: true,

                            paidAt: true,

                            createdAt: true,

                            updatedAt: true

                        },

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

            data: session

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

        const session = await runSerializableTransaction(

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

                            closedAt: new Date()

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

            }

        );

        res.status(200).json({

            success: true,

            message: "Support session completed successfully",

            data: session

        });

    }
);