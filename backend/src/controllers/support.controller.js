import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sessionOverviewSelect } from "../services/dispatch.service.js";

function sessionAccessWhere(user, sessionId) {
    if (user.role === "ADMIN") {
        return { id: sessionId };
    }
    return {
        id: sessionId,
        OR: [{ agentId: user.id }, { superTechnicianId: user.id }],
    };
}

// ==================== GET PENDING SESSIONS ====================

export const getPendingSessions = asyncHandler(async (req, res) => {
    const sessions = await prisma.supportSession.findMany({
        where: {
            status: "PENDING",
            agentId: null,
            mode: { not: null },
            guestTokenExpiresAt: { gt: new Date() },
        },
        select: {
            id: true,
            category: true,
            issue: true,
            mode: true,
            status: true,
            createdAt: true,
            customer: {
                select: {
                    customerNumber: true,
                    name: true,
                },
            },
        },
        orderBy: { createdAt: "asc" },
        take: 100,
    });

    res.status(200).json({
        success: true,
        data: sessions,
    });
});

// ==================== ACCEPT SESSION ====================

export const acceptSession = asyncHandler(async (req, res) => {
    const now = new Date();

    const updated = await prisma.supportSession.updateMany({
        where: {
            id: req.params.id,
            status: "PENDING",
            agentId: null,
            mode: { not: null },
            guestTokenExpiresAt: { gt: now },
        },
        data: {
            ...(req.user.role === "SUPER_TECHNICIAN"
                ? { superTechnicianId: req.user.id, escalatedAt: now }
                : { agentId: req.user.id, assignedAt: now }),
            status: "ACTIVE",
        },
    });

    if (updated.count === 0) {
        throw new ApiError(409, "Session unavailable or already assigned");
    }

    await prisma.user.update({
        where: { id: req.user.id },
        data: { lastAssignedAt: now },
    });

    const session = await prisma.supportSession.findUnique({
        where: { id: req.params.id },
        select: sessionOverviewSelect,
    });

    res.status(200).json({
        success: true,
        message: "Support session accepted",
        data: session,
    });
});

// ==================== ROUND-ROBIN / QUEUE NEXT CLAIM ====================

export const autoClaimNextSession = asyncHandler(async (req, res) => {
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
        const nextPending = await tx.supportSession.findFirst({
            where: {
                status: "PENDING",
                agentId: null,
                mode: { not: null },
                guestTokenExpiresAt: { gt: now },
            },
            orderBy: { createdAt: "asc" },
            select: { id: true },
        });

        if (!nextPending) {
            return null;
        }

        const updated = await tx.supportSession.updateMany({
            where: {
                id: nextPending.id,
                status: "PENDING",
                agentId: null,
            },
            data: {
                agentId: req.user.id,
                status: "ACTIVE",
                assignedAt: now,
            },
        });

        if (updated.count === 0) {
            return null;
        }

        await tx.user.update({
            where: { id: req.user.id },
            data: { lastAssignedAt: now },
        });

        return tx.supportSession.findUnique({
            where: { id: nextPending.id },
            select: sessionOverviewSelect,
        });
    });

    if (!result) {
        throw new ApiError(404, "No pending support requests available to claim");
    }

    res.status(200).json({
        success: true,
        message: "Next support request claimed",
        data: result,
    });
});

// ==================== SUPER TECHNICIAN JOIN CALL ====================

export const joinCallAsSuperTech = asyncHandler(async (req, res) => {
    const existing = await prisma.supportSession.findUnique({
        where: { id: req.params.id },
        select: { id: true, status: true },
    });

    if (!existing || existing.status === "CLOSED") {
        throw new ApiError(404, "Active support call not found");
    }

    const now = new Date();
    const updated = await prisma.supportSession.update({
        where: { id: req.params.id },
        data: {
            superTechnicianId: req.user.id,
            escalatedAt: now,
            status: "ACTIVE",
            ...(existing.status === "PENDING" ? { assignedAt: now } : {}),
        },
        select: sessionOverviewSelect,
    });

    res.status(200).json({
        success: true,
        message: "Joined support call as Super Technician",
        data: updated,
    });
});

// ==================== GET ASSIGNED SESSIONS ====================

export const getAssignedSessions = asyncHandler(async (req, res) => {
    const isSupervisor =
        req.user.role === "SUPER_TECHNICIAN" || req.user.role === "ADMIN";

    const sessions = await prisma.supportSession.findMany({
        where: isSupervisor
            ? { status: { in: ["ACTIVE", "CLOSED"] } }
            : { agentId: req.user.id },
        select: sessionOverviewSelect,
        orderBy: { createdAt: "desc" },
        take: 150,
    });

    res.status(200).json({
        success: true,
        data: sessions,
    });
});

// ==================== GET SESSION DETAILS ====================

export const getSessionDetails = asyncHandler(async (req, res) => {
    const session = await prisma.supportSession.findFirst({
        where: sessionAccessWhere(req.user, req.params.id),
        select: {
            ...sessionOverviewSelect,
            invoices: true,
        },
    });

    if (!session) {
        throw new ApiError(404, "Support session not found");
    }

    const safeInvoices = session.invoices.map(({ publicTokenHash, ...invoice }) => invoice);

    res.status(200).json({
        success: true,
        data: {
            ...session,
            invoices: safeInvoices,
        },
    });
});

// ==================== UPDATE DIAGNOSIS ====================

export const updateDiagnosis = asyncHandler(async (req, res) => {
    const { diagnosis } = req.body;

    const updated = await prisma.supportSession.updateMany({
        where: {
            ...sessionAccessWhere(req.user, req.params.id),
            status: "ACTIVE",
        },
        data: { diagnosis },
    });

    if (updated.count === 0) {
        throw new ApiError(404, "Active support session not found");
    }

    res.status(200).json({
        success: true,
        message: "Diagnosis recorded successfully",
        data: {
            sessionId: req.params.id,
            diagnosis,
        },
    });
});

// ==================== CLOSE SESSION ====================

export const closeSession = asyncHandler(async (req, res) => {
    const updated = await prisma.supportSession.updateMany({
        where: {
            ...sessionAccessWhere(req.user, req.params.id),
            status: "ACTIVE",
        },
        data: {
            status: "CLOSED",
            closedAt: new Date(),
        },
    });

    if (updated.count === 0) {
        throw new ApiError(409, "Support session cannot be closed");
    }

    res.status(200).json({
        success: true,
        message: "Support session closed successfully",
    });
});
