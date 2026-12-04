import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";

/**
 * Shared customer projection for internal staff endpoints.
 */
export const customerPublicSelect = {
    id: true,
    customerNumber: true,
    name: true,
    email: true,
    phone: true,
};

/**
 * Shared session projection for Agent, Admin, and Super Technician portals.
 */
export const sessionOverviewSelect = {
    id: true,
    category: true,
    issue: true,
    diagnosis: true,
    mode: true,
    status: true,
    agentId: true,
    superTechnicianId: true,
    assignedAt: true,
    escalatedAt: true,
    closedAt: true,
    createdAt: true,
    customer: {
        select: customerPublicSelect,
    },
    agent: {
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
        },
    },
    superTechnician: {
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
        },
    },
};

/**
 * Lists all Technicians (AGENT) and Super Technicians with live capacity telemetry.
 */
export async function getTechnicianRoster(client = prisma) {
    const staff = await client.user.findMany({
        where: {
            role: {
                in: ["AGENT", "SUPER_TECHNICIAN"],
            },
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            active: true,
            maxConcurrentCalls: true,
            lastAssignedAt: true,
            createdAt: true,
            assignedSupport: {
                where: { status: "ACTIVE" },
                select: { id: true },
            },
            escalatedSupport: {
                where: { status: "ACTIVE" },
                select: { id: true },
            },
        },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    });

    return staff.map((member) => {
        const activeCallCount =
            member.role === "SUPER_TECHNICIAN"
                ? member.escalatedSupport.length
                : member.assignedSupport.length;

        let availability = "AVAILABLE";
        if (!member.active) {
            availability = "INACTIVE";
        } else if (activeCallCount >= member.maxConcurrentCalls) {
            availability = "FULL";
        } else if (activeCallCount > 0) {
            availability = "BUSY";
        }

        return {
            id: member.id,
            name: member.name,
            email: member.email,
            role: member.role,
            active: member.active,
            maxConcurrentCalls: member.maxConcurrentCalls,
            activeCallCount,
            lastAssignedAt: member.lastAssignedAt,
            availability,
        };
    });
}

/**
 * Selects the next fair round-robin Technician under concurrent capacity.
 * Priority: lowest active load -> oldest lastAssignedAt (never assigned first) -> createdAt.
 */
export async function findNextRoundRobinTechnician(tx) {
    const technicians = await tx.user.findMany({
        where: {
            role: "AGENT",
            active: true,
        },
        select: {
            id: true,
            name: true,
            email: true,
            maxConcurrentCalls: true,
            lastAssignedAt: true,
            createdAt: true,
            assignedSupport: {
                where: { status: "ACTIVE" },
                select: { id: true },
            },
        },
    });

    const eligible = technicians
        .filter((tech) => tech.assignedSupport.length < tech.maxConcurrentCalls)
        .sort((a, b) => {
            const loadDiff = a.assignedSupport.length - b.assignedSupport.length;
            if (loadDiff !== 0) return loadDiff;

            const aTime = a.lastAssignedAt ? a.lastAssignedAt.getTime() : 0;
            const bTime = b.lastAssignedAt ? b.lastAssignedAt.getTime() : 0;
            if (aTime !== bTime) return aTime - bTime;

            return a.createdAt.getTime() - b.createdAt.getTime();
        });

    return eligible[0] ?? null;
}

/**
 * Attempts round-robin assignment for a PENDING support session.
 */
export async function autoAssignRoundRobin(sessionId) {
    return prisma.$transaction(async (tx) => {
        const session = await tx.supportSession.findUnique({
            where: { id: sessionId },
            select: {
                id: true,
                status: true,
                agentId: true,
                mode: true,
                guestTokenExpiresAt: true,
            },
        });

        if (!session || session.status === "CLOSED") {
            throw new ApiError(404, "Support session unavailable");
        }

        if (session.agentId && session.status === "ACTIVE") {
            const current = await tx.supportSession.findUnique({
                where: { id: sessionId },
                select: sessionOverviewSelect,
            });
            return { assigned: true, session: current };
        }

        const nextTech = await findNextRoundRobinTechnician(tx);
        if (!nextTech) {
            return { assigned: false, reason: "ALL_TECHNICIANS_FULL", session: null };
        }

        const now = new Date();
        await tx.supportSession.update({
            where: { id: sessionId },
            data: {
                agentId: nextTech.id,
                status: "ACTIVE",
                assignedAt: now,
            },
        });

        await tx.user.update({
            where: { id: nextTech.id },
            data: { lastAssignedAt: now },
        });

        const updatedSession = await tx.supportSession.findUnique({
            where: { id: sessionId },
            select: sessionOverviewSelect,
        });

        return { assigned: true, session: updatedSession };
    });
}

/**
 * Manually assigns (or overrides capacity for) a Technician and/or Super Technician.
 */
export async function assignSessionManually({
    sessionId,
    agentId,
    superTechnicianId,
    force = false,
}) {
    return prisma.$transaction(async (tx) => {
        const existing = await tx.supportSession.findUnique({
            where: { id: sessionId },
            select: { id: true, status: true },
        });

        if (!existing || existing.status === "CLOSED") {
            throw new ApiError(404, "Active or pending support session not found");
        }

        const now = new Date();
        const updateData = {};

        if (agentId) {
            const tech = await tx.user.findFirst({
                where: { id: agentId, role: "AGENT", active: true },
                select: {
                    id: true,
                    maxConcurrentCalls: true,
                    assignedSupport: {
                        where: { status: "ACTIVE" },
                        select: { id: true },
                    },
                },
            });

            if (!tech) {
                throw new ApiError(404, "Selected technician is unavailable");
            }

            if (!force && tech.assignedSupport.length >= tech.maxConcurrentCalls) {
                throw new ApiError(
                    409,
                    "Selected technician is at maximum capacity; enable override to force assign"
                );
            }

            updateData.agentId = tech.id;
            updateData.status = "ACTIVE";
            updateData.assignedAt = now;

            await tx.user.update({
                where: { id: tech.id },
                data: { lastAssignedAt: now },
            });
        }

        if (superTechnicianId !== undefined) {
            if (superTechnicianId === null) {
                updateData.superTechnicianId = null;
                updateData.escalatedAt = null;
            } else {
                const superTech = await tx.user.findFirst({
                    where: { id: superTechnicianId, role: "SUPER_TECHNICIAN", active: true },
                    select: { id: true },
                });

                if (!superTech) {
                    throw new ApiError(404, "Selected super technician is unavailable");
                }

                updateData.superTechnicianId = superTech.id;
                updateData.escalatedAt = now;
            }
        }

        await tx.supportSession.update({
            where: { id: sessionId },
            data: updateData,
        });

        return tx.supportSession.findUnique({
            where: { id: sessionId },
            select: sessionOverviewSelect,
        });
    });
}
