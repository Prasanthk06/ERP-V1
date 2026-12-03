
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

export const closeSession = asyncHandler(
    async (req, res) => {

        const updated = await prisma.supportSession.updateMany({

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

        res.status(200).json({
            success: true,
            message: "Support session closed successfully"
        });

    }
);
