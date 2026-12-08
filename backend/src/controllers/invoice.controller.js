import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { z } from "zod";

import {
    sendInvoiceEmail
} from "../services/invoice-email.service.js";

import {
    sendSlackNotification,
    escapeSlackText
} from "../services/slack.service.js";

import {
    validatePaymentRegion
} from "../config/payment.config.js";

import {
    getInvoicePayPalOrder
} from "../services/paypal.service.js";

import {
    verifyInvoiceOrder
} from "../services/invoice-payment.service.js";

import {
    reconcileInvoicePayment
} from "../services/invoice-reconciliation.service.js";

import {
    calculateInvoice,
    generateInvoiceNumber,
    generateInvoiceToken,
    getInvoiceDueDate,
    isInvoiceLinkExpired,
    validatePaymentValidity,
    hashInvoiceToken
} from "../services/invoice.service.js";

// ==================== VALIDATION ====================

const uuidSchema = z.string().uuid();

const publishInvoiceSchema = z.object({

    expiresIn: z.object({

        value: z.number()
            .int()
            .min(1)
            .max(43200),

        unit: z.enum([
            "MINUTES",
            "HOURS",
            "DAYS"
        ])

    }).strict()

}).strict();

function validateId(value, label = "ID") {

    const parsed = uuidSchema.safeParse(value);

    if (!parsed.success) {

        throw new ApiError(
            400,
            `Invalid ${label}`
        );

    }

    return parsed.data;

}

function validatePublicToken(token) {

    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/.test(token)
    ) {

        throw new ApiError(
            404,
            "Invoice not found"
        );

    }

    return hashInvoiceToken(token);

}

function getSelectedValidity(body) {

    const parsed =
        publishInvoiceSchema.safeParse(body);

    if (!parsed.success) {

        throw new ApiError(
            400,
            "Select a valid payment expiration period"
        );

    }

    const now = new Date();

    const deadline = getInvoiceDueDate(
        parsed.data.expiresIn,
        now
    );

    const validity = (
        deadline.getTime() - now.getTime()
    ) / 60000;

    validatePaymentValidity(validity);

    return validity;

}

// ==================== STAFF AUTHORIZATION ====================

function verifyStaff(user) {

    if (!user || !user.active || user.removedAt) {

        throw new ApiError(
            401,
            "Authentication required"
        );

    }

    if (
        ![
            "ADMIN",
            "AGENT",
            "SUPER_TECHNICIAN"
        ].includes(user.role)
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

                supportSession: {

                    is: invoiceSessionAccess(
                        user,
                        activeOnly
                    )

                }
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

// ==================== CUSTOMER ACCESS ====================

function customerAccess(user) {

    verifyStaff(user);

    if (user.role === "ADMIN") {

        return {};

    }

    return {

        OR: [

            {
                supportSessions: {

                    some: invoiceSessionAccess(user)

                }
            },

            {
                invoices: {

                    some: {

                        source: "DIRECT_CALL",

                        createdById: user.id

                    }

                }
            }

        ]

    };

}

// ==================== CUSTOMER PROJECTION ====================

const customerSelect = {

    id: true,

    customerNumber: true,

    name: true,

    email: true,

    phone: true,

    company: true

};

const publicCustomerSelect = {

    customerNumber: true,

    name: true

};

// ==================== INVOICE PROJECTION ====================

const invoiceDetailsInclude = {

    items: true,

    customer: {

        select: customerSelect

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

            issue: true,

            diagnosis: true,

            status: true,

            customer: {

                select: customerSelect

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

            closedBy: {

                select: {

                    id: true,

                    name: true

                }

            }

        }

    }

};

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

// ==================== EFFECTIVE DEADLINE ====================

function getEffectiveDeadline(invoice) {

    if (!invoice.publicTokenExpiresAt) {

        return null;

    }

    const tokenExpiry = new Date(
        invoice.publicTokenExpiresAt
    ).getTime();

    if (!Number.isFinite(tokenExpiry)) {

        return null;

    }

    if (!invoice.dueDate) {

        return new Date(tokenExpiry);

    }

    const dueDate = new Date(
        invoice.dueDate
    ).getTime();

    if (!Number.isFinite(dueDate)) {

        return null;

    }

    return new Date(
        Math.min(tokenExpiry, dueDate)
    );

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

        !isInvoiceLinkExpired(invoice) &&

        invoice.totalAmount.gt(0)

    );

}

// ==================== PAYMENT EXPIRED ====================

function isPaymentExpired(invoice) {

    if (
        !["SENT", "PROCESSING"]
            .includes(invoice.status)
    ) {

        return false;

    }

    const deadline =
        getEffectiveDeadline(invoice);

    return Boolean(

        deadline &&

        deadline.getTime() <= Date.now()

    );

}

// ==================== INVOICE RESPONSE ====================

function formatInvoiceResponse(invoice) {

    return {

        ...sanitizeInvoice(invoice),

        customer:

            invoice.customer ||

            invoice.supportSession?.customer ||

            null,

        serviceDiagnosis:

            invoice.serviceDiagnosis ||

            invoice.supportSession?.diagnosis ||

            null,

        paymentAvailable:
            isPaymentAvailable(invoice),

        paymentExpired:
            isPaymentExpired(invoice),

        expiresAt:
            getEffectiveDeadline(invoice)

    };

}

// ==================== BUILD INVOICE NOTES ====================

function buildInvoiceNotes({

    technicalIssue,

    resolutionSummary,

    durationValue,

    durationUnit,

    notes

}) {

    const unitLabels = {

        MINUTES: "Minute(s)",

        HOURS: "Hour(s)",

        DAYS: "Day(s)",

        MONTHS: "Month(s)"

    };

    const durationLine =

        durationValue && durationUnit

            ? `Service Duration: ${durationValue} ${
                unitLabels[durationUnit] ||
                durationUnit
            }`

            : null;

    const issueLine =

        technicalIssue?.trim()

            ? `Technical Issue: ${technicalIssue.trim()}`

            : null;

    const resolutionLine =

        resolutionSummary?.trim()

            ? `Resolution: ${resolutionSummary.trim()}`

            : null;

    const combinedNotes = [

        durationLine,

        issueLine,

        resolutionLine,

        notes?.trim() || null

    ]
        .filter(Boolean)
        .join("\n");

    return combinedNotes || null;

}

// ==================== SERIALIZABLE TRANSACTION ====================

async function runSerializableTransaction(callback) {

    const maxAttempts = 3;

    for (
        let attempt = 1;
        attempt <= maxAttempts;
        attempt++
    ) {

        try {

            return await prisma.$transaction(

                callback,

                {
                    isolationLevel: "Serializable"
                }

            );

        } catch (error) {

            if (error.code !== "P2034") {

                throw error;

            }

            if (attempt === maxAttempts) {

                throw new ApiError(
                    409,
                    "Invoice is being modified. Please retry."
                );

            }

            await new Promise(resolve => {

                setTimeout(
                    resolve,
                    attempt * 100
                );

            });

        }

    }

}

// ==================== CUSTOMER EMAIL VALIDATION ====================

function getInvoiceCustomer(invoice) {

    const customer =

        invoice.customer ||

        invoice.supportSession?.customer;

    if (

        !customer?.email ||

        !z.string()
            .email()
            .safeParse(customer.email)
            .success

    ) {

        throw new ApiError(
            400,
            "Customer email is unavailable or invalid"
        );

    }

    return customer;

}

// ==================== PUBLIC LINK GENERATION ====================

function createPublicLink(validity, issuedAt) {

    validatePaymentValidity(validity);

    const {

        token,

        tokenHash,

        expiresAt

    } = generateInvoiceToken(

        validity,

        issuedAt

    );

    const frontendUrl =

        process.env.FRONTEND_URL ||

        "http://localhost:5173";

    const invoiceUrl = new URL(

        `/invoice/${token}`,

        frontendUrl

    ).toString();

    return {

        token,

        tokenHash,

        expiresAt,

        invoiceUrl

    };

}

// ==================== EMAIL DELIVERY ====================

async function deliverInvoiceEmail(published) {

    try {

        await sendInvoiceEmail({

            customer: published.customer,

            invoice: published.invoice,

            invoiceUrl: published.invoiceUrl

        });

        console.info(

            "Invoice email accepted:",

            published.invoice.invoiceNumber

        );

        return "ACCEPTED";

    } catch (error) {

        console.error(

            "Invoice email failed:",

            error.code || "EMAIL_SEND_FAILED"

        );

        return "FAILED";

    }

}

// ==================== PUBLICATION RESPONSE ====================

function formatPublishedInvoice(
    published,
    emailStatus
) {

    return {

        invoiceId:
            published.invoice.id,

        invoiceNumber:
            published.invoice.invoiceNumber,

        invoiceUrl:
            published.invoiceUrl,

        publicToken:
            published.token,

        source:
            published.invoice.source,

        totalAmount:
            published.invoice.totalAmount,

        currency:
            published.invoice.currency,

        billingCountry:
            published.invoice.billingCountry,

        paymentUrl:
            null,

        paymentAvailable:
            isPaymentAvailable(published.invoice),

        paymentExpired:
            isPaymentExpired(published.invoice),

        paymentValidityMinutes:
            published.validity,

        dueDate:
            published.expiresAt,

        expiresAt:
            published.expiresAt,

        publicTokenExpiresAt:
            published.expiresAt,

        sentAt:
            published.invoice.sentAt,

        serverTime:
            new Date(),

        emailStatus,

        emailRecipient:
            published.customer.email,

        status:
            published.invoice.status

    };

}

// ==================== CREATE SESSION INVOICE ====================

export const createInvoice = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const {

            supportSessionId,

            billingCountry,

            currency,

            items,

            taxAmount = "0",

            discount = "0",

            technicalIssue,

            resolutionSummary,

            durationValue,

            durationUnit,

            notes,

            paymentValidityMinutes = 43200

        } = req.body;

        validateId(
            supportSessionId,
            "support session ID"
        );

        validatePaymentRegion(
            billingCountry,
            currency
        );

        validatePaymentValidity(
            paymentValidityMinutes
        );

        const calculated = calculateInvoice(

            items,

            taxAmount,

            discount

        );

        const combinedNotes = buildInvoiceNotes({

            technicalIssue,

            resolutionSummary,

            durationValue,

            durationUnit,

            notes

        });

        const invoice =
            await runSerializableTransaction(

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

                    if (locked.count !== 1) {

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

                    if (!session) {

                        throw new ApiError(
                            404,
                            "Support session not found"
                        );

                    }

                    // Prevent duplicate case invoices.

                    const existing =
                        await tx.invoice.findFirst({

                            where: {

                                supportSessionId,

                                status: {

                                    not: "CANCELLED"

                                }

                            },

                            select: {

                                id: true,

                                status: true

                            }

                        });

                    if (existing) {

                        throw new ApiError(

                            409,

                            existing.status === "DRAFT"

                                ? "Resume the existing draft invoice for this case"

                                : "An invoice already exists for this support session"

                        );

                    }

                    const resolvedDiagnosis =

                        resolutionSummary?.trim() ||

                        session.diagnosis?.trim() ||

                        "";

                    if (

                        resolvedDiagnosis.length < 5 ||

                        resolvedDiagnosis.length > 10000

                    ) {

                        throw new ApiError(
                            400,
                            "Record a valid technical diagnosis first"
                        );

                    }

                    if (

                        technicalIssue?.trim() ||

                        resolutionSummary?.trim()

                    ) {

                        await tx.supportSession.update({

                            where: {

                                id: supportSessionId

                            },

                            data: {

                                ...(technicalIssue?.trim()

                                    ? {

                                        issue:
                                            technicalIssue.trim()

                                    }

                                    : {}),

                                ...(resolutionSummary?.trim()

                                    ? {

                                        diagnosis:
                                            resolvedDiagnosis

                                    }

                                    : {})

                            }

                        });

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
                                resolvedDiagnosis,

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

                            notes:
                                combinedNotes,

                            paymentValidityMinutes,

                            status:
                                "DRAFT",

                            items: {

                                create:
                                    calculated.items

                            }

                        },

                        include:
                            invoiceDetailsInclude

                    });

                }

            );

        console.info(

            "[SECURITY] Session invoice created",

            {

                invoiceId: invoice.id,

                staffId: req.user.id,

                supportSessionId,

                timestamp: new Date().toISOString()

            }

        );

        return res.status(201).json({

            success: true,

            message:
                "Invoice created successfully",

            data:
                formatInvoiceResponse(invoice)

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

            technicalIssue,

            resolutionSummary,

            durationValue,

            durationUnit,

            billingCountry,

            currency,

            items,

            taxAmount = "0",

            discount = "0",

            notes,

            paymentValidityMinutes = 43200

        } = req.body;

        validateId(
            customerId,
            "customer ID"
        );

        validatePaymentRegion(
            billingCountry,
            currency
        );

        validatePaymentValidity(
            paymentValidityMinutes
        );

        const resolvedDiagnosis =

            resolutionSummary?.trim() ||

            serviceDiagnosis?.trim() ||

            "";

        if (

            resolvedDiagnosis.length < 5 ||

            resolvedDiagnosis.length > 10000

        ) {

            throw new ApiError(
                400,
                "A valid technical diagnosis is required"
            );

        }

        const calculated = calculateInvoice(

            items,

            taxAmount,

            discount

        );

        const combinedNotes = buildInvoiceNotes({

            technicalIssue,

            resolutionSummary,

            durationValue,

            durationUnit,

            notes

        });

        const invoice =
            await runSerializableTransaction(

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

                    if (

                        !customer.email ||

                        !z.string()
                            .email()
                            .safeParse(customer.email)
                            .success

                    ) {

                        throw new ApiError(
                            400,
                            "A valid customer email is required"
                        );

                    }

                    return tx.invoice.create({

                        data: {

                            invoiceNumber:
                                generateInvoiceNumber(),

                            customerId:
                                customer.id,

                            supportSessionId:
                                null,

                            createdById:
                                req.user.id,

                            source:
                                "DIRECT_CALL",

                            serviceDiagnosis:
                                resolvedDiagnosis,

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

                            notes:
                                combinedNotes,

                            paymentValidityMinutes,

                            status:
                                "DRAFT",

                            items: {

                                create:
                                    calculated.items

                            }

                        },

                        include:
                            invoiceDetailsInclude

                    });

                }

            );

        console.info(

            "[SECURITY] Standalone invoice created",

            {

                invoiceId: invoice.id,

                customerId,

                staffId: req.user.id,

                timestamp: new Date().toISOString()

            }

        );

        return res.status(201).json({

            success: true,

            message:
                "Standalone invoice created successfully",

            data:
                formatInvoiceResponse(invoice)

        });

    }

);

// ==================== GET EMPLOYEE INVOICE ====================

export const getInvoiceById = asyncHandler(

    async (req, res) => {

        const invoiceId = validateId(

            req.params.id,

            "invoice ID"

        );

        const invoice =
            await prisma.invoice.findFirst({

                where: {

                    id: invoiceId,

                    ...invoiceAccess(req.user)

                },

                include:
                    invoiceDetailsInclude

            });

        if (!invoice) {

            throw new ApiError(
                404,
                "Invoice not found"
            );

        }

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            data:
                formatInvoiceResponse(invoice)

        });

    }

);

// ==================== CUSTOMER INVOICE HISTORY ====================

export const getCustomerInvoices = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const customerId = validateId(

            req.params.customerId,

            "customer ID"

        );

        const customer =
            await prisma.customer.findFirst({

                where: {

                    id: customerId,

                    ...customerAccess(req.user)

                },

                select: {

                    id: true

                }

            });

        if (!customer) {

            throw new ApiError(
                404,
                "Customer not found or access denied"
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

                    supportSessionId: true,

                    customerId: true,

                    createdById: true,

                    currency: true,

                    billingCountry: true,

                    totalAmount: true,

                    paymentValidityMinutes: true,

                    publicTokenExpiresAt: true,

                    publicTokenRevokedAt: true,

                    renewalRequestedAt: true,

                    renewalSlackStatus: true,

                    dueDate: true,

                    createdAt: true,

                    sentAt: true,

                    paidAt: true

                },

                orderBy: {

                    createdAt: "desc"

                },

                take: 100

            });

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            data: invoices.map(invoice => ({

                ...invoice,

                paymentUrl:
                    null,

                paymentAvailable:
                    isPaymentAvailable(invoice),

                paymentExpired:
                    isPaymentExpired(invoice),

                expiresAt:
                    getEffectiveDeadline(invoice)

            }))

        });

    }

);

// ==================== PUBLISH INVOICE ====================

export const publishInvoice = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const invoiceId = validateId(

            req.params.id,

            "invoice ID"

        );

        // A technician must explicitly select
        // the payment validity before publication.

        const validity =
            getSelectedValidity(req.body);

        const publishAccessFilter =

            invoiceAccess(
                req.user,
                true
            );

        const published =
            await runSerializableTransaction(

                async tx => {

                    const invoice =
                        await tx.invoice.findFirst({

                            where: {

                                id: invoiceId,

                                ...publishAccessFilter

                            },

                            include:
                                invoiceDetailsInclude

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
                        getInvoiceCustomer(invoice);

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

                    const sentAt = new Date();

                    const link = createPublicLink(

                        validity,

                        sentAt

                    );

                    const updated =
                        await tx.invoice.updateMany({

                            where: {

                                id: invoice.id,

                                status: "DRAFT",

                                updatedAt: invoice.updatedAt,

                                ...publishAccessFilter

                            },

                            data: {

                                publicTokenHash:
                                    link.tokenHash,

                                publicTokenExpiresAt:
                                    link.expiresAt,

                                publicTokenRevokedAt:
                                    null,

                                paymentValidityMinutes:
                                    validity,

                                dueDate:
                                    link.expiresAt,

                                status:
                                    "SENT",

                                sentAt

                            }

                        });

                    if (updated.count !== 1) {

                        throw new ApiError(
                            409,
                            "Invoice has changed or has already been published"
                        );

                    }

                    const publishedInvoice =
                        await tx.invoice.findUnique({

                            where: {

                                id: invoice.id

                            },

                            include:
                                invoiceDetailsInclude

                        });

                    return {

                        invoice:
                            publishedInvoice,

                        customer,

                        validity,

                        ...link

                    };

                }

            );

        const emailStatus =
            await deliverInvoiceEmail(published);

        console.info(

            "[SECURITY] Invoice published",

            {

                invoiceId:
                    published.invoice.id,

                staffId:
                    req.user.id,

                validityMinutes:
                    validity,

                expiresAt:
                    published.expiresAt.toISOString()

            }

        );

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            message:

                emailStatus === "ACCEPTED"

                    ? "Invoice published and email accepted for delivery"

                    : "Invoice published, but email delivery failed",

            data: formatPublishedInvoice(

                published,

                emailStatus

            )

        });

    }

);

// ==================== GET PUBLIC INVOICE ====================

export const getPublicInvoice = asyncHandler(

    async (req, res) => {

        const tokenHash =
            validatePublicToken(req.params.token);

        const invoice =
            await prisma.invoice.findFirst({

                where: {

                    publicTokenHash:
                        tokenHash,

                    publicTokenRevokedAt:
                        null,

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

                        select:
                            publicCustomerSelect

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

                                select:
                                    publicCustomerSelect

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

        const expiresAt =
            getEffectiveDeadline(invoice);

        const remainingSeconds = expiresAt

            ? Math.max(

                0,

                Math.ceil(

                    (
                        expiresAt.getTime() -

                        serverTime.getTime()

                    ) / 1000

                )

            )

            : 0;

        res.set(
            "Cache-Control",
            "no-store"
        );

        res.set(
            "Referrer-Policy",
            "no-referrer"
        );

        return res.status(200).json({

            success: true,

            data: {

                ...invoice,

                customer,

                serviceDiagnosis:
                    diagnosis,

                paymentUrl:
                    null,

                paymentAvailable:
                    isPaymentAvailable(invoice),

                paymentExpired:
                    isPaymentExpired(invoice),

                expiresAt,

                serverTime,

                remainingSeconds

            }

        });

    }

);

// ============================================================
// NEW FEATURE: EXPIRED INVOICE REQUESTS
// ============================================================

// ==================== FIND EXPIRED INVOICE ====================

async function findExpiredInvoice(db, tokenHash) {

    const invoice =
        await db.invoice.findFirst({

            where: {

                publicTokenHash:
                    tokenHash,

                publicTokenRevokedAt:
                    null,

                status: {

                    in: [

                        "SENT",

                        "PROCESSING"

                    ]

                },

                paidAt:
                    null

            },

            select: {

                id: true,

                invoiceNumber: true,

                status: true,

                publicTokenExpiresAt: true,

                publicTokenRevokedAt: true,

                dueDate: true,

                renewalRequestedAt: true,

                renewalSlackStatus: true,

                updatedAt: true

            }

        });

    if (!invoice || !isPaymentExpired(invoice)) {

        throw new ApiError(

            404,

            "Invoice is unavailable for renewal"

        );

    }

    return invoice;

}

// ==================== GET RENEWAL STATUS ====================

export const getRenewalStatus = asyncHandler(

    async (req, res) => {

        const tokenHash =
            validatePublicToken(req.params.token);

        const invoice =
            await findExpiredInvoice(

                prisma,

                tokenHash

            );

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            data: {

                status:
                    "EXPIRED",

                requested:
                    Boolean(invoice.renewalRequestedAt)

            }

        });

    }

);

// ==================== REQUEST NEW INVOICE ====================

export const requestRenewal = asyncHandler(

    async (req, res) => {

        const tokenHash =
            validatePublicToken(req.params.token);

        // Atomically record the first request.
        // Repeated clicks do not create more requests.

        const result =
            await runSerializableTransaction(

                async tx => {

                    const invoice =
                        await findExpiredInvoice(

                            tx,

                            tokenHash

                        );

                    if (invoice.renewalRequestedAt) {

                        return {

                            invoice,

                            newlyRequested: false

                        };

                    }

                    const requestedAt = new Date();

                    const updated =
                        await tx.invoice.updateMany({

                            where: {

                                id: invoice.id,

                                publicTokenHash:
                                    tokenHash,

                                publicTokenRevokedAt:
                                    null,

                                renewalRequestedAt:
                                    null,

                                paidAt:
                                    null,

                                status: {

                                    in: [

                                        "SENT",

                                        "PROCESSING"

                                    ]

                                },

                                updatedAt:
                                    invoice.updatedAt

                            },

                            data: {

                                renewalRequestedAt:
                                    requestedAt,

                                renewalSlackStatus:
                                    "PENDING"

                            }

                        });

                    if (updated.count !== 1) {

                        throw new ApiError(
                            409,
                            "Invoice has changed. Check the link again."
                        );

                    }

                    return {

                        invoice,

                        newlyRequested: true,

                        requestedAt

                    };

                }

            );

        // Only the first accepted request sends Slack.

        if (result.newlyRequested) {

            let slackStatus = "FAILED";

            try {

                const invoiceNumber =
                    escapeSlackText(
                        result.invoice.invoiceNumber
                    );

                const message = [

                    ":warning: *New Invoice Link Requested*",

                    "",

                    "*INVOICE DETAILS*",

                    `*Invoice Number:* ${invoiceNumber}`,

                    `*Invoice ID:* ${result.invoice.id}`,

                    `*Current Status:* ${result.invoice.status}`,

                    `*Requested At (UTC):* ${result.requestedAt.toISOString()}`,

                    "",

                    "*REQUIRED ACTION*",

                    "The customer's invoice payment link has expired.",

                    "Review the invoice and verify any previous PayPal payment attempts.",

                    "Select a new payment validity period and send a replacement link.",

                    "",

                    "_Lin & S ERP — Invoice Renewal_"

                ].join("\n");

                const delivery =
                    await sendSlackNotification(

                        message,

                        "ERP"

                    );

                // Explicitly reported failures must not
                // be recorded as successful delivery.

                if (

                    delivery === false ||

                    delivery?.success === false ||

                    delivery?.ok === false

                ) {

                    throw new Error(
                        "Slack delivery unsuccessful"
                    );

                }

                // This assumes the existing Slack helper
                // throws or reports a failure on delivery errors.

                slackStatus = "SENT";

            } catch {

                console.error(

                    "[Slack] Invoice renewal notification failed",

                    {

                        invoiceId:
                            result.invoice.id

                    }

                );

            }

            // Avoid overwriting a newer renewal cycle.

            await prisma.invoice.updateMany({

                where: {

                    id:
                        result.invoice.id,

                    publicTokenHash:
                        tokenHash,

                    renewalRequestedAt:
                        result.requestedAt

                },

                data: {

                    renewalSlackStatus:
                        slackStatus

                }

            });

            console.info(

                "[SECURITY] Invoice renewal requested",

                {

                    invoiceId:
                        result.invoice.id,

                    slackStatus,

                    requestedAt:
                        result.requestedAt.toISOString()

                }

            );

        }

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(

            result.newlyRequested ? 201 : 200

        ).json({

            success: true,

            message:
                "Your invoice request has been recorded",

            data: {

                status:
                    "EXPIRED",

                requested:
                    true

            }

        });

    }

);

// ============================================================
// NEW FEATURE: STAFF REISSUE INVOICE
// ============================================================

export const reissueInvoice = asyncHandler(

    async (req, res) => {

        verifyStaff(req.user);

        const invoiceId = validateId(

            req.params.id,

            "invoice ID"

        );

        // Explicit new deadline is mandatory.

        const validity =
            getSelectedValidity(req.body);

        const accessFilter =
            invoiceAccess(req.user);

        const published =
            await runSerializableTransaction(

                async tx => {

                    const invoice =
                        await tx.invoice.findFirst({

                            where: {

                                id: invoiceId,

                                ...accessFilter

                            },

                            include:
                                invoiceDetailsInclude

                        });

                    if (!invoice) {

                        throw new ApiError(

                            404,

                            "Invoice not found or access denied"

                        );

                    }

                    if (

                        !["SENT", "PROCESSING"]
                            .includes(invoice.status) ||

                        invoice.paidAt

                    ) {

                        throw new ApiError(

                            409,

                            "This invoice cannot be reissued"

                        );

                    }

                    if (

                        !invoice.publicTokenHash ||

                        invoice.publicTokenRevokedAt ||

                        !isPaymentExpired(invoice)

                    ) {

                        throw new ApiError(

                            409,

                            "Only expired payment links can be reissued"

                        );

                    }

                    if (!invoice.renewalRequestedAt) {

                        throw new ApiError(

                            409,

                            "No replacement invoice request has been recorded"

                        );

                    }

                    // Do not reissue invoices with existing
                    // PayPal payment attempts until reconciliation
                    // has confirmed that no payment can complete.

                    const paymentAttempts =
                        await tx.invoicePayment.count({

                            where: {

                                invoiceId:
                                    invoice.id

                            }

                        });

                    if (

                        paymentAttempts > 0 ||

                        invoice.status === "PROCESSING" ||

                        invoice.paypalInvoiceId

                    ) {

                        throw new ApiError(

                            409,

                            "Existing payment attempts require reconciliation before a new link can be issued"

                        );

                    }

                    const customer =
                        getInvoiceCustomer(invoice);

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

                    const issuedAt = new Date();

                    const link = createPublicLink(

                        validity,

                        issuedAt

                    );

                    // Replace the old token hash.
                    // The original invoice ID and number remain unchanged.

                    const updated =
                        await tx.invoice.updateMany({

                            where: {

                                id:
                                    invoice.id,

                                status:
                                    "SENT",

                                paidAt:
                                    null,

                                publicTokenHash:
                                    invoice.publicTokenHash,

                                publicTokenRevokedAt:
                                    null,

                                renewalRequestedAt:
                                    invoice.renewalRequestedAt,

                                updatedAt:
                                    invoice.updatedAt,

                                payments: {

                                    none: {}

                                },

                                ...accessFilter

                            },

                            data: {

                                publicTokenHash:
                                    link.tokenHash,

                                publicTokenExpiresAt:
                                    link.expiresAt,

                                publicTokenRevokedAt:
                                    null,

                                paymentValidityMinutes:
                                    validity,

                                dueDate:
                                    link.expiresAt,

                                renewalRequestedAt:
                                    null,

                                renewalSlackStatus:
                                    null,

                                paymentUrl:
                                    null

                            }

                        });

                    if (updated.count !== 1) {

                        throw new ApiError(

                            409,

                            "Invoice has changed. Please review it again."

                        );

                    }

                    const reissued =
                        await tx.invoice.findUnique({

                            where: {

                                id:
                                    invoice.id

                            },

                            include:
                                invoiceDetailsInclude

                        });

                    return {

                        invoice:
                            reissued,

                        customer,

                        validity,

                        ...link

                    };

                }

            );

        const emailStatus =
            await deliverInvoiceEmail(published);

        console.info(

            "[SECURITY] Invoice link reissued",

            {

                invoiceId:
                    published.invoice.id,

                staffId:
                    req.user.id,

                validityMinutes:
                    validity,

                expiresAt:
                    published.expiresAt.toISOString(),

                emailStatus

            }

        );

        res.set(
            "Cache-Control",
            "no-store"
        );

        return res.status(200).json({

            success: true,

            message:

                emailStatus === "ACCEPTED"

                    ? "Replacement invoice link generated and email accepted for delivery"

                    : "Replacement link generated, but email delivery failed. Copy the new link for manual delivery."

            ,

            data: formatPublishedInvoice(

                published,

                emailStatus

            )

        });

    }

);
// ==================== CREATE REPLACEMENT DRAFT ====================

export const createReplacementDraft = asyncHandler(
    async (req, res) => {

        verifyStaff(req.user);

        const invoiceId = validateId(
            req.params.id,
            "Invoice ID"
        );

        const accessFilter = invoiceAccess(req.user);

        const original = await prisma.invoice.findFirst({
            where: {
                id: invoiceId,
                ...accessFilter
            },
            include: {
                ...invoiceDetailsInclude,
                payments: true
            }
        });

        if (!original) {
            throw new ApiError(
                404,
                "Invoice not found or access denied"
            );
        }

        if (
            !["SENT", "PROCESSING"].includes(original.status) ||
            original.paidAt ||
            original.publicTokenRevokedAt ||
            !original.publicTokenHash
        ) {
            throw new ApiError(
                409,
                "This invoice cannot be replaced"
            );
        }

        if (!isPaymentExpired(original)) {
            throw new ApiError(
                409,
                "The invoice payment link has not expired"
            );
        }

        if (!original.renewalRequestedAt) {
            throw new ApiError(
                409,
                "No replacement request has been recorded"
            );
        }

        if (original.paypalInvoiceId) {
            throw new ApiError(
                409,
                "Legacy PayPal invoice requires manual review"
            );
        }

        if (
            original.source === "SUPPORT_SESSION" &&
            original.supportSession?.status !== "ACTIVE"
        ) {
            throw new ApiError(
                409,
                "The original support session is no longer active"
            );
        }

        // Verify customer email before cancelling the old invoice.

        getInvoiceCustomer(original);

        validatePaymentRegion(
            original.billingCountry,
            original.currency
        );

        if (original.totalAmount.lte(0)) {
            throw new ApiError(
                409,
                "Invalid original invoice total"
            );
        }

        // ==================== VERIFY PREVIOUS PAYMENTS ====================

        if (original.payments.length > 1) {
            throw new ApiError(
                409,
                "Multiple payment attempts require manual reconciliation"
            );
        }

        for (const payment of original.payments) {

            if (
                payment.provider !== "PAYPAL" ||
                ["COMPLETED", "REFUNDED"].includes(payment.status)
            ) {
                throw new ApiError(
                    409,
                    "Previous payment requires reconciliation"
                );
            }

            // An order creation request may have reached PayPal
            // even if the local order ID was never saved.

            if (!payment.paypalOrderId) {
                throw new ApiError(
                    409,
                    "Previous PayPal order could not be identified safely"
                );
            }

            let order;

            try {

                order = await getInvoicePayPalOrder(
                    payment.paypalOrderId
                );

            } catch {

                throw new ApiError(
                    502,
                    "Unable to verify the previous PayPal payment"
                );

            }

            verifyInvoiceOrder(
                order,
                original,
                payment
            );

            if (order.intent !== "CAPTURE") {
                throw new ApiError(
                    409,
                    "Unexpected PayPal payment intent"
                );
            }

            const captures = (
                order.purchase_units ?? []
            ).flatMap(unit =>
                unit.payments?.captures ?? []
            );

            const authorizations = (
                order.purchase_units ?? []
            ).flatMap(unit =>
                unit.payments?.authorizations ?? []
            );

            // ==================== ALREADY PAID ====================

            if (
                captures.length === 1 &&
                captures[0].status === "COMPLETED" &&
                captures[0].id
            ) {

                await reconcileInvoicePayment(
                    payment.paypalOrderId,
                    captures[0].id
                );

                return res.status(200).json({
                    success: true,
                    message: "Previous payment has been verified",
                    data: {
                        outcome: "PAID",
                        invoiceId: original.id
                    }
                });

            }

            // Never discard an existing capture or authorization.

            if (
                captures.length > 0 ||
                authorizations.length > 0 ||
                payment.captureId
            ) {
                throw new ApiError(
                    409,
                    "Previous payment is pending or requires review"
                );
            }

            const providerVoided =
                order.status === "VOIDED";

            // Our capture controller marks the payment PENDING
            // before sending a capture request to PayPal.
            //
            // CREATED therefore represents an attempt that has
            // not entered capture processing through this backend.

            const neverClaimedForCapture =
                payment.status === "CREATED" &&
                [
                    "CREATED",
                    "SAVED",
                    "APPROVED",
                    "PAYER_ACTION_REQUIRED"
                ].includes(order.status);

            if (!providerVoided && !neverClaimedForCapture) {

                throw new ApiError(
                    409,
                    "Previous payment is still being processed. Replacement is not safe yet."
                );

            }

        }

        // ==================== ATOMIC REPLACEMENT ====================

        const replacement =
            await runSerializableTransaction(async tx => {

                // Lock the original invoice and revoke its token.
                // Roll back everything if another process changed it.

                const cancelled = await tx.invoice.updateMany({

                    where: {
                        id: original.id,

                        status: original.status,

                        paidAt: null,

                        publicTokenHash:
                            original.publicTokenHash,

                        publicTokenRevokedAt: null,

                        renewalRequestedAt:
                            original.renewalRequestedAt,

                        updatedAt:
                            original.updatedAt,

                        ...accessFilter
                    },

                    data: {
                        status: "CANCELLED",

                        publicTokenRevokedAt:
                            new Date(),

                        paymentUrl: null
                    }

                });

                if (cancelled.count !== 1) {
                    throw new ApiError(
                        409,
                        "Invoice changed during verification. Refresh and retry."
                    );
                }

                const currentPayments =
                    await tx.invoicePayment.findMany({
                        where: {
                            invoiceId: original.id
                        }
                    });

                if (
                    currentPayments.length !==
                    original.payments.length
                ) {
                    throw new ApiError(
                        409,
                        "Payment state changed during verification"
                    );
                }

                // Preserve the old payment record for auditing.
                // A compare-and-set prevents replacing an attempt
                // that entered capture processing during verification.

                for (const payment of original.payments) {

                    const updated =
                        await tx.invoicePayment.updateMany({

                            where: {
                                id: payment.id,

                                invoiceId:
                                    original.id,

                                status:
                                    payment.status,

                                paypalOrderId:
                                    payment.paypalOrderId,

                                captureId: null,

                                updatedAt:
                                    payment.updatedAt
                            },

                            data: {
                                status: "FAILED",

                                failureReason:
                                    "Expired invoice replaced after payment verification",

                                verifiedAt:
                                    new Date()
                            }

                        });

                    if (updated.count !== 1) {

                        throw new ApiError(
                            409,
                            "Previous payment changed. Review it again."
                        );

                    }

                }

                // Confirm the support case is still accessible
                // and active before creating a new case invoice.

                if (original.source === "SUPPORT_SESSION") {

                    const sessionLocked =
                        await tx.supportSession.updateMany({

                            where: {
                                id: original.supportSessionId,

                                ...invoiceSessionAccess(
                                    req.user,
                                    true
                                )
                            },

                            data: {
                                updatedAt: new Date()
                            }

                        });

                    if (sessionLocked.count !== 1) {

                        throw new ApiError(
                            409,
                            "Support session is no longer available"
                        );

                    }

                    const existing =
                        await tx.invoice.findFirst({
                            where: {
                                supportSessionId:
                                    original.supportSessionId,

                                status: {
                                    not: "CANCELLED"
                                }
                            }
                        });

                    if (existing) {
                        throw new ApiError(
                            409,
                            "Another invoice already exists for this case"
                        );
                    }

                }

                // ==================== CREATE NEW DRAFT ====================

                return tx.invoice.create({

                    data: {
                        invoiceNumber:
                            generateInvoiceNumber(),

                        source:
                            original.source,

                        customerId:
                            original.customerId ??
                            original.supportSession?.customer?.id,

                        supportSessionId:
                            original.supportSessionId,

                        createdById:
                            req.user.id,

                        billingCountry:
                            original.billingCountry,

                        currency:
                            original.currency,

                        subtotal:
                            original.subtotal,

                        taxAmount:
                            original.taxAmount,

                        discount:
                            original.discount,

                        totalAmount:
                            original.totalAmount,

                        notes:
                            original.notes,

                        serviceDiagnosis:
                            original.serviceDiagnosis ??
                            original.supportSession?.diagnosis,

                        // Stored draft value only.
                        // Publication requires a fresh selection.

                        paymentValidityMinutes:
                            original.paymentValidityMinutes,

                        status: "DRAFT",

                        items: {
                            create: original.items.map(item => ({
                                description:
                                    item.description,

                                quantity:
                                    item.quantity,

                                unitPrice:
                                    item.unitPrice,

                                amount:
                                    item.amount
                            }))
                        }

                    },

                    include:
                        invoiceDetailsInclude

                });

            });

        console.info(
            "[SECURITY] Replacement invoice draft created",
            {
                originalInvoiceId: original.id,
                replacementInvoiceId: replacement.id,
                staffId: req.user.id
            }
        );

        return res.status(201).json({

            success: true,

            message:
                "Replacement invoice draft created successfully",

            data: {
                outcome: "DRAFT_CREATED",

                invoiceId:
                    replacement.id,

                invoiceNumber:
                    replacement.invoiceNumber,

                source:
                    replacement.source,

                supportSessionId:
                    replacement.supportSessionId
            }

        });

    }
);