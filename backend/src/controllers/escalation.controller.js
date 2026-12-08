import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { z } from "zod";

const ESCALATION_THRESHOLD_MS = 120000;

const uuidSchema = z.string().uuid();

const monitoringSelect = {
    id: true,
    status: true,
    category: true,
    mode: true,
    issue: true,
    assignedAt: true,
    escalatedAt: true,
    guestTokenExpiresAt: true,

    customer: {
        select: {
            id: true,
            customerNumber: true,
            name: true
        }
    },

    agent: {
        select: {
            id: true,
            name: true
        }
    },

    superTechnician: {
        select: {
            id: true,
            name: true
        }
    }
};

function validateId(value) {

    if (!uuidSchema.safeParse(value).success) {
        throw new ApiError(400, "Invalid ID");
    }

    return value;
}

async function runTransaction(callback) {

    for (let attempt = 0; attempt < 3; attempt++) {

        try {

            return await prisma.$transaction(callback, {
                isolationLevel: "Serializable"
            });

        } catch (error) {

            if (error.code === "P2002") {
                throw new ApiError(
                    409,
                    "An escalation request already exists"
                );
            }

            if (error.code !== "P2034") {
                throw error;
            }

            if (attempt === 2) {
                throw new ApiError(
                    409,
                    "Concurrent update detected. Please retry."
                );
            }
        }
    }
}

async function getAvailableSuperTechnician(tx, userId) {

    const technician = await tx.user.findFirst({
        where: {
            id: userId,
            role: "SUPER_TECHNICIAN",
            active: true,
            removedAt: null
        },
        select: {
            id: true,
            name: true,
            maxConcurrentCalls: true
        }
    });

    if (!technician) {
        throw new ApiError(
            404,
            "Super Technician is unavailable"
        );
    }

    const activeCallCount = await tx.supportSession.count({
        where: {
            superTechnicianId: userId,
            status: "ACTIVE"
        }
    });

    if (
        activeCallCount >= technician.maxConcurrentCalls
    ) {
        throw new ApiError(
            409,
            "Super Technician has reached maximum capacity"
        );
    }

    return technician;
}

// ==================== SUPER TECHNICIAN DIRECTORY ====================

export const getSuperTechnicians = asyncHandler(
    async (req, res) => {

        const technicians = await prisma.user.findMany({

            where: {
                role: "SUPER_TECHNICIAN",
                active: true,
                removedAt: null
            },

            select: {
                id: true,
                name: true,
                maxConcurrentCalls: true,

                _count: {
                    select: {
                        escalatedSupport: {
                            where: {
                                status: "ACTIVE"
                            }
                        }
                    }
                }
            },

            orderBy: {
                name: "asc"
            }
        });

        const data = technicians.map(technician => ({

            id: technician.id,
            name: technician.name,

            activeCallCount:
                technician._count.escalatedSupport,

            maxConcurrentCalls:
                technician.maxConcurrentCalls,

            available:
                technician._count.escalatedSupport <
                technician.maxConcurrentCalls
        }));

        res.status(200).json({
            success: true,
            data
        });
    }
);

// ==================== REQUEST ESCALATION ====================

export const requestEscalation = asyncHandler(
    async (req, res) => {

        const sessionId = validateId(req.params.id);

        const requestedToId = validateId(
            req.body.superTechnicianId
        );

        const request = await runTransaction(
            async tx => {

                const session =
                    await tx.supportSession.findFirst({

                        where: {
                            id: sessionId,
                            agentId: req.user.id,
                            status: "ACTIVE",
                            superTechnicianId: null,
                            guestTokenExpiresAt: {
                                gt: new Date()
                            }
                        }
                    });

                if (!session) {
                    throw new ApiError(
                        409,
                        "Session is unavailable for escalation"
                    );
                }

                const existing =
                    await tx.escalationRequest.findFirst({

                        where: {
                            sessionId,
                            status: "PENDING"
                        }
                    });

                if (existing) {

                    if (
                        existing.requestedById === req.user.id &&
                        existing.requestedToId === requestedToId
                    ) {
                        return existing;
                    }

                    throw new ApiError(
                        409,
                        "An escalation request is already pending"
                    );
                }

                await getAvailableSuperTechnician(
                    tx,
                    requestedToId
                );

                return tx.escalationRequest.create({

                    data: {
                        sessionId,
                        requestedById: req.user.id,
                        requestedToId
                    }
                });
            }
        );

        res.status(201).json({
            success: true,
            message: "Super Technician assistance requested",
            data: request
        });
    }
);

// ==================== GET ESCALATION REQUESTS ====================

export const getEscalationRequests = asyncHandler(
    async (req, res) => {

        const requests =
            await prisma.escalationRequest.findMany({

                where: {
                    requestedToId: req.user.id,
                    status: "PENDING",

                    session: {
                        status: "ACTIVE",
                        superTechnicianId: null,
                        guestTokenExpiresAt: {
                            gt: new Date()
                        }
                    }
                },

                include: {

                    requestedBy: {
                        select: {
                            id: true,
                            name: true
                        }
                    },

                    session: {
                        select: monitoringSelect
                    }
                },

                orderBy: {
                    createdAt: "asc"
                }
            });

        res.status(200).json({
            success: true,
            data: requests.filter(
                request =>
                    request.session.agent?.id ===
                    request.requestedById
            )
        });
    }
);

// ==================== ACCEPT ESCALATION ====================

export const acceptEscalation = asyncHandler(
    async (req, res) => {

        const requestId = validateId(req.params.id);

        const session = await runTransaction(
            async tx => {

                const request =
                    await tx.escalationRequest.findFirst({

                        where: {
                            id: requestId,
                            requestedToId: req.user.id,
                            status: "PENDING"
                        }
                    });

                if (!request) {
                    throw new ApiError(
                        404,
                        "Escalation request not found"
                    );
                }

                await getAvailableSuperTechnician(
                    tx,
                    req.user.id
                );

                const now = new Date();

                const updated =
                    await tx.supportSession.updateMany({

                        where: {
                            id: request.sessionId,
                            status: "ACTIVE",
                            agentId: request.requestedById,
                            superTechnicianId: null,

                            guestTokenExpiresAt: {
                                gt: now
                            }
                        },

                        data: {
                            superTechnicianId: req.user.id,
                            escalatedAt: now
                        }
                    });

                if (updated.count !== 1) {
                    throw new ApiError(
                        409,
                        "Session is no longer available"
                    );
                }

                const accepted =
                    await tx.escalationRequest.updateMany({

                        where: {
                            id: requestId,
                            status: "PENDING",
                            requestedToId: req.user.id
                        },

                        data: {
                            status: "ACCEPTED",
                            respondedAt: now
                        }
                    });

                if (accepted.count !== 1) {
                    throw new ApiError(
                        409,
                        "Request is no longer pending"
                    );
                }

                await tx.user.update({

                    where: {
                        id: req.user.id
                    },

                    data: {
                        lastAssignedAt: now
                    }
                });

                return tx.supportSession.findUnique({

                    where: {
                        id: request.sessionId
                    },

                    select: monitoringSelect
                });
            }
        );

        res.status(200).json({
            success: true,
            message: "Escalation accepted",
            data: session
        });
    }
);

// ==================== DECLINE ESCALATION ====================

export const declineEscalation = asyncHandler(
    async (req, res) => {

        const requestId = validateId(req.params.id);

        const result =
            await prisma.escalationRequest.updateMany({

                where: {
                    id: requestId,
                    requestedToId: req.user.id,
                    status: "PENDING"
                },

                data: {
                    status: "DECLINED",
                    respondedAt: new Date()
                }
            });

        if (result.count !== 1) {
            throw new ApiError(
                404,
                "Pending escalation request not found"
            );
        }

        res.status(200).json({
            success: true,
            message: "Escalation request declined"
        });
    }
);

// ==================== MONITOR ALL ACTIVE SESSIONS ====================

export const getMonitoringSessions = asyncHandler(
    async (req, res) => {

        const now = new Date();

        const sessions =
            await prisma.supportSession.findMany({

                where: {
                    status: "ACTIVE",

                    guestTokenExpiresAt: {
                        gt: now
                    }
                },

                select: {

                    ...monitoringSelect,

                    escalationRequests: {

                        where: {
                            status: "PENDING"
                        },

                        select: {
                            id: true,
                            requestedToId: true,
                            requestedById: true
                        },

                        take: 1
                    }
                },

                orderBy: {
                    assignedAt: "asc"
                }
            });

        const data = sessions.map(session => {

            const elapsedSeconds = session.assignedAt

                ? Math.max(
                    0,
                    Math.floor(
                        (
                            now.getTime() -
                            session.assignedAt.getTime()
                        ) / 1000
                    )
                )

                : 0;

            const pendingRequest =
                session.escalationRequests[0];

            const hasPendingRequest =
                Boolean(pendingRequest);

            const assignedToMe =
                session.superTechnician?.id === req.user.id;

            const canSelfJoin =

                !session.superTechnician &&
                Boolean(session.agent) &&
                !hasPendingRequest &&
                elapsedSeconds >= 120;

            const {
                escalationRequests,
                guestTokenExpiresAt,
                ...publicSession
            } = session;

            return {
                ...publicSession,
                elapsedSeconds,
                assignedToMe,
                hasPendingRequest,
                canSelfJoin
            };
        });

        res.status(200).json({
            success: true,
            data
        });
    }
);

// ==================== SELF-JOIN AFTER TWO MINUTES ====================

export const joinEscalation = asyncHandler(
    async (req, res) => {

        const sessionId = validateId(req.params.id);

        const session = await runTransaction(
            async tx => {

                const now = new Date();

                const threshold = new Date(
                    now.getTime() -
                    ESCALATION_THRESHOLD_MS
                );

                const existing =
                    await tx.supportSession.findFirst({

                        where: {
                            id: sessionId,
                            status: "ACTIVE",

                            guestTokenExpiresAt: {
                                gt: now
                            }
                        }
                    });

                if (!existing) {
                    throw new ApiError(
                        404,
                        "Active session not found"
                    );
                }

                if (
                    existing.superTechnicianId === req.user.id
                ) {

                    return tx.supportSession.findUnique({

                        where: {
                            id: sessionId
                        },

                        select: monitoringSelect
                    });
                }

                if (
                    existing.superTechnicianId ||
                    !existing.agentId
                ) {
                    throw new ApiError(
                        409,
                        "Session is not available for self-assignment"
                    );
                }

                if (
                    !existing.assignedAt ||
                    existing.assignedAt > threshold
                ) {
                    throw new ApiError(
                        409,
                        "Session must be active for at least two minutes"
                    );
                }

                const pendingRequest =
                    await tx.escalationRequest.findFirst({

                        where: {
                            sessionId,
                            status: "PENDING"
                        }
                    });

                if (pendingRequest) {
                    throw new ApiError(
                        409,
                        "An assistance request is already pending"
                    );
                }

                await getAvailableSuperTechnician(
                    tx,
                    req.user.id
                );

                const updated =
                    await tx.supportSession.updateMany({

                        where: {
                            id: sessionId,
                            status: "ACTIVE",
                            agentId: existing.agentId,
                            superTechnicianId: null,

                            assignedAt: {
                                lte: threshold
                            },

                            guestTokenExpiresAt: {
                                gt: now
                            }
                        },

                        data: {
                            superTechnicianId: req.user.id,
                            escalatedAt: now
                        }
                    });

                if (updated.count !== 1) {
                    throw new ApiError(
                        409,
                        "Session was assigned or changed"
                    );
                }

                await tx.user.update({

                    where: {
                        id: req.user.id
                    },

                    data: {
                        lastAssignedAt: now
                    }
                });

                return tx.supportSession.findUnique({

                    where: {
                        id: sessionId
                    },

                    select: monitoringSelect
                });
            }
        );

        res.status(200).json({
            success: true,
            message: "Successfully assigned to support session",
            data: session
        });
    }
);

// ==================== READ-ONLY CUSTOMER DIRECTORY ====================

export const getMonitoringCustomers = asyncHandler(
    async (req, res) => {

        const search = String(
            req.query.search || ""
        ).trim().slice(0, 100);

        const requestedPage = Number(req.query.page);

        const page = Number.isSafeInteger(requestedPage)
            ? Math.max(1, Math.min(requestedPage, 10000))
            : 1;

        const pageSize = 20;

        const where = search

            ? {
                OR: [
                    {
                        name: {
                            contains: search,
                            mode: "insensitive"
                        }
                    },
                    ...(/^\d{7}$/.test(search)
                        ? [{
                            customerNumber: Number(search)
                        }]
                        : [])
                ]
            }

            : {};

        const [customers, total] =
            await prisma.$transaction([

                prisma.customer.findMany({

                    where,

                    select: {
                        id: true,
                        customerNumber: true,
                        name: true,
                        createdAt: true
                    },

                    skip: (page - 1) * pageSize,
                    take: pageSize,

                    orderBy: [
                        { createdAt: "desc" },
                        { id: "desc" }
                    ]
                }),

                prisma.customer.count({ where })
            ]);

        res.status(200).json({

            success: true,

            data: {
                items: customers,
                page,
                pageSize,
                total,
                totalPages: Math.ceil(total / pageSize)
            }
        });
    }
);