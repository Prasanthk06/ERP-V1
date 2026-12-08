import crypto from "node:crypto";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import { questions } from "../config/questions.js";

import {
    sendSlackNotification,
    escapeSlackText
} from "../services/slack.service.js";

// ==================== SLACK HELPER ====================

function notifySlack(message, channel = "ERP") {

    void sendSlackNotification(
        message,
        channel
    ).catch(() => {

        console.error(
            `[Slack][${channel}] Unexpected notification failure.`
        );

    });

}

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

        res.set("Cache-Control", "no-store");

        const {

            name,

            email,

            phone,

            category,

            issue

        } = req.body;

        // ==================== GENERATE SECURE GUEST TOKEN ====================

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

        // ==================== CREATE CUSTOMER AND SUPPORT SESSION ====================

        const result = await prisma.$transaction(

            async (tx) => {

                const rows = await tx.$queryRaw`

                    SELECT nextval(
                        'customer_number_seq'
                    )::integer AS number

                `;

                const customerNumber =
                    rows[0].number;

                if (

                    !Number.isInteger(customerNumber) ||

                    customerNumber < 1000000 ||

                    customerNumber > 9999999

                ) {

                    throw new ApiError(

                        503,

                        "Customer registration temporarily unavailable"

                    );

                }

                // ==================== CREATE CUSTOMER ====================

                const customer = await tx.customer.create({

                    data: {

                        customerNumber,

                        name,

                        email,

                        phone

                    }

                });

                // All requests remain pending until
                // manually assigned by Admin.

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

        // ==================== MARKETING LEAD NOTIFICATION ====================

        const serviceLabels = {

            PRINTER: "Printer",

            SERVER: "Server",

            WIFI: "Wi-Fi"

        };

        notifySlack(

            [

                ":dart: *New Lead Registered*",

                "",

                `*Customer ID:* #${result.customer.customerNumber}`,

                `*Customer Name:* ${escapeSlackText(
                    result.customer.name || "Not provided"
                )}`,

                `*Service:* ${escapeSlackText(
                    serviceLabels[result.session.category] ||
                    result.session.category ||
                    "Not specified"
                )}`,

                "*Source:* Website",

                "*Status:* Registered"

            ].join("\n"),

            "MARKETING"

        );

        // ==================== RESPONSE ====================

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

        // Only the first successful mode selection
        // should generate a new support request alert.

        const updated = await prisma.supportSession.updateMany({

            where: {

                id: req.guestSession.id,

                guestTokenHash:
                    req.guestTokenHash,

                status: "PENDING",

                agentId: null,

                superTechnicianId: null,

                mode: null,

                guestTokenExpiresAt: {

                    gt: new Date()

                }

            },

            data: {

                mode

            }

        });

        // ==================== RETRIEVE SUPPORT SESSION ====================

        const session = await prisma.supportSession.findUnique({

            where: {

                id: req.guestSession.id,

                guestTokenHash:
                    req.guestTokenHash,

                guestTokenExpiresAt: {

                    gt: new Date()

                }

            },

            select: {

                id: true,

                mode: true,

                category: true,

                status: true,

                guestTokenExpiresAt: true,

                customer: {

                    select: {

                        customerNumber: true

                    }

                },

                agent: {

                    select: {

                        id: true,

                        name: true

                    }

                }

            }

        });

        if (!session) {

            throw new ApiError(

                404,

                "Support session not found"

            );

        }

        // ==================== SUPPORT MODE RETRY PROTECTION ====================

        // Allow a retry of the same mode selection
        // without sending duplicate notifications.

        if (updated.count === 0) {

            const isValidRetry =

                session.mode === mode &&

                ["PENDING", "ACTIVE"].includes(
                    session.status
                ) &&

                session.guestTokenExpiresAt &&

                session.guestTokenExpiresAt > new Date();

            if (!isValidRetry) {

                throw new ApiError(

                    409,

                    "Support mode cannot be changed"

                );

            }

        }

        // ==================== SLACK NOTIFICATION ====================

        // Preserve the original support notification.
        // Send only when the first mode selection succeeds.

        if (updated.count === 1) {

            const modeLabels = {

                VOICE: "Voice Assistance",

                SCREEN_SHARE: "Screen Sharing",

                REMOTE_ACCESS: "Remote Assistance"

            };

            notifySlack(

                [

                    ":rotating_light: *New Technical Support Request*",

                    "",

                    `*Customer ID:* ${session.customer.customerNumber}`,

                    `*Session ID:* ${session.id}`,

                    `*Service:* ${session.category}`,

                    `*Assistance Mode:* ${
                        modeLabels[session.mode] ||
                        session.mode
                    }`,

                    `*Status:* ${
                        session.status === "PENDING"
                            ? "Awaiting Admin Assignment"
                            : session.status
                    }`,

                    `*Time:* ${new Date().toISOString()}`,

                    "",

                    session.status === "PENDING"

                        ? "*Action Required:* Open the ERP Admin Dashboard and assign an available employee."

                        : "Check the ERP Admin Dashboard for the current assignment.",

                    "",

                    "_Lin & S ERP — Support Operations_"

                ].join("\n"),

                "ERP"

            );

        }

        // No automatic round-robin assignment.
        // Requests wait for manual Admin dispatch.

        // ==================== RESPONSE ====================

        res.status(200).json({

            success: true,

            message:

                session.status === "PENDING"

                    ? "Support request submitted. Awaiting administrator assignment."

                    : "Support mode selected successfully",

            data: {

                sessionId:
                    session.id,

                mode:
                    session.mode,

                status:
                    session.status,

                agent:
                    session.agent

            }

        });

    }

);

// ==================== GET GUEST SESSION ====================

export const getGuestSession = asyncHandler(

    async (req, res) => {

        const session =
            await prisma.supportSession.findFirst({

                where: {

                    id: req.guestSession.id,

                    guestTokenHash:
                        req.guestTokenHash,

                    guestTokenExpiresAt: {

                        gt: new Date()

                    },

                    status: {

                        in: [

                            "PENDING",

                            "ACTIVE",

                            "CLOSED"

                        ]

                    }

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

                401,

                "Guest session invalid or expired"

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