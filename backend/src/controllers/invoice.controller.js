
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { z } from "zod";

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
            "DAYS",
            "MONTHS"
        ])

    }).strict().optional()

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

// ==================== STAFF INVOICE PROJECTION ====================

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

// ==================== EFFECTIVE PAYMENT DEADLINE ====================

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

    // Neither deadline can extend the other.

    return new Date(
        Math.min(tokenExpiry, dueDate)
    );
}

// ==================== PAYPAL AVAILABILITY ====================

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

// ==================== PAYMENT EXPIRED FLAG ====================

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
                unitLabels[durationUnit] || durationUnit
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

// ==================== SERIALIZABLE TRANSACTIONS ====================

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

        const combinedNotes =
            buildInvoiceNotes({

                technicalIssue,

                resolutionSummary,

                durationValue,

                durationUnit,

                notes

            });

        const invoice =
            await runSerializableTransaction(

                async tx => {

                    // ==================== LOCK SESSION ====================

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

                    // ==================== PREVENT DUPLICATES ====================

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

                    // ==================== TECHNICAL DIAGNOSIS ====================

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

                    // ==================== UPDATE SESSION RESOLUTION ====================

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

                    // ==================== CREATE INVOICE ====================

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

                            status: "DRAFT",

                            items: {
                                create: calculated.items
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

        const combinedNotes =
            buildInvoiceNotes({

                technicalIssue,

                resolutionSummary,

                durationValue,

                durationUnit,

                notes

            });

        const invoice =
            await runSerializableTransaction(

                async tx => {

                    // ==================== VERIFY CUSTOMER ACCESS ====================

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
                        !z.string().email()
                            .safeParse(customer.email).success
                    ) {

                        throw new ApiError(
                            400,
                            "A valid customer email is required"
                        );

                    }

                    // ==================== CREATE DIRECT INVOICE ====================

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
                                create: calculated.items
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

                paymentUrl: null,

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

        const parsed =
            publishInvoiceSchema.safeParse(
                req.body ?? {}
            );

        if (!parsed.success) {

            throw new ApiError(

                400,

                parsed.error.issues[0]?.message ||
                "Invalid invoice publication request"

            );

        }

        const publishAccessFilter =
            invoiceAccess(
                req.user,
                true
            );

        // ==================== TRANSACTION ====================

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

                        invoice.customer ||

                        invoice.supportSession?.customer;

                    if (
                        !customer?.email ||
                        !z.string().email()
                            .safeParse(customer.email).success
                    ) {

                        throw new ApiError(
                            400,
                            "Customer email is unavailable or invalid"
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

                    // ==================== PUBLICATION TIMESTAMP ====================

                    const sentAt = new Date();

                    let validity =
                        invoice.paymentValidityMinutes;

                    // Support friend's publication format:
                    // expiresIn: { value: 2, unit: "HOURS" }

                    if (parsed.data.expiresIn) {

                        const selectedDeadline =
                            getInvoiceDueDate(

                                parsed.data.expiresIn,

                                sentAt

                            );

                        validity =

                            (
                                selectedDeadline.getTime() -

                                sentAt.getTime()
                            ) / 60000;

                    }

                    validatePaymentValidity(
                        validity
                    );

                    // ==================== GENERATE SECURE TOKEN ====================

                    const {

                        token,

                        tokenHash,

                        expiresAt

                    } = generateInvoiceToken(

                        validity,

                        sentAt

                    );

                    // Both deadlines are identical
                    // for newly published invoices.

                    const dueDate = expiresAt;

                    const frontendUrl =

                        process.env.FRONTEND_URL ||

                        "http://localhost:5173";

                    const invoiceUrl = new URL(

                        `/invoice/${token}`,

                        frontendUrl

                    ).toString();

                    // ==================== PUBLISH INVOICE ====================

                    const updated =
                        await tx.invoice.updateMany({

                            where: {

                                id: invoice.id,

                                status: "DRAFT",

                                updatedAt:
                                    invoice.updatedAt,

                                ...publishAccessFilter

                            },

                            data: {

                                publicTokenHash:
                                    tokenHash,

                                publicTokenExpiresAt:
                                    expiresAt,

                                publicTokenRevokedAt:
                                    null,

                                paymentValidityMinutes:
                                    validity,

                                dueDate,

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

                        token,

                        invoiceUrl,

                        validity,

                        expiresAt,

                        dueDate,

                        sentAt

                    };

                }

            );

        // ==================== EMAIL DELIVERY ====================

        let emailStatus = "FAILED";

        try {

            await sendInvoiceEmail({

                customer:
                    published.customer,

                invoice:
                    published.invoice,

                invoiceUrl:
                    published.invoiceUrl

            });

            emailStatus = "ACCEPTED";

            console.log(

                "Invoice email accepted:",

                published.invoice.invoiceNumber

            );

        } catch (error) {

            console.error(

                "Invoice email failed:",

                error.code ||
                "EMAIL_SEND_FAILED"

            );

        }

        // ==================== AUDIT LOG ====================

        console.info(
            "[SECURITY] Invoice published",
            {
                invoiceId: published.invoice.id,
                staffId: req.user.id,
                validityMinutes: published.validity,
                expiresAt: published.expiresAt.toISOString()
            }
        );

        // ==================== FINAL RESPONSE ====================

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

            data: {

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
                    isPaymentAvailable(
                        published.invoice
                    ),

                paymentExpired:
                    isPaymentExpired(
                        published.invoice
                    ),

                paymentValidityMinutes:
                    published.validity,

                dueDate:
                    published.dueDate,

                expiresAt:
                    published.expiresAt,

                publicTokenExpiresAt:
                    published.expiresAt,

                sentAt:
                    published.sentAt,

                serverTime:
                    new Date(),

                emailStatus,

                emailRecipient:
                    published.customer.email,

                status:
                    published.invoice.status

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

        const serverTime =
            new Date();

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
