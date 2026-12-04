
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import {
    calculateInvoice,
    generateInvoiceNumber,
    generateInvoiceToken,
    hashInvoiceToken
} from "../services/invoice.service.js";

// ==================== CREATE INVOICE ====================

export const createInvoice = asyncHandler(
    async (req, res) => {

        const {
            supportSessionId,
            currency,
            items,
            taxAmount,
            discount,
            notes
        } = req.body;

        const calculated = calculateInvoice(
            items,
            taxAmount,
            discount
        );

        const invoice = await prisma.$transaction(
            async (tx) => {

                const sessionWhere =
                    req.user.role === "ADMIN"
                        ? { id: supportSessionId, status: "ACTIVE" }
                        : {
                              id: supportSessionId,
                              status: "ACTIVE",
                              OR: [
                                  { agentId: req.user.id },
                                  { superTechnicianId: req.user.id },
                              ],
                          };

                const locked = await tx.supportSession.updateMany({
                    where: sessionWhere,
                    data: {
                        updatedAt: new Date()
                    }
                });

                if (locked.count === 0) {
                    throw new ApiError(
                        404,
                        "Active assigned session not found"
                    );
                }

                const session =
                    await tx.supportSession.findUnique({
                        where: {
                            id: supportSessionId
                        }
                    });

                if (!session.diagnosis?.trim()) {
                    throw new ApiError(
                        400,
                        "Record technical diagnosis first"
                    );
                }

                const existing = await tx.invoice.findFirst({
                    where: {
                        supportSessionId,
                        status: {
                            not: "CANCELLED"
                        }
                    }
                });

                if (existing) {
                    throw new ApiError(
                        409,
                        "Invoice already exists for this session"
                    );
                }

                return tx.invoice.create({

                    data: {

                        invoiceNumber:
                            generateInvoiceNumber(),

                        supportSessionId,

                        currency,

                        subtotal:
                            calculated.subtotal,

                        taxAmount:
                            calculated.taxAmount,

                        discount:
                            calculated.discount,

                        totalAmount:
                            calculated.totalAmount,

                        notes,

                        status: "DRAFT",

                        items: {
                            create: calculated.items
                        }

                    },

                    include: {
                        items: true
                    }

                });

            }
        );

        const {
            publicTokenHash,
            ...safeInvoice
        } = invoice;

        res.status(201).json({

            success: true,

            message: "Invoice created successfully",

            data: safeInvoice

        });

    }
);

// ==================== GET EMPLOYEE INVOICE ====================

export const getInvoiceById = asyncHandler(
    async (req, res) => {

        const invoiceAccessFilter =
            req.user.role === "ADMIN"
                ? undefined
                : {
                      OR: [
                          { agentId: req.user.id },
                          { superTechnicianId: req.user.id },
                      ],
                  };

        const invoice = await prisma.invoice.findFirst({

            where: {
                id: req.params.id,
                ...(invoiceAccessFilter ? { supportSession: invoiceAccessFilter } : {}),
            },

            include: {

                items: true,

                supportSession: {

                    select: {

                        id: true,
                        category: true,
                        diagnosis: true,

                        customer: {
                            select: {
                                customerNumber: true,
                                name: true,
                                email: true,
                                phone: true
                            }
                        }

                    }

                }

            }

        });

        if (!invoice) {
            throw new ApiError(
                404,
                "Invoice not found"
            );
        }

        const {
            publicTokenHash,
            ...safeInvoice
        } = invoice;

        res.status(200).json({

            success: true,

            data: safeInvoice

        });

    }
);

// ==================== PUBLISH INVOICE ====================

export const publishInvoice = asyncHandler(
    async (req, res) => {

        const publishAccessFilter =
            req.user.role === "ADMIN"
                ? undefined
                : {
                      OR: [
                          { agentId: req.user.id },
                          { superTechnicianId: req.user.id },
                      ],
                  };

        const invoice = await prisma.invoice.findFirst({

            where: {
                id: req.params.id,
                ...(publishAccessFilter ? { supportSession: publishAccessFilter } : {}),
            }

        });

        if (!invoice) {
            throw new ApiError(
                404,
                "Invoice not found"
            );
        }

        if (invoice.status !== "DRAFT") {
            throw new ApiError(
                409,
                "Invoice is already published or unavailable"
            );
        }

        const frontendUrl =
            process.env.FRONTEND_URL ||
            "http://localhost:5173";

        const { token, tokenHash } =
            generateInvoiceToken();

        const invoiceUrl = new URL(
            `/invoice/${token}`,
            frontendUrl
        ).toString();

        const updated = await prisma.invoice.updateMany({

            where: {
                id: invoice.id,
                status: "DRAFT",
                ...(publishAccessFilter ? { supportSession: publishAccessFilter } : {}),
            },

            data: {
                publicTokenHash: tokenHash,
                status: "SENT",
                sentAt: new Date()
            }

        });

        if (updated.count === 0) {
            throw new ApiError(
                409,
                "Invoice has already been processed"
            );
        }

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            message: "Invoice published successfully",

            data: {

                invoiceId: invoice.id,

                invoiceNumber: invoice.invoiceNumber,

                invoiceUrl,

                publicToken: token,

                totalAmount: invoice.totalAmount,

                currency: invoice.currency,

                paymentUrl: invoice.paymentUrl,

                paymentAvailable: Boolean(
                    invoice.paymentUrl
                ),

                status: "SENT"

            }

        });

    }
);

// ==================== PUBLIC INVOICE ====================

export const getPublicInvoice = asyncHandler(
    async (req, res) => {

        const { token } = req.params;

        if (!/^[a-f0-9]{64}$/.test(token)) {
            throw new ApiError(
                404,
                "Invoice not found"
            );
        }

        const tokenHash = hashInvoiceToken(token);

        const invoice = await prisma.invoice.findFirst({

            where: {
                publicTokenHash: tokenHash,

                status: {
                    in: [
                        "SENT",
                        "PROCESSING",
                        "PAID",
                        "REFUNDED"
                    ]
                }
            },

            select: {

                invoiceNumber: true,
                status: true,
                currency: true,
                subtotal: true,
                taxAmount: true,
                discount: true,
                totalAmount: true,
                paymentUrl: true,
                notes: true,
                createdAt: true,
                dueDate: true,
                paidAt: true,

                items: {
                    select: {
                        description: true,
                        quantity: true,
                        unitPrice: true,
                        amount: true
                    }
                },

                supportSession: {

                    select: {

                        category: true,
                        diagnosis: true,

                        customer: {
                            select: {
                                customerNumber: true,
                                name: true
                            }
                        }

                    }

                }

            }

        });

        if (!invoice) {
            throw new ApiError(
                404,
                "Invoice not found"
            );
        }

        const paymentAvailable =
            invoice.status === "SENT" &&
            Boolean(invoice.paymentUrl);

        res.set("Cache-Control", "no-store");
        res.set("Referrer-Policy", "no-referrer");

        res.status(200).json({

            success: true,

            data: {

                ...invoice,

                paymentUrl: paymentAvailable
                    ? invoice.paymentUrl
                    : null,

                paymentAvailable

            }

        });

    }
);
