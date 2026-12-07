import {
    sendInvoiceEmail
} from "../services/invoice-email.service.js";
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
    validatePaymentRegion
} from "../config/payment.config.js";

import {
    calculateInvoice,
    generateInvoiceNumber,
    generateInvoiceToken,
    getInvoiceDueDate,
    isInvoiceLinkExpired,
    hashInvoiceToken
} from "../services/invoice.service.js";

// ==================== CREATE INVOICE ====================

export const createInvoice = asyncHandler(
            async (req, res) => {

                const {
            supportSessionId: requestedSessionId,
            customerId,
            billingCountry,
            currency,
            items,
            taxAmount,
            discount,
            technicalIssue,
            resolutionSummary,
            durationValue,
            durationUnit,
            notes
            } = req.body;

        if (customerId && req.user.role !== "ADMIN") {
            throw new ApiError(403, "Only administrators can create customer-only invoices");
        }
        validatePaymentRegion(billingCountry, currency);

        const calculated = calculateInvoice(
            items,
            taxAmount,
            discount
        );

        const invoice = await prisma.$transaction(
            async (tx) => {

                let supportSessionId = requestedSessionId;
                if (customerId) {
                    const customers = await tx.$queryRaw`SELECT id FROM "Customer" WHERE id = ${customerId} FOR UPDATE`;
                    if (!customers.length) throw new ApiError(404, "Customer not found");
                    const billing = await tx.supportSession.findFirst({ where: { customerId, status: "BILLING" } });
                    supportSessionId = billing?.id ?? (await tx.supportSession.create({ data: { customerId, status: "BILLING" } })).id;
                }
                const sessionWhere =
                    req.user.role === "ADMIN"
                        ? { id: supportSessionId, status: { in: ["ACTIVE", "CLOSED", "BILLING"] } }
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
                        "Support case is unavailable for invoicing"
                    );
                }

                const session =
                    await tx.supportSession.findUnique({
                        where: {
                            id: supportSessionId
                        }
                    });

                const resolvedDiagnosis =
                    (resolutionSummary && resolutionSummary.trim()) ||
                    session.diagnosis?.trim() ||
                    "";

                if (!resolvedDiagnosis && session.status !== "BILLING") {
                    throw new ApiError(
                        400,
                        "Record technical diagnosis first"
                    );
                }

                if (
                    session.status === "ACTIVE" &&
                    (technicalIssue?.trim() || resolutionSummary?.trim())
                ) {
                    await tx.supportSession.update({
                        where: { id: supportSessionId },
                        data: {
                            ...(technicalIssue?.trim()
                                ? { issue: technicalIssue.trim() }
                                : {}),
                            ...(resolutionSummary?.trim()
                                ? { diagnosis: resolutionSummary.trim() }
                                : {}),
                        },
                    });
                }

                const unitLabels = {
                    HOURS: "Hour(s)",
                    DAYS: "Day(s)",
                    MONTHS: "Month(s)",
                };

                const durationLine =
                    durationValue && durationUnit
                        ? `Service Duration: ${durationValue} ${unitLabels[durationUnit] || durationUnit}`
                        : null;

                const issueLine = technicalIssue?.trim()
                    ? `Technical Issue: ${technicalIssue.trim()}`
                    : null;

                const solutionLine = resolutionSummary?.trim()
                    ? `Resolution: ${resolutionSummary.trim()}`
                    : null;

                const combinedNotes = [
                    durationLine,
                    issueLine,
                    solutionLine,
                    notes?.trim() || null,
                ]
                    .filter(Boolean)
                    .join("\n");

                const existing = await tx.invoice.findFirst({
                    where: {
                        supportSessionId,
                        status: "DRAFT"
                    }
                });

                if (existing) {
                    throw new ApiError(
                        409,
                        "Resume the existing draft invoice for this case"
                    );
                }

                return tx.invoice.create({

                    data: {

                        invoiceNumber:
                            generateInvoiceNumber(),

                        supportSessionId,

                        billingCountry,

                        currency,

                        subtotal:
                            calculated.subtotal,

                        taxAmount:
                            calculated.taxAmount,

                        discount:
                            calculated.discount,

                        totalAmount:
                            calculated.totalAmount,

                        notes: combinedNotes || notes,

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

// ==================== PUBLISH INVOICE ====================

// ==================== PUBLISH INVOICE ====================

export const publishInvoice = asyncHandler(
    async (req, res) => {

        // ==================== PORTAL ACCESS ====================

        const publishAccessFilter =
            req.user.role === "ADMIN"
                ? {
                    status: { in: ["ACTIVE", "CLOSED", "BILLING"] }
                }
                : {
                    status: "ACTIVE",

                    OR: [
                        { agentId: req.user.id },
                        { superTechnicianId: req.user.id }
                    ]
                };

        // ==================== FIND INVOICE ====================

        const invoice = await prisma.invoice.findFirst({

            where: {
                id: req.params.id,
                supportSession: publishAccessFilter
            },

            include: {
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

        if (!invoice) {

            throw new ApiError(
                404,
                "Invoice not found or support session is unavailable"
            );

        }

        if (invoice.status !== "DRAFT") {

            throw new ApiError(
                409,
                "Invoice is already published or unavailable"
            );

        }

        // ==================== GENERATE SECURE LINK ====================

        const frontendUrl =
            process.env.FRONTEND_URL ||
            "http://localhost:5173";

        const { token, tokenHash } =
            generateInvoiceToken();

        const invoiceUrl = new URL(
            `/invoice/${token}`,
            frontendUrl
        ).toString();

        // ==================== PUBLISH INVOICE ====================

        const sentAt = new Date();
        const dueDate = req.body?.expiresIn ? getInvoiceDueDate(req.body.expiresIn, sentAt) : invoice.dueDate;
        const updated = await prisma.invoice.updateMany({

            where: {
                id: invoice.id,
                status: "DRAFT",

                supportSession: publishAccessFilter
            },

            data: {
                publicTokenHash: tokenHash,
                status: "SENT",
                sentAt,
                dueDate
            }

        });

        if (updated.count === 0) {

            throw new ApiError(
                409,
                "Invoice has already been processed"
            );

        }

        // ==================== SEND EMAIL ====================

        const customer =
            invoice.supportSession.customer;

        let emailStatus = "FAILED";

        try {

            if (!customer?.email) {

                throw new Error(
                    "Customer email is unavailable"
                );

            }

            await sendInvoiceEmail({

                customer,
                invoice,
                invoiceUrl

            });

            emailStatus = "ACCEPTED";

            console.log(
                "Invoice email accepted by SMTP server:",
                invoice.invoiceNumber
            );

        } catch (error) {

            console.error(
                "Invoice email failed:",
                error.code || "EMAIL_SEND_FAILED"
            );

        }

        // ==================== PAYMENT AVAILABILITY ====================

        const supportedBillingRegion =
            (
                invoice.billingCountry === "US" &&
                invoice.currency === "USD"
            ) ||
            (
                invoice.billingCountry === "CA" &&
                invoice.currency === "CAD"
            );

        const paypalConfigured =
            process.env.PAYPAL_MODE === "sandbox" &&
            process.env.PAYPAL_BASE_URL ===
                "https://api-m.sandbox.paypal.com" &&
            Boolean(process.env.PAYPAL_CLIENT_ID) &&
            Boolean(process.env.PAYPAL_CLIENT_SECRET);

        const paymentAvailable =
            supportedBillingRegion &&
            paypalConfigured &&
            invoice.totalAmount.gt(0);

        // ==================== RESPONSE ====================

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            message:
                emailStatus === "ACCEPTED"
                    ? "Invoice published and email accepted for delivery"
                    : "Invoice published, but email delivery failed",

            data: {

                invoiceId: invoice.id,

                invoiceNumber: invoice.invoiceNumber,

                invoiceUrl,
                dueDate,

                publicToken: token,

                totalAmount: invoice.totalAmount,

                currency: invoice.currency,

                billingCountry: invoice.billingCountry,

                paymentUrl: null,

                paymentAvailable,

                emailStatus,

                emailRecipient: customer?.email ?? null,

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
                billingCountry:true,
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

        const supportedBillingRegion =
          (invoice.billingCountry === "US" &&
          invoice.currency === "USD") ||
         (invoice.billingCountry === "CA" &&
          invoice.currency === "CAD");

            const paypalConfigured =
            process.env.PAYPAL_MODE === "sandbox" &&
            process.env.PAYPAL_BASE_URL ===
                "https://api-m.sandbox.paypal.com" &&
            Boolean(process.env.PAYPAL_CLIENT_ID) &&
            Boolean(process.env.PAYPAL_CLIENT_SECRET);

            const paymentAvailable =
            ["SENT", "PROCESSING"].includes(invoice.status) &&
            !isInvoiceLinkExpired(invoice) &&
            supportedBillingRegion &&
            paypalConfigured &&
            invoice.totalAmount.gt(0);

        res.set("Cache-Control", "no-store");
        res.set("Referrer-Policy", "no-referrer");

        res.status(200).json({

            success: true,

            data: {

                ...invoice,

                paymentUrl: null,

                paymentAvailable

            }

        });

    }
);
