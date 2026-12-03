import { Prisma } from "@prisma/client";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";

// ==================== CONFIRM PAYMENT ====================

export const confirmPayment = async (
    payment,
    paypalOrder
) => {

    const units = paypalOrder.purchase_units || [];
    const unit = units[0];

    const captures = unit?.payments?.captures || [];

    // Verify payment reference

    if (
        units.length !== 1 ||
        paypalOrder.id !== payment.paypalOrderId ||
        unit?.reference_id !== payment.orderId
    ) {
        throw new ApiError(
            409,
            "Payment reference mismatch"
        );
    }

    // Verify successful capture

    if (
        paypalOrder.status !== "COMPLETED" ||
        captures.length !== 1 ||
        captures[0].status !== "COMPLETED"
    ) {
        throw new ApiError(
            409,
            "Payment is not completed"
        );
    }

    const capture = captures[0];

    // Verify amount and currency

    if (
        capture.amount.currency_code !== payment.currency ||
        !new Prisma.Decimal(capture.amount.value)
            .equals(payment.amount)
    ) {
        throw new ApiError(
            409,
            "Payment amount mismatch"
        );
    }

    // Update database

    return prisma.$transaction(async (tx) => {

        const order = await tx.order.findUnique({
            where: {
                id: payment.orderId
            }
        });

        if (
            !order ||
            !order.amount.equals(payment.amount) ||
            order.currency !== payment.currency
        ) {
            throw new ApiError(409, "Order mismatch");
        }

        const updated = await tx.order.updateMany({
            where: {
                id: order.id,
                status: "PENDING"
            },
            data: {
                status: "PAID",
                paidAt: new Date()
            }
        });

        // Prevent repeated processing

        if (updated.count === 0) {

            const existing = await tx.payment.findUnique({
                where: {
                    id: payment.id
                }
            });

            if (
                existing?.status === "COMPLETED" &&
                existing.captureId === capture.id
            ) {
                return existing;
            }

            throw new ApiError(
                409,
                "Order already processed"
            );
        }

        // Update payment

        const confirmed = await tx.payment.update({
            where: {
                id: payment.id
            },
            data: {
                status: "COMPLETED",
                captureId: capture.id,
                verifiedAt: new Date()
            }
        });

        // Unlock questionnaire

        await tx.onboarding.upsert({
            where: {
                orderId: order.id
            },
            update: {},
            create: {
                orderId: order.id,
                status: "NOT_STARTED"
            }
        });

        return confirmed;
    });
};