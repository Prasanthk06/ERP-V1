
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import {
    hashInvoiceToken,
    isInvoiceLinkExpired
} from "../services/invoice.service.js";

import {
    validatePaymentRegion
} from "../config/payment.config.js";

import {
    createInvoicePayPalOrder,
    createInvoiceCardOrder,
    getInvoicePayPalOrder,
    captureInvoicePayPalOrder,
    getPayPalBrowserClientToken
} from "../services/paypal.service.js";

import {
    verifyInvoiceOrder,
    verifyPayerCountry,
    verifyInvoiceCapture,
    verifyCardBillingCountry
} from "../services/invoice-payment.service.js";

import {
    sendPaymentConfirmationEmail
} from "../services/payment-email.service.js";

import {
    sendSlackNotification,
    escapeSlackText
} from "../services/slack.service.js";

// ==================== SANDBOX SAFETY ====================

function requireSandbox() {
    if (
        process.env.PAYPAL_MODE !== "sandbox" ||
        process.env.PAYPAL_BASE_URL !==
            "https://api-m.sandbox.paypal.com"
    ) {
        throw new ApiError(
            503,
            "Invoice payments are currently enabled only in sandbox"
        );
    }
}

// ==================== PUBLIC INVOICE LOOKUP ====================


async function findPublicInvoice(token) {

    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/.test(token)
    ) {
        throw new ApiError(
            404,
            "Invoice not found"
        );
    }

    const invoice = await prisma.invoice.findFirst({

        where: {

            publicTokenHash:
                hashInvoiceToken(token),

            publicTokenExpiresAt: {
                gt: new Date()
            },

            publicTokenRevokedAt: null,

            status: {
                in: [
                    "SENT",
                    "PROCESSING",
                    "PAID"
                ]
            }

        }

    });

    if (!invoice) {
        throw new ApiError(
            404,
            "Invoice unavailable or payment link expired"
        );
    }

    if (
        invoice.status !== "PAID" &&
        isInvoiceLinkExpired(invoice)
    ) {
        throw new ApiError(
            410,
            "This invoice payment link has expired."
        );
    }

    return invoice;
}


// ==================== PAYMENT EXPIRY VALIDATION ====================


async function assertPayable(invoice) {

    const current = await prisma.invoice.findFirst({

        where: {

            id: invoice.id,

            publicTokenHash:
                invoice.publicTokenHash,

            publicTokenRevokedAt: null,

            publicTokenExpiresAt: {
                gt: new Date()
            },

            status: {
                in: [
                    "SENT",
                    "PROCESSING"
                ]
            }

        },

        select: {

            publicTokenExpiresAt: true,

            publicTokenRevokedAt: true,

            dueDate: true,

            status: true

        }

    });

    if (
        !current ||
        isInvoiceLinkExpired(current)
    ) {
        throw new ApiError(
            410,
            "Payment link expired or invoice is no longer payable"
        );
    }

}


// ==================== CARD AUTHENTICATION ====================

function authenticatedCardOrder(order, method) {
    const auth =
        order.payment_source?.card?.authentication_result;

    return (
        method === "CREDIT_DEBIT_CARD" &&
        order.status === "CREATED" &&
        auth?.liability_shift === "POSSIBLE" &&
        auth?.three_d_secure?.authentication_status === "Y"
    );
}

// ==================== SAFE PAYPAL REQUEST ====================

async function callPayPal(callback) {
    try {
        return await callback();
    } catch (error) {
        console.error("PayPal request failed", {
            status: error.response?.status,
            code: error.response?.data?.name
        });

        throw new ApiError(
            502,
            "PayPal request could not be confirmed. Retry the same payment."
        );
    }
}

// ==================== VALIDATE APPROVAL URL ====================

function getApprovalUrl(order) {
    const link = order.links?.find(
        item =>
            item.rel === "payer-action" ||
            item.rel === "approve"
    );

    if (!link?.href) {
        throw new ApiError(
            409,
            "PayPal checkout URL unavailable"
        );
    }

    const url = new URL(link.href);

    if (
        url.protocol !== "https:" ||
        ![
            "www.sandbox.paypal.com",
            "sandbox.paypal.com"
        ].includes(url.hostname) ||
        url.username ||
        url.password
    ) {
        throw new ApiError(
            502,
            "Unexpected PayPal checkout URL"
        );
    }

    return url.toString();
}

// ==================== CARD CLIENT TOKEN ====================

export const getInvoiceCardClientToken = asyncHandler(
    async (req, res) => {
        requireSandbox();

        res.set("Cache-Control", "no-store");
        res.set("Referrer-Policy", "no-referrer");

        const invoice = await findPublicInvoice(
            req.params.token
        );

        if (
            !["SENT", "PROCESSING"].includes(invoice.status)
        ) {
            throw new ApiError(
                409,
                "Invoice is no longer payable"
            );
        }

        validatePaymentRegion(
            invoice.billingCountry,
            invoice.currency
        );

        if (invoice.totalAmount.lte(0)) {
            throw new ApiError(
                400,
                "Invalid invoice total"
            );
        }

        await assertPayable(invoice);

        const result =
            await getPayPalBrowserClientToken();

        await assertPayable(invoice);

        return res.status(200).json({
            success: true,
            data: {
                clientToken: result.clientToken,
                expiresIn: result.expiresIn,
                currency: invoice.currency,
                billingCountry: invoice.billingCountry
            }
        });
    }
);

// ==================== CREATE PAYMENT HANDLER ====================

const createPaymentHandler = (paymentMethod) =>
    asyncHandler(async (req, res) => {

        requireSandbox();

        res.set("Cache-Control", "no-store");
        res.set("Referrer-Policy", "no-referrer");

        const { token } = req.params;

        const invoice = await findPublicInvoice(token);

        if (invoice.status === "PAID") {
            throw new ApiError(
                409,
                "Invoice has already been paid"
            );
        }

        validatePaymentRegion(
            invoice.billingCountry,
            invoice.currency
        );

        if (invoice.totalAmount.lte(0)) {
            throw new ApiError(
                400,
                "Invalid invoice total"
            );
        }

        // ==================== LOCK INVOICE ====================

        const payment = await prisma.$transaction(
            async tx => {

                const locked =
                    await tx.invoice.updateMany({
                        where: {
                            id: invoice.id,

                            publicTokenHash:
                                invoice.publicTokenHash,

                            publicTokenRevokedAt: null,

                            publicTokenExpiresAt: {
                                gt: new Date()
                            },

                            status: {
                                in: ["SENT", "PROCESSING"]
                            }
                        },

                        data: {
                            status: "PROCESSING"
                        }
                    });

                if (!locked.count) {
                    throw new ApiError(
                        409,
                        "Invoice is no longer payable"
                    );
                }

                const existing =
                    await tx.invoicePayment.findFirst({
                        where: {
                            invoiceId: invoice.id
                        },

                        orderBy: {
                            createdAt: "desc"
                        }
                    });

                if (existing) {

                    if (
                        existing.provider !== "PAYPAL" ||
                        existing.paymentMethod !== paymentMethod
                    ) {
                        throw new ApiError(
                            409,
                            "Another payment method is already in progress."
                        );
                    }

                    if (
                        !["CREATED", "PENDING"]
                            .includes(existing.status)
                    ) {
                        throw new ApiError(
                            409,
                            "Payment attempt requires reconciliation."
                        );
                    }

                    return existing;
                }

                return tx.invoicePayment.create({
                    data: {
                        invoiceId: invoice.id,
                        provider: "PAYPAL",
                        paymentMethod,
                        amount: invoice.totalAmount,
                        currency: invoice.currency,
                        billingCountry: invoice.billingCountry,
                        status: "CREATED"
                    }
                });
            }
        );

        let paypalOrderId = payment.paypalOrderId;
        let approvalUrl = payment.approvalUrl;

        // ==================== EXISTING PAYPAL ORDER ====================

        if (paypalOrderId) {

            const existingOrder = await callPayPal(
                () => getInvoicePayPalOrder(paypalOrderId)
            );

            verifyInvoiceOrder(
                existingOrder,
                invoice,
                payment
            );

            if (
                ["APPROVED", "COMPLETED"]
                    .includes(existingOrder.status) ||
                authenticatedCardOrder(
                    existingOrder,
                    paymentMethod
                )
            ) {
                await assertPayable(invoice);

                return res.status(200).json({
                    success: true,
                    data: {
                        paypalOrderId,
                        requiresCapture: true,
                        approvalUrl: null
                    }
                });
            }

            if (paymentMethod === "CREDIT_DEBIT_CARD") {

                if (
                    payment.status !== "CREATED" ||
                    existingOrder.status !== "CREATED"
                ) {
                    throw new ApiError(
                        409,
                        "Card payment requires verification before retrying"
                    );
                }

                approvalUrl = null;

            } else {

                approvalUrl =
                    getApprovalUrl(existingOrder);

            }

        } else {

            // ==================== NEW PAYPAL ORDER ====================

            const age =
                Date.now() -
                payment.createdAt.getTime();

            if (age > 30 * 60 * 1000) {
                throw new ApiError(
                    409,
                    "Payment attempt requires reconciliation"
                );
            }

            // Recheck expiry before contacting PayPal.

            await assertPayable(invoice);

            const order = await callPayPal(
                () =>
                    paymentMethod === "CREDIT_DEBIT_CARD"
                        ? createInvoiceCardOrder(
                            invoice,
                            payment,
                            token
                        )
                        : createInvoicePayPalOrder(
                            invoice,
                            payment,
                            token
                        )
            );

            if (!order.id) {
                throw new ApiError(
                    502,
                    "PayPal order ID unavailable"
                );
            }

            paypalOrderId = order.id;

            // Save PayPal reference before returning checkout.

            await prisma.invoicePayment.updateMany({
                where: {
                    id: payment.id,
                    paypalOrderId: null,
                    status: "CREATED"
                },

                data: {
                    paypalOrderId
                }
            });

            const stored =
                await prisma.invoicePayment.findUnique({
                    where: {
                        id: payment.id
                    }
                });

            if (stored?.paypalOrderId !== paypalOrderId) {
                throw new ApiError(
                    409,
                    "Payment order requires reconciliation"
                );
            }

            approvalUrl =
                paymentMethod === "CREDIT_DEBIT_CARD"
                    ? null
                    : getApprovalUrl(order);
        }

        await prisma.invoicePayment.updateMany({
            where: {
                id: payment.id,
                status: "CREATED"
            },

            data: {
                approvalUrl
            }
        });

        // Final expiry check before returning checkout.

        await assertPayable(invoice);

        return res.status(200).json({
            success: true,
            data: {
                paypalOrderId,
                approvalUrl,
                requiresCapture: false
            }
        });
    });

// ==================== CHECKOUT EXPORTS ====================

export const createInvoicePayment =
    createPaymentHandler("PAYPAL_WALLET");

export const createInvoiceCardPayment =
    createPaymentHandler("CREDIT_DEBIT_CARD");

// ==================== CAPTURE PAYMENT HANDLER ====================

const capturePaymentHandler = (paymentMethod) =>
    asyncHandler(async (req, res) => {

        requireSandbox();

        res.set("Cache-Control", "no-store");
        res.set("Referrer-Policy", "no-referrer");

        const invoice = await findPublicInvoice(
            req.params.token
        );

        // Already completed payment.

        if (invoice.status === "PAID") {
            return res.status(200).json({
                success: true,
                data: {
                    invoiceStatus: "PAID",
                    paymentStatus: "COMPLETED"
                }
            });
        }

        validatePaymentRegion(
            invoice.billingCountry,
            invoice.currency
        );

        if (invoice.status !== "PROCESSING") {
            throw new ApiError(
                409,
                "No active invoice payment"
            );
        }

        const payment =
            await prisma.invoicePayment.findFirst({
                where: {
                    invoiceId: invoice.id,

                    status: {
                        in: ["CREATED", "PENDING"]
                    }
                },

                orderBy: {
                    createdAt: "desc"
                }
            });

        if (!payment?.paypalOrderId) {
            throw new ApiError(
                409,
                "PayPal order unavailable"
            );
        }

        if (
            payment.provider !== "PAYPAL" ||
            payment.paymentMethod !== paymentMethod
        ) {
            throw new ApiError(
                409,
                "Payment method does not match the existing payment attempt"
            );
        }

        // ==================== VERIFY PAYPAL ORDER ====================

        let order = await callPayPal(
            () => getInvoicePayPalOrder(
                payment.paypalOrderId
            )
        );

        verifyInvoiceOrder(
            order,
            invoice,
            payment
        );

        if (
            !["APPROVED", "COMPLETED"]
                .includes(order.status) &&
            !authenticatedCardOrder(order, paymentMethod)
        ) {
            throw new ApiError(
                409,
                "PayPal payment has not been approved"
            );
        }

        // ==================== VERIFY PAYMENT SOURCE ====================

        const isCardPayment =
            paymentMethod === "CREDIT_DEBIT_CARD";

        let payerCountry;
        let cardMetadata = {};

        if (isCardPayment) {

            const card = order.payment_source?.card;

            if (!card) {
                throw new ApiError(
                    403,
                    "Unable to verify card payment source"
                );
            }

            payerCountry = verifyCardBillingCountry(
                order,
                invoice
            );

            const authentication =
                card.authentication_result;

            const liabilityShift =
                authentication?.liability_shift;

            if (
                order.status !== "COMPLETED" &&
                liabilityShift !== "POSSIBLE"
            ) {
                throw new ApiError(
                    403,
                    "Card authentication could not be safely verified"
                );
            }

            cardMetadata = {
                cardBrand: card.brand || null,

                cardLastDigits:
                    /^\d{4}$/.test(card.last_digits || "")
                        ? card.last_digits
                        : null,

                cardBillingCountry: payerCountry,

                liabilityShift:
                    liabilityShift || null,

                authenticationStatus:
                    authentication?.three_d_secure
                        ?.authentication_status ||
                    authentication?.authentication_status ||
                    null
            };

        } else {

            if (!order.payment_source?.paypal) {
                throw new ApiError(
                    403,
                    "Unable to verify PayPal wallet payment"
                );
            }

            payerCountry = verifyPayerCountry(
                order,
                invoice
            );
        }

        // ==================== CAPTURE PAYMENT ====================

        if (
            order.status === "APPROVED" ||
            authenticatedCardOrder(order, paymentMethod)
        ) {

            await assertPayable(invoice);

            const claimed =
                await prisma.invoicePayment.updateMany({
                    where: {
                        id: payment.id,

                        status: {
                            in: ["CREATED", "PENDING"]
                        }
                    },

                    data: {
                        payerCountry,
                        status: "PENDING"
                    }
                });

            if (!claimed.count) {
                throw new ApiError(
                    409,
                    "Payment state has changed"
                );
            }

            // Reject any new capture after the deadline.

            await assertPayable(invoice);

            order = await callPayPal(
                () => captureInvoicePayPalOrder(payment)
            );

            // Retrieve authoritative PayPal order.

            order = await callPayPal(
                () => getInvoicePayPalOrder(
                    payment.paypalOrderId
                )
            );
        }

        // ==================== POST-CAPTURE VERIFICATION ====================

        if (isCardPayment) {

            payerCountry =
                verifyCardBillingCountry(order, invoice);

        } else {

            if (!order.payment_source?.paypal) {
                throw new ApiError(
                    403,
                    "Unable to verify PayPal wallet payment"
                );
            }

            payerCountry =
                verifyPayerCountry(order, invoice);
        }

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

        // ==================== PENDING PAYMENT ====================

        if (capture.status !== "COMPLETED") {

            console.log(
                "PayPal capture status:",
                capture.status
            );

            console.log(
                "PayPal pending reason:",
                capture.status_details?.reason ||
                    "Not provided"
            );

            await prisma.invoicePayment.updateMany({
                where: {
                    id: payment.id,

                    status: {
                        in: ["CREATED", "PENDING"]
                    }
                },

                data: {
                    captureId: capture.id,
                    payerCountry,
                    status: "PENDING"
                }
            });

            return res.status(202).json({
                success: true,
                data: {
                    invoiceStatus: "PROCESSING",
                    paymentStatus: capture.status
                }
            });
        }

        // ==================== COMPLETE PAYMENT ====================

        const paidAt = new Date();

        const newlyCompleted =
            await prisma.$transaction(async tx => {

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

                // Prevent duplicate payment completion.

                if (!updatedInvoice.count) {

                    const current =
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
                        current?.status === "PAID" &&
                        currentPayment?.status === "COMPLETED" &&
                        currentPayment.captureId === capture.id
                    ) {
                        return false;
                    }

                    throw new ApiError(
                        409,
                        "Invoice requires payment reconciliation"
                    );
                }

                const updatedPayment =
                    await tx.invoicePayment.updateMany({
                        where: {
                            id: payment.id,

                            status: {
                                in: ["CREATED", "PENDING"]
                            }
                        },

                        data: {
                            captureId: capture.id,
                            payerCountry,
                            ...cardMetadata,
                            status: "COMPLETED",
                            verifiedAt: paidAt
                        }
                    });

                if (!updatedPayment.count) {
                    throw new ApiError(
                        409,
                        "Payment state requires reconciliation"
                    );
                }

                return true;
            });

        // ==================== SLACK NOTIFICATION ====================

        if (newlyCompleted) {

            try {

                const notificationInvoice =
                    await prisma.invoice.findUnique({
                        where: {
                            id: invoice.id
                        },

                        include: {
                            customer: {
                                select: {
                                    customerNumber: true
                                }
                            },

                            createdBy: {
                                select: {
                                    name: true
                                }
                            },

                            supportSession: {
                                select: {
                                    id: true,
                                    category: true,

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
                                    },

                                    superTechnician: {
                                        select: {
                                            id: true,
                                            name: true
                                        }
                                    }
                                }
                            }
                        }
                    });

                const supportSession =
                    notificationInvoice?.supportSession;

                const customerNumber =
                    notificationInvoice?.customer?.customerNumber ??
                    supportSession?.customer?.customerNumber ??
                    "Unavailable";

                const agentName = escapeSlackText(
                    supportSession?.agent?.name ||
                    notificationInvoice?.createdBy?.name ||
                    "Not assigned"
                );

                const superTechnicianName = escapeSlackText(
                    supportSession?.superTechnician?.name ||
                    "Not assigned"
                );

                const serviceCategory =
                    supportSession?.category ||
                    (
                        invoice.source === "DIRECT_CALL"
                            ? "Direct call"
                            : "Unavailable"
                    );

                const slackMessage = [

                    ":white_check_mark: *Payment Successfully Received*",

                    "",

                    "*CUSTOMER DETAILS*",

                    `*Customer ID:* ${customerNumber}`,

                    `*Service:* ${serviceCategory}`,

                    `*Session ID:* ${
                        supportSession?.id || "Unavailable"
                    }`,

                    "",

                    "*EMPLOYEE DETAILS*",

                    `*Assigned Employee:* ${agentName}`,

                    `*Super Technician:* ${superTechnicianName}`,

                    "",

                    "*PAYMENT DETAILS*",

                    `*Invoice Number:* ${invoice.invoiceNumber}`,

                    `*Amount Received:* ${
                        invoice.totalAmount.toFixed(2)
                    } ${invoice.currency}`,

                    `*Billing Country:* ${invoice.billingCountry}`,

                    `*Payment Method:* ${
                        isCardPayment
                            ? "Debit / Credit Card via PayPal"
                            : "PayPal Wallet"
                    }`,

                    `*Capture Reference:* ${capture.id}`,

                    "*Payment Status:* Verified & Completed",

                    "*Invoice Status:* PAID",

                    `*Payment Time (UTC):* ${paidAt.toISOString()}`,

                    "*Environment:* SANDBOX",

                    "",

                    "_Lin & S ERP — Payment Operations_"

                ].join("\n");

                void sendSlackNotification(
                    slackMessage,
                    "PAYMENT"
                ).catch(() => {

                    console.error(
                        "[Slack] Unexpected payment notification failure."
                    );

                });

            } catch (error) {

                console.error(
                    "[Slack] Unable to prepare payment notification:",
                    error.code || "SLACK_NOTIFICATION_FAILED"
                );

            }
        }

        // ==================== PAYMENT CONFIRMATION EMAIL ====================

        let emailStatus = "NOT_SENT";

        if (newlyCompleted) {

            try {

                const paidInvoice =
                    await prisma.invoice.findUnique({
                        where: {
                            id: invoice.id
                        },

                        include: {
                            customer: {
                                select: {
                                    customerNumber: true,
                                    name: true,
                                    email: true
                                }
                            },

                            supportSession: {
                                select: {
                                    customer: {
                                        select: {
                                            customerNumber: true,
                                            name: true,
                                            email: true
                                        }
                                    }
                                }
                            }
                        }
                    });

                if (!paidInvoice) {
                    throw new Error(
                        "Paid invoice not found"
                    );
                }

                // Supports both standalone and session invoices.

                const customer =
                    paidInvoice.customer ||
                    paidInvoice.supportSession?.customer;

                if (!customer?.email) {
                    throw new Error(
                        "Customer email unavailable"
                    );
                }

                const frontendUrl =
                    process.env.FRONTEND_URL ||
                    "http://localhost:5173";

                const invoiceUrl = new URL(
                    `/invoice/${req.params.token}`,
                    frontendUrl
                ).toString();

                await sendPaymentConfirmationEmail({
                    customer,
                    invoice: paidInvoice,
                    captureId: capture.id,
                    paidAt: paidInvoice.paidAt,
                    invoiceUrl
                });

                emailStatus = "ACCEPTED";

                console.log(
                    "Payment confirmation email accepted:",
                    invoice.invoiceNumber
                );

            } catch (error) {

                emailStatus = "FAILED";

                console.error(
                    "Payment confirmation email failed:",
                    error.code || "EMAIL_SEND_FAILED"
                );

            }

        } else {

            emailStatus = "ALREADY_PROCESSED";

        }

        // ==================== FINAL RESPONSE ====================

        return res.status(200).json({
            success: true,

            message: "Payment completed successfully",

            data: {
                invoiceStatus: "PAID",
                paymentStatus: "COMPLETED",
                emailStatus
            }
        });
    });

// ==================== CAPTURE EXPORTS ====================

export const captureInvoicePayment =
    capturePaymentHandler("PAYPAL_WALLET");

export const captureInvoiceCardPayment =
    capturePaymentHandler("CREDIT_DEBIT_CARD");
