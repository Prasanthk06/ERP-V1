
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== CUSTOMER DETAILS ====================

const customerSelect = {
    id: true,
    customerNumber: true,
    name: true,
    email: true,
    phone: true
};

// ==================== GET PENDING SESSIONS ====================

export const getPendingSessions = asyncHandler(
    async (req, res) => {

        const sessions = await prisma.supportSession.findMany({

            where: {
                status: "PENDING",
                agentId: null,
                mode: {
                    not: null
                },
                guestTokenExpiresAt: {
                    gt: new Date()
                }
            },

            include: {
                customer: {
                    select: {
                        customerNumber: true
                    }
                }
            },

            orderBy: {
                createdAt: "asc"
            },

            take: 100

        });

        // Do not expose guest token hashes in API responses

        const safeSessions = sessions.map(({
            guestTokenHash,
            guestTokenExpiresAt,
            ...session
        }) => session);

        res.status(200).json({
            success: true,
            data: safeSessions
        });

    }
);

// ==================== ACCEPT SESSION ====================

export const acceptSession = asyncHandler(
    async (req, res) => {

        const updated = await prisma.supportSession.updateMany({

            where: {
                id: req.params.id,
                status: "PENDING",
                agentId: null,
                mode: {
                    not: null
                },
                guestTokenExpiresAt: {
                    gt: new Date()
                }
            },

            data: {
                agentId: req.user.id,
                status: "ACTIVE",
                assignedAt: new Date()
            }

        });

        if (updated.count === 0) {
            throw new ApiError(
                409,
                "Session unavailable or already assigned"
            );
        }

        const session = await prisma.supportSession.findUnique({

            where: {
                id: req.params.id
            },

            select: {
                id: true,
                category: true,
                issue: true,
                mode: true,
                status: true,
                assignedAt: true,

                customer: {
                    select: customerSelect
                }
            }

        });

        res.status(200).json({
            success: true,
            message: "Support session accepted",
            data: session
        });

    }
);

// ==================== GET ASSIGNED SESSIONS ====================

export const getAssignedSessions = asyncHandler(
    async (req, res) => {

        const sessions = await prisma.supportSession.findMany({

            where: {
                agentId: req.user.id
            },

            select: {
                id: true,
                category: true,
                issue: true,
                diagnosis: true,
                mode: true,
                status: true,
                assignedAt: true,
                closedAt: true,

                customer: {
                    select: customerSelect
                }
            },

            orderBy: {
                createdAt: "desc"
            },

            take: 100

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

        const session = await prisma.supportSession.findFirst({

            where: {
                id: req.params.id,
                agentId: req.user.id
            },

            select: {
                id: true,
                category: true,
                issue: true,
                diagnosis: true,
                mode: true,
                status: true,
                assignedAt: true,
                closedAt: true,
                createdAt: true,

                customer: {
                    select: customerSelect
                },

                invoices: true
            }

        });

        if (!session) {
            throw new ApiError(
                404,
                "Support session not found"
            );
        }

        const safeInvoices = session.invoices.map(({
            publicTokenHash,
            ...invoice
        }) => invoice);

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

        const updated = await prisma.supportSession.updateMany({

            where: {
                id: req.params.id,
                agentId: req.user.id,
                status: "ACTIVE"
            },

            data: {
                diagnosis
            }

        });

        if (updated.count === 0) {
            throw new ApiError(
                404,
                "Active support session not found"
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

// ==================== CLOSE SESSION ====================

// ==================== CLOSE SESSION ====================

export const closeSession = asyncHandler(
    async (req, res) => {

        const session = await prisma.$transaction(
            async (tx) => {

                // Verify session ownership and active status

                const existingSession =
                    await tx.supportSession.findFirst({

                        where: {
                            id: req.params.id,
                            agentId: req.user.id,
                            status: "ACTIVE"
                        },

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
                        "Active support session not found"
                    );
                }

                // Ensure diagnosis is recorded

                if (!existingSession.diagnosis?.trim()) {
                    throw new ApiError(
                        400,
                        "Record the technical diagnosis before closing the session"
                    );
                }

                // Exclude cancelled invoices

                const validInvoices =
                    existingSession.invoices.filter(
                        invoice => invoice.status !== "CANCELLED"
                    );

                // Ensure an invoice has been generated

                if (validInvoices.length === 0) {
                    throw new ApiError(
                        400,
                        "Generate an invoice before closing the session"
                    );
                }

                // Ensure all valid invoices are paid

                const allInvoicesPaid = validInvoices.every(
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

                // Close the support session

                const updated =
                    await tx.supportSession.updateMany({

                        where: {
                            id: req.params.id,
                            agentId: req.user.id,
                            status: "ACTIVE"
                        },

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

                // Return updated session details

                return tx.supportSession.findUnique({

                    where: {
                        id: req.params.id
                    },

                    select: {
                        id: true,
                        status: true,
                        category: true,
                        diagnosis: true,
                        assignedAt: true,
                        closedAt: true,

                        customer: {
                            select: customerSelect
                        }
                    }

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