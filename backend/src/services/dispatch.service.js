
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { z } from "zod";
import {
    getEmployeePresence
} from "./presence.service.js";

// ==================== CUSTOMER PROJECTION ====================

export const customerPublicSelect = {
    id: true,
    customerNumber: true,
    name: true,
    email: true,
    phone: true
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
    closedById: true,
    assignedAt: true,
    escalatedAt: true,
    closedAt: true,
    createdAt: true,

    closedBy: {
        select: {
            id: true,
            name: true
        }
    },

    customer: {
        select: customerPublicSelect
    },

    agent: {
        select: {
            id: true,
            name: true,
            email: true,
            role: true
        }
    },

    superTechnician: {
        select: {
            id: true,
            name: true,
            email: true,
            role: true
        }
    },

    invoices: {
        where: {
            status: {
                not: "CANCELLED"
            }
        },

        select: {
            id: true,
            invoiceNumber: true,
            source: true,
            status: true,
            totalAmount: true,
            currency: true,
            paidAt: true,
            createdAt: true,
            dueDate: true,
            publicTokenExpiresAt: true,
            paymentValidityMinutes: true
        },

        orderBy: {
            createdAt: "desc"
        }
    }
};

// ==================== SUPPORT METRICS ====================

export async function getSupportMetrics(
    scope = {},
    staffId
) {

    const hasScope =
        Object.keys(scope).length > 0;

    const effectiveScope = hasScope
        ? scope
        : staffId
            ? {
                OR: [
                    { agentId: staffId },
                    { superTechnicianId: staffId }
                ]
            }
            : {};

    const isGlobal =
        !staffId && !hasScope;

    // Count projects actually closed by staff.
    // Preserve historical assignments where
    // closedById was not recorded.

    const completedScope = staffId
        ? {
            OR: [
                {
                    closedById: staffId
                },
                {
                    AND: [
                        effectiveScope,
                        { closedById: null }
                    ]
                }
            ]
        }
        : effectiveScope;

    // Include both session invoices and
    // standalone direct-call invoices.

    let invoiceScope;

    if (isGlobal) {

        invoiceScope = {};

    } else if (staffId) {

        invoiceScope = {
            OR: [
                {
                    source: "SUPPORT_SESSION",
                    supportSession: {
                        is: effectiveScope
                    }
                },
                {
                    source: "DIRECT_CALL",
                    createdById: staffId
                }
            ]
        };

    } else {

        invoiceScope = {
            source: "SUPPORT_SESSION",
            supportSession: {
                is: effectiveScope
            }
        };

    }

    const [
        completedProjects,
        paidInvoices
    ] = await Promise.all([

        prisma.supportSession.count({
            where: {
                ...completedScope,
                status: "CLOSED"
            }
        }),

        prisma.invoice.groupBy({
            by: ["currency"],

            where: {
                ...invoiceScope,
                status: "PAID"
            },

            _sum: {
                totalAmount: true
            },

            orderBy: {
                currency: "asc"
            }
        })

    ]);

    return {
        completedProjects,

        earnings: paidInvoices.map(invoice => ({
            currency: invoice.currency,
            amount: Number(
                invoice._sum.totalAmount ?? 0
            )
        }))
    };
}

// ==================== TECHNICIAN ROSTER ====================

export async function getTechnicianRoster(
    client = prisma
) {

    const staff = await client.user.findMany({

        where: {
            removedAt: null,

            role: {
                in: [
                    "AGENT",
                    "SUPER_TECHNICIAN"
                ]
            }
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

            // ==================== COMPLETED PROJECTS ====================

            _count: {
                select: {
                    closedSupport: {
                        where: {
                            status: "CLOSED"
                        }
                    }
                }
            },

            // ==================== EMPLOYEE SESSIONS ====================

            assignedSupport: {
                where: {
                    status: {
                        in: [
                            "ACTIVE",
                            "CLOSED"
                        ]
                    }
                },

                select: {
                    id: true,
                    status: true,
                    closedById: true,

                    invoices: {
                        where: {
                            status: "PAID",
                            source: "SUPPORT_SESSION"
                        },

                        select: {
                            id: true,
                            totalAmount: true,
                            currency: true
                        }
                    }
                }
            },

            // ==================== SUPER TECHNICIAN SESSIONS ====================

            escalatedSupport: {
                where: {
                    status: {
                        in: [
                            "ACTIVE",
                            "CLOSED"
                        ]
                    }
                },

                select: {
                    id: true,
                    status: true,
                    closedById: true,

                    invoices: {
                        where: {
                            status: "PAID",
                            source: "SUPPORT_SESSION"
                        },

                        select: {
                            id: true,
                            totalAmount: true,
                            currency: true
                        }
                    }
                }
            },

            // ==================== DIRECT-CALL INVOICES ====================

            createdInvoices: {
                where: {
                    source: "DIRECT_CALL",
                    status: "PAID"
                },

                select: {
                    id: true,
                    totalAmount: true,
                    currency: true
                }
            }
        },

        orderBy: [
            {
                role: "asc"
            },
            {
                createdAt: "asc"
            }
        ]
    });

    return staff.map(member => {

        const ownedSessions =
            member.role === "SUPER_TECHNICIAN"
                ? member.escalatedSupport
                : member.assignedSupport;

        // ==================== ACTIVE CALL COUNT ====================

        const activeCallCount =
            ownedSessions.filter(
                session => session.status === "ACTIVE"
            ).length;

        // ==================== COMPLETED PROJECTS ====================

        const completedProjects =
            member._count.closedSupport +

            ownedSessions.filter(
                session =>
                    session.status === "CLOSED" &&
                    !session.closedById
            ).length;

        // ==================== EARNINGS CALCULATION ====================

        const earnings = new Map();

        const countedInvoices = new Set();

        function addInvoice(invoice) {

            if (countedInvoices.has(invoice.id)) {
                return;
            }

            countedInvoices.add(invoice.id);

            const amountInCents = BigInt(
                invoice.totalAmount
                    .mul(100)
                    .toFixed(0)
            );

            const existingAmount =
                earnings.get(invoice.currency) ??
                0n;

            earnings.set(
                invoice.currency,
                existingAmount + amountInCents
            );
        }

        // Revenue from support sessions.

        for (const session of ownedSessions) {

            for (const invoice of session.invoices) {

                addInvoice(invoice);

            }

        }

        // Revenue from standalone direct-call invoices.

        for (const invoice of member.createdInvoices) {

            addInvoice(invoice);

        }

        // ==================== EMPLOYEE PRESENCE ====================

        const presence =
            getEmployeePresence(member.id);

        const online =
            member.active && presence.online;

        let presenceStatus = "OFFLINE";

        if (!member.active) {

            presenceStatus = "DISABLED";

        } else if (online && activeCallCount > 0) {

            presenceStatus = "BUSY";

        } else if (online) {

            presenceStatus = "ONLINE";

        }

        // ==================== EMPLOYEE AVAILABILITY ====================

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
        // ==================== FINAL EMPLOYEE RESPONSE ====================

        return {
            id: member.id,

            name: member.name,

            email: member.email,

            role: member.role,

            active: member.active,

            online,

            presenceStatus,

            lassSeenAt: presence.lastSeenAt,

            maxConcurrentCalls:
                member.maxConcurrentCalls,

            activeCallCount,

            completedProjects,

            earnings: Array.from(
                earnings,
                ([currency, cents]) => ({
                    currency,
                    amount: Number(cents) / 100
                })
            ),

            lastAssignedAt:
                member.lastAssignedAt,

            availability
        };

    });
}

// ==================== ADMIN MANUAL ASSIGNMENT ====================

const MAX_RETRIES = 3;

export async function assignSessionManually({
    sessionId,
    agentId,
    superTechnicianId
}) {

    // ==================== INPUT VALIDATION ====================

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

    // ==================== TRANSACTION RETRY ====================

    for (
        let attempt = 0;
        attempt < MAX_RETRIES;
        attempt++
    ) {

        try {

            const result = await prisma.$transaction(

                async tx => {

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

                    // ==================== STRICT TOKEN EXPIRY ====================

                    // Restore our original restriction.
                    // Expired guest sessions cannot be assigned
                    // or escalated.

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

                                    active: true,

                                    removedAt: null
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

                        // ==================== ACTIVE SESSION PROTECTION ====================

                        // Do not switch employees during an
                        // active remote-support session.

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

                        // ==================== CAPACITY PROTECTION ====================

                        if (
                            employee.assignedSupport.length >=
                            employee.maxConcurrentCalls
                        ) {

                            throw new ApiError(
                                409,
                                "Selected employee has reached maximum capacity"
                            );

                        }

                        updateData.agentId =
                            employee.id;

                        updateData.status =
                            "ACTIVE";

                        // Do not overwrite assignment history
                        // when the same employee is submitted.

                        if (
                            existing.agentId !== employee.id ||
                            existing.status !== "ACTIVE"
                        ) {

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

                    }

                    // ==================== SUPER TECHNICIAN ====================

                    if (
                        superTechnicianId !== undefined
                    ) {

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

                        // Preserve our existing restriction
                        // against changing active escalation
                        // assignments.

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

                                        role:
                                            "SUPER_TECHNICIAN",

                                        active: true,

                                        removedAt: null
                                    },

                                    select: {
                                        id: true,

                                        maxConcurrentCalls:
                                            true,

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

                            if (
                                existing.superTechnicianId !==
                                superTech.id
                            ) {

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

                                // Recheck guest expiration
                                // immediately before updating.

                                guestTokenExpiresAt: {
                                    gt: new Date()
                                }
                            },

                            data: updateData

                        });

                    if (updated.count !== 1) {

                        throw new ApiError(
                            409,
                            "Session assignment has changed or expired. Refresh and retry."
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

                    const employeeNewlyAssigned = Boolean(

                        session.agentId &&

                        existing.agentId !==
                            session.agentId

                    );

                    const superTechnicianNewlyAssigned =
                        Boolean(

                            session.superTechnicianId &&

                            existing.superTechnicianId !==
                                session.superTechnicianId

                        );

                    return {
                        session,

                        employeeNewlyAssigned,

                        previousAgentId:
                            existing.agentId,

                        superTechnicianNewlyAssigned
                    };

                },

                {
                    isolationLevel: "Serializable"
                }

            );

            return result;

        } catch (error) {

            // ==================== CONCURRENCY RETRY ====================

            if (error.code === "P2034") {

                if (attempt < MAX_RETRIES - 1) {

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
