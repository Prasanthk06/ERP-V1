
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";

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
    closedBy: { select: { id: true, name: true } },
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

    invoices: {
        where: {
            status: {
                not: "CANCELLED",
            },
        },
        select: {
            id: true,
            invoiceNumber: true,
            status: true,
            totalAmount: true,
            currency: true,
            paidAt: true,
            createdAt: true,
        },
        orderBy: {
            createdAt: "desc",
        },
    },

};

export async function getSupportMetrics(scope = {}, staffId) {
    const completedScope = staffId
        ? { OR: [{ closedById: staffId }, { ...scope, closedById: null }] }
        : {};
    const [completedProjects, paidInvoices] = await Promise.all([
        prisma.supportSession.count({ where: { ...completedScope, status: "CLOSED" } }),
        prisma.invoice.groupBy({
            by: ["currency"],
            where: { status: "PAID", supportSession: scope },
            _sum: { totalAmount: true },
            orderBy: { currency: "asc" },
        }),
    ]);

    return {
        completedProjects,
        earnings: paidInvoices.map(invoice => ({
            currency: invoice.currency,
            amount: Number(invoice._sum.totalAmount ?? 0),
        })),
    };
}

// ==================== TECHNICIAN ROSTER ====================

export async function getTechnicianRoster(client = prisma) {

    const staff = await client.user.findMany({

        where: {
            removedAt: null,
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

            _count: { select: { closedSupport: { where: { status: "CLOSED" } } } },
            assignedSupport: {

                where: {
                    status: {
                        in: ["ACTIVE", "CLOSED"],
                    },
                },

                select: {
                    id: true,
                    status: true,
                    closedById: true,
                    invoices: {
                        where: {
                            status: "PAID",
                        },
                        select: {
                            totalAmount: true,
                            currency: true,
                        },
                    },
                },

            },

            escalatedSupport: {

                where: {
                    status: {
                        in: ["ACTIVE", "CLOSED"],
                    },
                },

                select: {
                    id: true,
                    status: true,
                    closedById: true,
                    invoices: {
                        where: {
                            status: "PAID",
                        },
                        select: {
                            totalAmount: true,
                            currency: true,
                        },
                    },
                },

            },

        },

        orderBy: [
            { role: "asc" },
            { createdAt: "asc" }
        ],

    });

    return staff.map((member) => {

        const ownedSessions =
            member.role === "SUPER_TECHNICIAN"
                ? member.escalatedSupport
                : member.assignedSupport;

        const activeCallCount = ownedSessions.filter(
            (s) => s.status === "ACTIVE"
        ).length;

        const completedProjects = member._count.closedSupport + ownedSessions.filter(
            (s) => s.status === "CLOSED" && !s.closedById
        ).length;

        const earnings = new Map();
        for (const session of ownedSessions) {
            for (const invoice of session.invoices) {
                const cents = Math.round(Number(invoice.totalAmount) * 100);
                earnings.set(invoice.currency, (earnings.get(invoice.currency) ?? 0) + cents);
            }
        }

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

            completedProjects,

            earnings: Array.from(earnings, ([currency, cents]) => ({ currency, amount: cents / 100 })),

            lastAssignedAt:
                member.lastAssignedAt,

            availability,

        };

    });

}

// ==================== ADMIN MANUAL ASSIGNMENT ====================

export async function assignSessionManually({

    sessionId,

    agentId,

    superTechnicianId

}) {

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
                        existing.status === "PENDING" &&
                        (!existing.guestTokenExpiresAt ||
                        existing.guestTokenExpiresAt <= now)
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

                                ...(existing.status === "PENDING"
                                    ? { guestTokenExpiresAt: { gt: new Date() } }
                                    : {})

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
                        previousAgentId: existing.agentId,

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
