
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";

import ApiError from "../utils/ApiError.js";

const Decimal = Prisma.Decimal;

const MAX_AMOUNT = new Decimal("9999999999.99");

const MAX_VALIDITY_MINUTES = 43200;

const DEFAULT_VALIDITY_MINUTES = 43200;

// ==================== VALIDATE MONEY ====================

function parseMoney(value, allowZero = true) {

    let amount;

    try {

        amount = new Decimal(value);

    } catch {

        throw new ApiError(
            400,
            "Invalid monetary amount"
        );

    }

    if (
        !amount.isFinite() ||
        amount.lt(0) ||
        amount.gt(MAX_AMOUNT) ||
        amount.decimalPlaces() > 2 ||
        (!allowZero && amount.lte(0))
    ) {

        throw new ApiError(
            400,
            "Invalid monetary amount"
        );

    }

    return amount;

}

// ==================== VALIDATE PAYMENT VALIDITY ====================

export function validatePaymentValidity(minutes) {

    if (
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > MAX_VALIDITY_MINUTES
    ) {

        throw new ApiError(
            400,
            "Payment validity must be between 1 minute and 30 days"
        );

    }

    return minutes;

}

// ==================== INVOICE DUE DATE ====================

export function getInvoiceDueDate(
    { value, unit },
    now = new Date()
) {

    if (
        !Number.isInteger(value) ||
        value < 1
    ) {

        throw new ApiError(
            400,
            "Invalid invoice validity duration"
        );

    }

    if (
        !(now instanceof Date) ||
        !Number.isFinite(now.getTime())
    ) {

        throw new ApiError(
            400,
            "Invalid invoice start date"
        );

    }

    const unitMultipliers = {

        MINUTES: 1,

        HOURS: 60,

        DAYS: 1440,

        MONTHS: 43200

    };

    if (
        !Object.hasOwn(unitMultipliers, unit)
    ) {

        throw new ApiError(
            400,
            "Invalid invoice validity unit"
        );

    }

    const minutes = validatePaymentValidity(

        value * unitMultipliers[unit]

    );

    return new Date(

        now.getTime() +
        minutes * 60 * 1000

    );

}

// ==================== CHECK INVOICE LINK EXPIRATION ====================

export function isInvoiceLinkExpired(
    invoice,
    now = new Date()
) {

    if (!invoice) {

        return true;

    }

    if (invoice.publicTokenRevokedAt) {

        return true;

    }

    // Public token expiration remains mandatory.

    if (!invoice.publicTokenExpiresAt) {

        return true;

    }

    const tokenExpiry = new Date(
        invoice.publicTokenExpiresAt
    ).getTime();

    if (
        !Number.isFinite(tokenExpiry) ||
        tokenExpiry <= now.getTime()
    ) {

        return true;

    }

    // Support the additional invoice due date.
    // Neither deadline may extend the other.

    if (invoice.dueDate) {

        const dueDate = new Date(
            invoice.dueDate
        ).getTime();

        if (
            !Number.isFinite(dueDate) ||
            dueDate <= now.getTime()
        ) {

            return true;

        }

    }

    return false;

}

// ==================== CALCULATE INVOICE ====================

export const calculateInvoice = (
    items,
    taxAmount = "0",
    discount = "0"
) => {

    if (
        !Array.isArray(items) ||
        items.length < 1 ||
        items.length > 50
    ) {

        throw new ApiError(
            400,
            "Invalid invoice items"
        );

    }

    let subtotal = new Decimal(0);

    const calculatedItems = items.map(item => {

        if (
            !item ||
            typeof item !== "object"
        ) {

            throw new ApiError(
                400,
                "Invalid invoice item"
            );

        }

        // ==================== VALIDATE QUANTITY ====================

        if (
            !Number.isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 1000
        ) {

            throw new ApiError(
                400,
                "Invalid item quantity"
            );

        }

        // ==================== VALIDATE DESCRIPTION ====================

        if (
            typeof item.description !== "string" ||
            item.description.trim().length < 3 ||
            item.description.trim().length > 500
        ) {

            throw new ApiError(
                400,
                "Invalid item description"
            );

        }

        // ==================== VALIDATE UNIT PRICE ====================

        const unitPrice = parseMoney(
            item.unitPrice,
            false
        );

        // ==================== CALCULATE ITEM AMOUNT ====================

        const amount = unitPrice
            .mul(item.quantity)
            .toDecimalPlaces(2);

        parseMoney(amount, false);

        subtotal = subtotal.plus(amount);

        parseMoney(subtotal);

        return {

            description: item.description.trim(),

            quantity: item.quantity,

            unitPrice,

            amount

        };

    });

    // ==================== TAX AND DISCOUNT ====================

    const tax = parseMoney(taxAmount);

    const discountValue = parseMoney(discount);

    if (discountValue.gt(subtotal)) {

        throw new ApiError(
            400,
            "Discount cannot exceed subtotal"
        );

    }

    // ==================== FINAL INVOICE TOTAL ====================

    const totalAmount = subtotal
        .plus(tax)
        .minus(discountValue)
        .toDecimalPlaces(2);

    parseMoney(totalAmount, false);

    return {

        items: calculatedItems,

        subtotal,

        taxAmount: tax,

        discount: discountValue,

        totalAmount

    };

};

// ==================== GENERATE INVOICE NUMBER ====================

export const generateInvoiceNumber = () => {

    const year = new Date().getUTCFullYear();

    const uniqueId = crypto
        .randomUUID()
        .replaceAll("-", "")
        .toUpperCase();

    return `INV-${year}-${uniqueId}`;

};

// ==================== TOKEN EXPIRATION ====================

export const getInvoiceTokenExpiry = (
    validityMinutes = DEFAULT_VALIDITY_MINUTES,
    now = new Date()
) => {

    const minutes = validatePaymentValidity(
        validityMinutes
    );

    if (
        !(now instanceof Date) ||
        !Number.isFinite(now.getTime())
    ) {

        throw new ApiError(
            400,
            "Invalid invoice publication date"
        );

    }

    return new Date(

        now.getTime() +
        minutes * 60 * 1000

    );

};

// ==================== GENERATE PUBLIC TOKEN ====================

export const generateInvoiceToken = (
    validityMinutes = DEFAULT_VALIDITY_MINUTES,
    now = new Date()
) => {

    const expiresAt = getInvoiceTokenExpiry(
        validityMinutes,
        now
    );

    const token = crypto
        .randomBytes(32)
        .toString("hex");

    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    return {

        token,

        tokenHash,

        expiresAt

    };

};

// ==================== HASH PUBLIC TOKEN ====================

export const hashInvoiceToken = token => {

    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

};
