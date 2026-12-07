
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { z } from "zod";

// ==================== CUSTOMER PROJECTION ====================

export const customerPublicSelect = {
    id: true,
    customerNumber: true,
    name: true,
    email: true,
    phone: true,
};

// ==================== SESSION PROJECTION ====================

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

// ==================== TECHNICIAN ROSTER ====================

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

                where: {
                    status: "ACTIVE"
                },

                select: {
                    id: true
                },

            },

            escalatedSupport: {

                where: {
                    status: "ACTIVE"
                },

                select: {
                    id: true
                },

            },

        },

        orderBy: [
            { role: "asc" },
            { createdAt: "asc" }
        ],

    });

    return staff.map((member) => {

        const activeCallCount =
            member.role === "SUPER_TECHNICIAN"
                ? member.escalatedSupport.length
                : member.assignedSupport.length;

        let availability = "AVAILABLE";

        if (!member.active) {

            availability = "INACTIVE";

        } else if (
            activeCallCount >= member.maxConcurrentCalls
        ) {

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

            maxConcurrentCalls:
                member.maxConcurrentCalls,

            activeCallCount,

            lastAssignedAt:
                member.lastAssignedAt,

            availability,

        };

    });

}

// ==================== ADMIN MANUAL ASSIGNMENT ====================
const maxRetries = 3;
export async function assignSessionManually({

    sessionId,

    agentId,

    superTechnicianId

}) {

    const uuidSchema = z.string().uuid();

        if (!uuidSchema.safeParse(sessionId).success) {

            throw new ApiError(
                400,
                "Invalid support session ID"
            );

        }

        if (
            agentId !== undefined &&
            !uuidSchema.safeParse(agentId).success
        ) {

            throw new ApiError(
                400,
                "Invalid employee ID"
            );

        }

        if (
            superTechnicianId !== undefined &&
            superTechnicianId !== null &&
            !uuidSchema.safeParse(superTechnicianId).success
        ) {

            throw new ApiError(
                400,
                "Invalid super technician ID"
            );

        }

    const maxRetries = 3;

    for (
        let attempt = 0;
        attempt < maxRetries;
        attempt++
    ) {

        try {

            const result = await prisma.$transaction(

                async (tx) => {

                    const now = new Date();

                    // ==================== VERIFY SESSION ====================

                    const existing =
                        await tx.supportSession.findUnique({

                            where: {
                                id: sessionId
                            },

                            select: {

                                id: true,

                                status: true,

                                mode: true,

                                agentId: true,

                                superTechnicianId: true,

                                guestTokenExpiresAt: true

                            }

                        });

                    if (
                        !existing ||
                        existing.status === "CLOSED"
                    ) {

                        throw new ApiError(
                            404,
                            "Support session unavailable"
                        );

                    }

                    if (!existing.mode) {

                        throw new ApiError(
                            409,
                            "Customer has not selected a support mode"
                        );

                    }

                    if (
                        !existing.guestTokenExpiresAt ||
                        existing.guestTokenExpiresAt <= now
                    ) {

                        throw new ApiError(
                            409,
                            "Customer support session has expired"
                        );

                    }

                    const updateData = {};

                    // ==================== ASSIGN EMPLOYEE ====================

                    if (agentId) {

                        const employee =
                            await tx.user.findFirst({

                                where: {

                                    id: agentId,

                                    role: "AGENT",

                                    active: true

                                },

                                select: {

                                    id: true,

                                    maxConcurrentCalls: true,

                                    assignedSupport: {

                                        where: {

                                            status: "ACTIVE",

                                            id: {
                                                not: sessionId
                                            }

                                        },

                                        select: {
                                            id: true
                                        }

                                    }

                                }

                            });

                        if (!employee) {

                            throw new ApiError(
                                404,
                                "Selected employee is unavailable"
                            );

                        }

                        if (
                            existing.status === "ACTIVE" &&
                            existing.agentId &&
                            existing.agentId !== employee.id
                        ) {

                            throw new ApiError(
                                409,
                                "Active session reassignment is currently disabled"
                            );

                        }

                        if (
                            employee.assignedSupport.length >=
                            employee.maxConcurrentCalls
                        ) {

                            throw new ApiError(
                                409,
                                "Selected employee has reached maximum capacity"
                            );

                        }

                        updateData.agentId = employee.id;

                        updateData.status = "ACTIVE";

                        updateData.assignedAt = now;

                        await tx.user.update({

                            where: {
                                id: employee.id
                            },

                            data: {
                                lastAssignedAt: now
                            }

                        });

                    }

                    // ==================== SUPER TECHNICIAN ====================

                    if (superTechnicianId !== undefined) {

                        if (
                            !agentId &&
                            (
                                existing.status !== "ACTIVE" ||
                                !existing.agentId
                            )
                        ) {

                            throw new ApiError(
                                409,
                                "Assign an employee before escalating the session"
                            );

                        }

                        if (
                            existing.superTechnicianId &&
                            existing.superTechnicianId !==
                                superTechnicianId
                        ) {

                            throw new ApiError(
                                409,
                                "Changing an active super technician assignment is currently disabled"
                            );

                        }

                        if (superTechnicianId !== null) {

                            const superTech =
                                await tx.user.findFirst({

                                    where: {

                                        id: superTechnicianId,

                                        role: "SUPER_TECHNICIAN",

                                        active: true

                                    },

                                    select: {

                                        id: true,

                                        maxConcurrentCalls: true,

                                        escalatedSupport: {

                                            where: {

                                                status: "ACTIVE",

                                                id: {
                                                    not: sessionId
                                                }

                                            },

                                            select: {
                                                id: true
                                            }

                                        }

                                    }

                                });

                            if (!superTech) {

                                throw new ApiError(
                                    404,
                                    "Selected super technician is unavailable"
                                );

                            }

                            if (
                                superTech.escalatedSupport.length >=
                                superTech.maxConcurrentCalls
                            ) {

                                throw new ApiError(
                                    409,
                                    "Super technician has reached maximum capacity"
                                );

                            }

                            updateData.superTechnicianId =
                                superTech.id;

                            updateData.escalatedAt = now;

                            await tx.user.update({

                                where: {
                                    id: superTech.id
                                },

                                data: {
                                    lastAssignedAt: now
                                }

                            });

                        }

                    }

                    // ==================== VALIDATE UPDATE ====================

                    if (
                        Object.keys(updateData).length === 0
                    ) {

                        throw new ApiError(
                            400,
                            "No valid assignment provided"
                        );

                    }

                    // ==================== SAVE ASSIGNMENT ====================

                    const updated =
                        await tx.supportSession.updateMany({

                            where: {

                                id: sessionId,

                                status: existing.status,

                                agentId: existing.agentId,

                                superTechnicianId:
                                    existing.superTechnicianId,

                                guestTokenExpiresAt: {
                                    gt: new Date()
                                }

                            },

                            data: updateData

                        });

                    if (!updated.count) {

                        throw new ApiError(
                            409,
                            "Session assignment has changed. Refresh and retry."
                        );

                    }

                    // ==================== GET UPDATED SESSION ====================

                    const session =
                        await tx.supportSession.findUnique({

                            where: {
                                id: sessionId
                            },

                            select: sessionOverviewSelect

                        });

                    if (!session) {

                        throw new ApiError(
                            404,
                            "Updated support session not found"
                        );

                    }

                    // ==================== NOTIFICATION FLAGS ====================

                    // Identify whether a new employee has
                    // actually been assigned to this session.

                    const employeeNewlyAssigned = Boolean(

                        session.agentId &&

                        existing.agentId !== session.agentId

                    );

                    // Identify whether a new Super Technician
                    // has actually been assigned.

                    const superTechnicianNewlyAssigned = Boolean(

                        session.superTechnicianId &&

                        existing.superTechnicianId !==
                            session.superTechnicianId

                    );

                    // These flags allow the Admin controller
                    // to prevent duplicate Slack notifications.

                    return {

                        session,

                        employeeNewlyAssigned,

                        superTechnicianNewlyAssigned

                    };

                },

                {
                    isolationLevel: "Serializable"
                }

            );

            // Return only after the transaction succeeds.

            return result;

        } catch (error) {

            // ==================== TRANSACTION RETRY ====================

            if (error.code === "P2034") {

                if (attempt < maxRetries - 1) {

                    continue;

                }

                throw new ApiError(
                    409,
                    "Concurrent assignment detected. Please retry."
                );

            }

            throw error;

        }

    }

}
