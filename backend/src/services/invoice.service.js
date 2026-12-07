
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";

import ApiError from "../utils/ApiError.js";

const Decimal = Prisma.Decimal;

const MAX_AMOUNT = new Decimal("9999999999.99");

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
            !Number.isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 1000
        ) {

            throw new ApiError(
                400,
                "Invalid item quantity"
            );

        }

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

        const unitPrice = parseMoney(
            item.unitPrice,
            false
        );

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

    const tax = parseMoney(taxAmount);

    const discountValue = parseMoney(discount);

    if (discountValue.gt(subtotal)) {

        throw new ApiError(
            400,
            "Discount cannot exceed subtotal"
        );

    }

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

// ==================== INVOICE NUMBER ====================

export const generateInvoiceNumber = () => {

    const year = new Date().getUTCFullYear();

    const uniqueId = crypto
        .randomUUID()
        .replaceAll("-", "")
        .toUpperCase();

    return `INV-${year}-${uniqueId}`;

};

// ==================== TOKEN EXPIRATION ====================

export const getInvoiceTokenExpiry = () => {

    const days = Number(
        process.env.INVOICE_TOKEN_EXPIRY_DAYS || 30
    );

    if (
        !Number.isInteger(days) ||
        days < 1 ||
        days > 365
    ) {

        throw new ApiError(
            503,
            "Invalid invoice expiration configuration"
        );

    }

    return new Date(
        Date.now() + days * 24 * 60 * 60 * 1000
    );

};

// ==================== GENERATE PUBLIC TOKEN ====================

export const generateInvoiceToken = () => {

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

        expiresAt: getInvoiceTokenExpiry()

    };

};

// ==================== HASH PUBLIC TOKEN ====================

export const hashInvoiceToken = token => {

    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

};
