import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import { z } from "zod";

import {
    reconcileInvoicePayment
} from "../services/invoice-reconciliation.service.js";

import {
    createPayPalOrder,
    capturePayPalOrder,
    getPayPalOrder,
    verifyPayPalWebhook
} from "../services/paypal.service.js";

import {
    confirmPayment
} from "../services/payment.service.js";

// ==================== CREATE CHECKOUT ====================

export const createCheckout = asyncHandler(
    async (req, res) => {

        const order = await prisma.order.findFirst({
            where: {
                id: req.body.orderId,
                customer: {
                    userId: req.user.id
                }
            }
        });

        if (!order) {
            throw new ApiError(404, "Order not found");
        }

        if (order.status !== "PENDING") {
            throw new ApiError(
                409,
                "Order is not pending"
            );
        }

        let payment = await prisma.payment.upsert({
            where: {
                id: order.id
            },
            update: {},
            create: {
                id: order.id,
                orderId: order.id,
                provider: "PAYPAL",
                amount: order.amount,
                currency: order.currency,
                status: "CREATED"
            }
        });

        if (!payment.paypalOrderId) {

            const paypalOrder =
                await createPayPalOrder(order);

            payment = await prisma.payment.update({
                where: {
                    id: payment.id
                },
                data: {
                    paypalOrderId: paypalOrder.id
                }
            });
        }

        res.status(200).json({
            success: true,
            data: {
                orderId: order.id,
                paypalOrderId: payment.paypalOrderId
            }
        });
    }
);

// ==================== CAPTURE CHECKOUT ====================

export const captureCheckout = asyncHandler(
    async (req, res) => {

        const payment = await prisma.payment.findFirst({
            where: {
                orderId: req.body.orderId,

                paypalOrderId: {
                    not: null
                },

                order: {
                    customer: {
                        userId: req.user.id
                    }
                }
            },

            include: {
                order: true
            }
        });

        if (!payment) {
            throw new ApiError(
                404,
                "Payment not found"
            );
        }

        // Already verified

        if (
            payment.status === "COMPLETED" &&
            payment.order.status === "PAID"
        ) {
            return res.status(200).json({
                success: true,
                data: payment
            });
        }

        if (payment.order.status !== "PENDING") {
            throw new ApiError(
                409,
                "Order is not payable"
            );
        }

        let result;

        try {

            result = await capturePayPalOrder(
                payment.paypalOrderId,
                payment.id
            );

        } catch (error) {

            // Check whether PayPal already captured
            // the payment before a network error.

            result = await getPayPalOrder(
                payment.paypalOrderId
            );

            if (result.status !== "COMPLETED") {
                throw new ApiError(
                    409,
                    "Payment capture is not confirmed"
                );
            }
        }

        const confirmed = await confirmPayment(
            payment,
            result
        );

        res.status(200).json({
            success: true,
            message: "Payment verified successfully",
            data: confirmed
        });
    }
);

// ==================== GET PAYMENT STATUS ====================

export const getPaymentStatus = asyncHandler(
    async (req, res) => {

        const order = await prisma.order.findFirst({
            where: {
                id: req.params.orderId,
                customer: {
                    userId: req.user.id
                }
            },

            select: {
                id: true,
                status: true,
                paidAt: true,
                onboarding: true
            }
        });

        if (!order) {
            throw new ApiError(
                404,
                "Order not found"
            );
        }

        res.status(200).json({
            success: true,
            data: order
        });
    }
);


// ==================== WEBHOOK VALIDATION ====================

const webhookEventSchema = z.object({

    id: z.string()
        .min(1)
        .max(150),

    event_type: z.string()
        .min(1)
        .max(100),

    resource: z.object({}).passthrough()

}).passthrough();

// ==================== PAYPAL WEBHOOK ====================

export const paypalWebhook = asyncHandler(
    async (req, res) => {

        // ==================== REQUIRED HEADERS ====================

        const requiredHeaders = [

            "paypal-auth-algo",

            "paypal-cert-url",

            "paypal-transmission-id",

            "paypal-transmission-sig",

            "paypal-transmission-time"

        ];

        for (const header of requiredHeaders) {

            if (
                typeof req.headers[header] !== "string" ||
                !req.headers[header]
            ) {

                throw new ApiError(
                    400,
                    "Invalid webhook headers"
                );

            }

        }

        // ==================== VALIDATE EVENT ====================

        const parsed = webhookEventSchema.safeParse(
            req.body
        );

        if (!parsed.success) {

            throw new ApiError(
                400,
                "Invalid webhook payload"
            );

        }

        const event = req.body;

        // ==================== VERIFY SIGNATURE ====================

        const verified = await verifyPayPalWebhook(

            req.headers,

            event,

            req.rawBody

        );

        if (!verified) {

            throw new ApiError(
                400,
                "Invalid webhook signature"
            );

        }

        // ==================== EVENT DEDUPLICATION ====================

        const record =
            await prisma.webhookEvent.upsert({

                where: {
                    eventId: event.id
                },

                update: {},

                create: {

                    eventId: event.id,

                    eventType: event.event_type

                }

            });

        if (record.processed) {

            return res.sendStatus(200);

        }

        try {

            // ==================== COMPLETED CAPTURE ====================

            if (
                event.event_type ===
                "PAYMENT.CAPTURE.COMPLETED"
            ) {

                const paypalOrderId =
                    event.resource?.supplementary_data
                        ?.related_ids?.order_id;

                const captureId =
                    event.resource?.id;

                if (
                    typeof paypalOrderId !== "string" ||
                    !paypalOrderId ||
                    typeof captureId !== "string" ||
                    !captureId
                ) {

                    throw new ApiError(
                        409,
                        "Missing PayPal payment references"
                    );

                }

                // ==================== LOCATE PAYMENT ====================

                const [invoicePayment, standardPayment] =
                    await Promise.all([

                        prisma.invoicePayment.findUnique({

                            where: {
                                paypalOrderId
                            },

                            select: {
                                id: true
                            }

                        }),

                        prisma.payment.findUnique({

                            where: {
                                paypalOrderId
                            }

                        })

                    ]);

                if (
                    invoicePayment &&
                    standardPayment
                ) {

                    throw new ApiError(
                        409,
                        "Conflicting payment records"
                    );

                }

                // ==================== ERP INVOICE PAYMENT ====================

                if (invoicePayment) {

                    await reconcileInvoicePayment(

                        paypalOrderId,

                        captureId

                    );

                // ==================== CONVENTIONAL PAYMENT ====================

                } else if (standardPayment) {

                    const paypalOrder =
                        await getPayPalOrder(
                            paypalOrderId
                        );

                    await confirmPayment(
                        standardPayment,
                        paypalOrder
                    );

                } else {

                    throw new ApiError(
                        503,
                        "Payment record unavailable"
                    );

                }

            } else {

                // Unsupported events remain unprocessed.
                // Do not silently discard financial events.

                console.warn(
                    "[PAYPAL] Unsupported webhook event",
                    {
                        eventId: event.id,
                        eventType: event.event_type
                    }
                );

                await prisma.webhookEvent.updateMany({

                    where: {

                        eventId: event.id,

                        processed: false

                    },

                    data: {
                        error: "Event requires review"
                    }

                });

                return res.sendStatus(200);

            }

            // ==================== MARK EVENT PROCESSED ====================

            await prisma.webhookEvent.updateMany({

                where: {

                    eventId: event.id,

                    processed: false

                },

                data: {

                    processed: true,

                    processedAt: new Date(),

                    error: null

                }

            });

            return res.sendStatus(200);

        } catch (error) {

            await prisma.webhookEvent.updateMany({

                where: {

                    eventId: event.id,

                    processed: false

                },

                data: {

                    error: "Webhook processing failed"

                }

            });

            throw error;

        }

    }
);
