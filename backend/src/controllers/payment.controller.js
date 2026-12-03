import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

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

// ==================== PAYPAL WEBHOOK ====================

export const paypalWebhook = asyncHandler(
    async (req, res) => {

        const event = req.body;

        const verified = await verifyPayPalWebhook(
            req.headers,
            event
        );

        if (!verified) {
            throw new ApiError(
                400,
                "Invalid webhook signature"
            );
        }

        const record = await prisma.webhookEvent.upsert({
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

            if (
                event.event_type ===
                "PAYMENT.CAPTURE.COMPLETED"
            ) {

                const paypalOrderId =
                    event.resource?.supplementary_data
                        ?.related_ids?.order_id;

                if (!paypalOrderId) {
                    throw new ApiError(
                        409,
                        "Missing PayPal order reference"
                    );
                }

                const payment =
                    await prisma.payment.findUnique({
                        where: {
                            paypalOrderId
                        }
                    });

                if (!payment) {
                    throw new ApiError(
                        503,
                        "Payment record unavailable"
                    );
                }

                const paypalOrder =
                    await getPayPalOrder(paypalOrderId);

                await confirmPayment(
                    payment,
                    paypalOrder
                );
            }

            await prisma.webhookEvent.update({
                where: {
                    eventId: event.id
                },
                data: {
                    processed: true,
                    processedAt: new Date(),
                    error: null
                }
            });

            res.sendStatus(200);

        } catch (error) {

            await prisma.webhookEvent.update({
                where: {
                    eventId: event.id
                },
                data: {
                    error: "Webhook processing failed"
                }
            });

            throw error;
        }
    }
);