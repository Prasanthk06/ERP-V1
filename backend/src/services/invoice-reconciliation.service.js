
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";

import {
    getInvoicePayPalOrder
} from "./paypal.service.js";

import {
    verifyInvoiceOrder,
    verifyInvoiceCapture,
    verifyPayerCountry,
    verifyCardBillingCountry
} from "./invoice-payment.service.js";

// ==================== RECONCILE INVOICE PAYMENT ====================

export async function reconcileInvoicePayment(
    paypalOrderId,
    expectedCaptureId
) {

    const payment =
        await prisma.invoicePayment.findUnique({

            where: {
                paypalOrderId
            },

            include: {
                invoice: true
            }

        });

    if (!payment) {

        throw new ApiError(
            503,
            "Invoice payment record unavailable"
        );

    }

    const invoice = payment.invoice;

    // Retrieve canonical payment information.
    // Never trust the webhook amount alone.

    const order =
        await getInvoicePayPalOrder(
            paypalOrderId
        );

    verifyInvoiceOrder(
        order,
        invoice,
        payment
    );

    const capture = verifyInvoiceCapture(
        order,
        invoice,
        payment
    );

    if (
        capture.status !== "COMPLETED" ||
        capture.id !== expectedCaptureId
    ) {

        throw new ApiError(
            409,
            "Payment capture could not be confirmed"
        );

    }

    // ==================== VERIFY PAYMENT SOURCE ====================

    let payerCountry = null;

    let cardMetadata = {};

    if (
        payment.paymentMethod === "CREDIT_DEBIT_CARD"
    ) {

        payerCountry = verifyCardBillingCountry(
            order,
            invoice
        );

        const card = order.payment_source?.card;

        const authentication =
            card?.authentication_result;

        cardMetadata = {

            cardBrand:
                card?.brand || null,

            cardLastDigits:
                /^\d{4}$/.test(card?.last_digits || "")
                    ? card.last_digits
                    : null,

            cardBillingCountry:
                payerCountry,

            liabilityShift:
                authentication?.liability_shift || null,

            authenticationStatus:
                authentication?.three_d_secure
                    ?.authentication_status || null

        };

    } else if (
        payment.paymentMethod === "PAYPAL_WALLET"
    ) {

        payerCountry = verifyPayerCountry(
            order,
            invoice
        );

    } else {

        throw new ApiError(
            409,
            "Unsupported payment method"
        );

    }

    // ==================== PAYMENT DATE ====================

    const providerDate =
        new Date(capture.create_time || "");

    const paidAt =
        Number.isNaN(providerDate.getTime())
            ? new Date()
            : providerDate;

    // ==================== ATOMIC RECONCILIATION ====================

    const result = await prisma.$transaction(
        async tx => {

            const updatedInvoice =
                await tx.invoice.updateMany({

                    where: {

                        id: invoice.id,

                        status: "PROCESSING"

                    },

                    data: {

                        status: "PAID",

                        paidAt

                    }

                });

            if (!updatedInvoice.count) {

                const currentInvoice =
                    await tx.invoice.findUnique({

                        where: {
                            id: invoice.id
                        }

                    });

                const currentPayment =
                    await tx.invoicePayment.findUnique({

                        where: {
                            id: payment.id
                        }

                    });

                if (
                    currentInvoice?.status === "PAID" &&
                    currentPayment?.status === "COMPLETED" &&
                    currentPayment.captureId === capture.id
                ) {

                    return {
                        newlyCompleted: false,
                        invoiceId: invoice.id,
                        captureId: capture.id
                    };

                }

                throw new ApiError(
                    409,
                    "Invoice requires manual reconciliation"
                );

            }

            const updatedPayment =
                await tx.invoicePayment.updateMany({

                    where: {

                        id: payment.id,

                        paypalOrderId,

                        status: {
                            in: ["CREATED", "PENDING"]
                        },

                        OR: [
                            { captureId: null },
                            { captureId: capture.id }
                        ]

                    },

                    data: {

                        status: "COMPLETED",

                        captureId: capture.id,

                        payerCountry,

                        ...cardMetadata,

                        verifiedAt: new Date(),

                        failureReason: null

                    }

                });

            if (updatedPayment.count !== 1) {

                throw new ApiError(
                    409,
                    "Payment requires manual reconciliation"
                );

            }

            return {

                newlyCompleted: true,

                invoiceId: invoice.id,

                captureId: capture.id

            };

        }
    );

    if (result.newlyCompleted) {

        console.info(
            "[PAYMENT] Invoice reconciled through webhook",
            {
                invoiceId: result.invoiceId,
                captureId: result.captureId,
                timestamp: new Date().toISOString()
            }
        );

    }

    return result;

}
