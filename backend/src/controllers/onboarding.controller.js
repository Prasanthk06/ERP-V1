import crypto from "node:crypto";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import { questions } from "../config/questions.js";

// ==================== GET QUESTIONS ====================

export const getQuestions = asyncHandler(
    async (req, res) => {

        res.status(200).json({
            success: true,
            data: questions
        });

    }
);

// ==================== CREATE GUEST CUSTOMER ====================

export const createGuestCustomer = asyncHandler(
    async (req, res) => {

        const {
            name,
            email,
            phone,
            category,
            issue
        } = req.body;

        // Generate secure guest session token

        const guestToken = crypto
            .randomBytes(32)
            .toString("hex");

        const guestTokenHash = crypto
            .createHash("sha256")
            .update(guestToken)
            .digest("hex");

        const guestTokenExpiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        // Create customer and support session together

        const result = await prisma.$transaction(
            async (tx) => {

                const rows = await tx.$queryRaw`
                    SELECT nextval(
                        'customer_number_seq'
                    )::integer AS number
                `;

                const customerNumber = rows[0].number;

                const customer = await tx.customer.create({

                    data: {
                        customerNumber,
                        name,
                        email,
                        phone
                    }

                });

                // All new requests remain pending
                // until manually assigned by Admin.

                const session = await tx.supportSession.create({

                    data: {
                        customerId: customer.id,
                        category,
                        issue,
                        status: "PENDING",
                        guestTokenHash,
                        guestTokenExpiresAt
                    }

                });

                return {
                    customer,
                    session
                };

            }
        );

        res.status(201).json({

            success: true,

            message: "Support request created successfully",

            data: {

                customerNumber:
                    result.customer.customerNumber,

                customerName:
                    result.customer.name,

                sessionId:
                    result.session.id,

                category:
                    result.session.category,

                status:
                    result.session.status,

                guestToken,

                guestTokenExpiresAt

            }

        });

    }
);

// ==================== SELECT SUPPORT MODE ====================

export const selectSupportMode = asyncHandler(
    async (req, res) => {

        const { mode } = req.body;

        const updated = await prisma.supportSession.updateMany({

            where: {
                id: req.guestSession.id,

                status: "PENDING",

                agentId: null,

                superTechnicianId: null,

                guestTokenExpiresAt: {
                    gt: new Date()
                }
            },

            data: {
                mode
            }

        });

        if (updated.count === 0) {

            throw new ApiError(
                409,
                "Support mode cannot be changed"
            );

        }

        // No automatic round-robin assignment.
        // The request waits for manual Admin dispatch.

        const session = await prisma.supportSession.findUnique({

            where: {
                id: req.guestSession.id
            },

            select: {
                id: true,
                mode: true,
                status: true,

                agent: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            }

        });

        res.status(200).json({

            success: true,

            message:
                session.status === "PENDING"
                    ? "Support request submitted. Awaiting administrator assignment."
                    : "Support mode selected successfully",

            data: {

                sessionId: session.id,

                mode: session.mode,

                status: session.status,

                agent: session.agent

            }

        });

    }
);

// ==================== GET GUEST SESSION ====================

export const getGuestSession = asyncHandler(
    async (req, res) => {

        const session = await prisma.supportSession.findUnique({

            where: {
                id: req.guestSession.id
            },

            select: {

                id: true,
                category: true,
                issue: true,
                mode: true,
                status: true,
                assignedAt: true,
                closedAt: true,
                createdAt: true,

                customer: {
                    select: {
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
                },

                escalatedAt: true

            }

        });

        if (!session) {

            throw new ApiError(
                404,
                "Support session not found"
            );

        }

        res.status(200).json({

            success: true,

            data: session

        });

    }
);