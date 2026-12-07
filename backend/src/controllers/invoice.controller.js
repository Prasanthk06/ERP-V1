
import prisma from "../config/prisma.js";

import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

import {
    sendInvoiceEmail
} from "../services/invoice-email.service.js";

import {
    validatePaymentRegion
} from "../config/payment.config.js";

import {
    calculateInvoice,
    generateInvoiceNumber,
    generateInvoiceToken,
    hashInvoiceToken
} from "../services/invoice.service.js";

// ==================== STAFF AUTHORIZATION ====================

function verifyStaff(user) {

    if (!user || !user.active) {

        throw new ApiError(
            401,
            "Authentication required"
        );

    }

    if (
        !["ADMIN", "AGENT", "SUPER_TECHNICIAN"]
            .includes(user.role)
    ) {

        throw new ApiError(
            403,
            "Access denied"
        );

    }

}

// ==================== SESSION ACCESS ====================

function invoiceSessionAccess(
    user,
    activeOnly = false
) {

    verifyStaff(user);

    const statusFilter = activeOnly
        ? { status: "ACTIVE" }
        : {};

    if (user.role === "ADMIN") {

        return statusFilter;

    }

    if (user.role === "AGENT") {

        return {

            ...statusFilter,

            agentId: user.id

        };

    }

    return {

        ...statusFilter,

        superTechnicianId: user.id

    };

}

// ==================== INVOICE ACCESS ====================

function invoiceAccess(
    user,
    activeOnly = false
) {

    verifyStaff(user);

    if (
        user.role === "ADMIN" &&
        !activeOnly
    ) {

        return {};

    }

    return {

        OR: [

            {
                source: "SUPPORT_SESSION",

                supportSession:
                    invoiceSessionAccess(
                        user,
                        activeOnly
                    )
            },

            {
                source: "DIRECT_CALL",

                ...(user.role === "ADMIN"
                    ? {}
                    : {
                        createdById: user.id
                    })
            }

        ]

    };

}

// ==================== SAFE RESPONSE ====================

function sanitizeInvoice(invoice) {

    const {

        publicTokenHash,

        paypalInvoiceId,

        paymentUrl,

        ...safeInvoice

    } = invoice;

    return {

        ...safeInvoice,

        paymentUrl: null

    };

}

// ==================== PAYMENT AVAILABILITY ====================

function isPaymentAvailable(invoice) {

    const supportedRegion =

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

    return (

        ["SENT", "PROCESSING"]
            .includes(invoice.status) &&

        supportedRegion &&

        paypalConfigured &&

        !invoice.publicTokenRevokedAt &&

        Boolean(invoice.publicTokenExpiresAt) &&

        invoice.publicTokenExpiresAt.getTime() >
            Date.now() &&

        invoice.totalAmount.gt(0)

    );

}

// ==================== CUSTOMER ACCESS ====================

function customerAccess(user) {

    verifyStaff(user);

    if (user.role === "ADMIN") {

        return {};

    }

    return {

        supportSessions: {

            some: invoiceSessionAccess(user)

        }

    };

}

// ==================== CREATE SESSION INVOICE ====================

export const createInvoice = asyncHandler(

    async (req, res) => {

        const {

            supportSessionId,

            billingCountry,

            currency,

            items,

            taxAmount,

            discount,

            notes,

            paymentValidityMinutes = 43200

        } = req.body;

        validatePaymentRegion(
            billingCountry,
            currency
        );

        const calculated = calculateInvoice(
            items,
            taxAmount,
            discount
        );

        const invoice = await prisma.$transaction(

            async tx => {

                const sessionWhere = {

                    id: supportSessionId,

                    ...invoiceSessionAccess(
                        req.user,
                        true
                    )

                };

                const locked =
                    await tx.supportSession.updateMany({

                        where: sessionWhere,

                        data: {
                            updatedAt: new Date()
                        }

                    });

                if (!locked.count) {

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

                if (!session?.diagnosis?.trim()) {

                    throw new ApiError(
                        400,
                        "Record technical diagnosis first"
                    );

                }

                const existing =
                    await tx.invoice.findFirst({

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

                        customerId:
                            session.customerId,

                        createdById:
                            req.user.id,

                        source:
                            "SUPPORT_SESSION",

                        serviceDiagnosis:
                            session.diagnosis,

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

                        paymentValidityMinutes,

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

        res.status(201).json({

            success: true,

            message: "Invoice created successfully",

            data: sanitizeInvoice(invoice)

        });

    }

);

// ==================== CREATE STANDALONE INVOICE ====================

export const createStandaloneInvoice = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const {

            customerId,

            serviceDiagnosis,

            billingCountry,

            currency,

            items,

            taxAmount,

            discount,

            notes,

            paymentValidityMinutes = 43200

        } = req.body;

        validatePaymentRegion(
            billingCountry,
            currency
        );

        const calculated = calculateInvoice(
            items,
            taxAmount,
            discount
        );

        const invoice = await prisma.$transaction(

            async tx => {

                const customer =
                    await tx.customer.findFirst({

                        where: {

                            id: customerId,

                            ...customerAccess(req.user)

                        },

                        select: {

                            id: true,

                            customerNumber: true,

                            name: true,

                            email: true

                        }

                    });

                if (!customer) {

                    throw new ApiError(
                        404,
                        "Customer not found or access denied"
                    );

                }

                if (!customer.email) {

                    throw new ApiError(
                        400,
                        "Customer email is required"
                    );

                }

                return tx.invoice.create({

                    data: {

                        invoiceNumber:
                            generateInvoiceNumber(),

                        customerId: customer.id,

                        supportSessionId: null,

                        createdById: req.user.id,

                        source: "DIRECT_CALL",

                        serviceDiagnosis,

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

                        paymentValidityMinutes,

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

        res.status(201).json({

            success: true,

            message:
                "Standalone invoice created successfully",

            data: sanitizeInvoice(invoice)

        });

    }

);

// ==================== GET EMPLOYEE INVOICE ====================

export const getInvoiceById = asyncHandler(

    async (req, res) => {

        const invoice =
            await prisma.invoice.findFirst({

                where: {

                    id: req.params.id,

                    ...invoiceAccess(req.user)

                },

                include: {

                    items: true,

                    customer: {

                        select: {

                            id: true,

                            customerNumber: true,

                            name: true,

                            email: true,

                            phone: true

                        }

                    },

                    createdBy: {

                        select: {

                            id: true,

                            name: true,

                            role: true

                        }

                    },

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

        res.status(200).json({

            success: true,

            data: {

                ...sanitizeInvoice(invoice),

                paymentAvailable:
                    isPaymentAvailable(invoice),

                paymentExpired:

                    Boolean(
                        invoice.publicTokenExpiresAt
                    ) &&

                    invoice.publicTokenExpiresAt
                        .getTime() <= Date.now() &&

                    ["SENT", "PROCESSING"]
                        .includes(invoice.status)

            }

        });

    }

);

// ==================== CUSTOMER INVOICE HISTORY ====================

export const getCustomerInvoices = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const customer =
            await prisma.customer.findUnique({

                where: {
                    id: req.params.customerId
                },

                select: {
                    id: true
                }

            });

        if (!customer) {

            throw new ApiError(
                404,
                "Customer not found"
            );

        }

        const invoices =
            await prisma.invoice.findMany({

                where: {

                    customerId: customer.id,

                    ...invoiceAccess(req.user)

                },

                select: {

                    id: true,

                    invoiceNumber: true,

                    source: true,

                    status: true,

                    currency: true,

                    billingCountry: true,

                    totalAmount: true,

                    paymentValidityMinutes: true,

                    publicTokenExpiresAt: true,

                    publicTokenRevokedAt: true,

                    createdAt: true,

                    sentAt: true,

                    paidAt: true

                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 100

            });

        if (
            req.user.role !== "ADMIN" &&
            invoices.length === 0
        ) {

            const allowedCustomer =
                await prisma.customer.findFirst({

                    where: {

                        id: customer.id,

                        ...customerAccess(req.user)

                    },

                    select: {
                        id: true
                    }

                });

            if (!allowedCustomer) {

                throw new ApiError(
                    404,
                    "Customer not found or access denied"
                );

            }

        }

        res.status(200).json({

            success: true,

            data: invoices.map(invoice => ({

                ...invoice,

                paymentAvailable:
                    isPaymentAvailable(invoice),

                paymentExpired:

                    Boolean(
                        invoice.publicTokenExpiresAt
                    ) &&

                    invoice.publicTokenExpiresAt
                        .getTime() <= Date.now() &&

                    ["SENT", "PROCESSING"]
                        .includes(invoice.status)

            }))

        });

    }

);

// ==================== PUBLISH INVOICE ====================

export const publishInvoice = asyncHandler(

    async (req, res) => {

        const publishAccessFilter =
            invoiceAccess(req.user, true);

        const invoice =
            await prisma.invoice.findFirst({

                where: {

                    id: req.params.id,

                    ...publishAccessFilter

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

        if (!invoice) {

            throw new ApiError(
                404,
                "Invoice not found or access denied"
            );

        }

        if (invoice.status !== "DRAFT") {

            throw new ApiError(
                409,
                "Invoice is already published or unavailable"
            );

        }

        const customer =

            invoice.customer ||

            invoice.supportSession?.customer;

        if (!customer?.email) {

            throw new ApiError(
                400,
                "Customer email is unavailable"
            );

        }

        const validity =
            invoice.paymentValidityMinutes;

        if (

            !Number.isInteger(validity) ||

            validity < 1 ||

            validity > 43200

        ) {

            throw new ApiError(
                400,
                "Invalid payment link validity"
            );

        }

        // ==================== GENERATE TOKEN ====================

        const { token, tokenHash } =
            generateInvoiceToken();

        const frontendUrl =
            process.env.FRONTEND_URL ||
            "http://localhost:5173";

        const invoiceUrl = new URL(

            `/invoice/${token}`,

            frontendUrl

        ).toString();

        // ==================== START PAYMENT TIMER ====================

        const sentAt = new Date();

        const expiresAt = new Date(

            sentAt.getTime() +

            validity * 60 * 1000

        );

        // ==================== PUBLISH ====================

        const updated =
            await prisma.invoice.updateMany({

                where: {

                    id: invoice.id,

                    status: "DRAFT",

                    ...publishAccessFilter

                },

                data: {

                    publicTokenHash: tokenHash,

                    publicTokenExpiresAt:
                        expiresAt,

                    publicTokenRevokedAt: null,

                    status: "SENT",

                    sentAt

                }

            });

        if (!updated.count) {

            throw new ApiError(
                409,
                "Invoice has already been processed"
            );

        }

        const publishedInvoice = {

            ...invoice,

            status: "SENT",

            sentAt,

            publicTokenExpiresAt: expiresAt,

            publicTokenRevokedAt: null

        };

        // ==================== EMAIL DELIVERY ====================

        let emailStatus = "FAILED";

        try {

            await sendInvoiceEmail({

                customer,

                invoice: publishedInvoice,

                invoiceUrl

            });

            emailStatus = "ACCEPTED";

            console.log(

                "Invoice email accepted:",

                invoice.invoiceNumber

            );

        } catch (error) {

            console.error(

                "Invoice email failed:",

                error.code || "EMAIL_SEND_FAILED"

            );

        }

        res.status(200).json({

            success: true,

            message:

                emailStatus === "ACCEPTED"

                    ? "Invoice published and email accepted for delivery"

                    : "Invoice published, but email delivery failed",

            data: {

                invoiceId: invoice.id,

                invoiceNumber:
                    invoice.invoiceNumber,

                invoiceUrl,

                publicToken: token,

                totalAmount: invoice.totalAmount,

                currency: invoice.currency,

                billingCountry:
                    invoice.billingCountry,

                source: invoice.source,

                paymentUrl: null,

                paymentAvailable:
                    isPaymentAvailable(
                        publishedInvoice
                    ),

                paymentValidityMinutes: validity,

                expiresAt,

                publicTokenExpiresAt: expiresAt,

                serverTime: new Date(),

                emailStatus,

                emailRecipient: customer.email,

                status: "SENT"

            }

        });

    }

);

// ==================== GET PUBLIC INVOICE ====================

export const getPublicInvoice = asyncHandler(

    async (req, res) => {

        const { token } = req.params;

        if (

            typeof token !== "string" ||

            !/^[a-f0-9]{64}$/.test(token)

        ) {

            throw new ApiError(
                404,
                "Invoice not found"
            );

        }

        const invoice =
            await prisma.invoice.findFirst({

                where: {

                    publicTokenHash:
                        hashInvoiceToken(token),

                    publicTokenRevokedAt: null,

                    publicTokenExpiresAt: {

                        gt: new Date()

                    },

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

                    source: true,

                    status: true,

                    currency: true,

                    billingCountry: true,

                    subtotal: true,

                    taxAmount: true,

                    discount: true,

                    totalAmount: true,

                    notes: true,

                    serviceDiagnosis: true,

                    createdAt: true,

                    dueDate: true,

                    sentAt: true,

                    paidAt: true,

                    paymentValidityMinutes: true,

                    publicTokenExpiresAt: true,

                    publicTokenRevokedAt: true,

                    customer: {

                        select: {

                            customerNumber: true,

                            name: true

                        }

                    },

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
                "Invoice unavailable or link expired"
            );

        }

        const customer =

            invoice.customer ||

            invoice.supportSession?.customer ||

            null;

        const diagnosis =

            invoice.serviceDiagnosis ||

            invoice.supportSession?.diagnosis ||

            null;

        const serverTime = new Date();

        const remainingSeconds = Math.max(

            0,

            Math.ceil(

                (
                    invoice.publicTokenExpiresAt
                        .getTime() -

                    serverTime.getTime()
                ) / 1000

            )

        );

        res.set("Cache-Control", "no-store");

        res.set("Referrer-Policy", "no-referrer");

        res.status(200).json({

            success: true,

            data: {

                ...invoice,

                customer,

                serviceDiagnosis: diagnosis,

                paymentUrl: null,

                paymentAvailable:
                    isPaymentAvailable(invoice),

                expiresAt:
                    invoice.publicTokenExpiresAt,

                serverTime,

                remainingSeconds

            }

        });

    }

);
