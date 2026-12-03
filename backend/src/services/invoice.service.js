import crypto from "node:crypto";
import { Prisma } from "@prisma/client";

import ApiError from "../utils/ApiError.js";

// ==================== CALCULATE INVOICE ====================

export const calculateInvoice = (
    items,
    taxAmount,
    discount
) => {

    const Decimal = Prisma.Decimal;

    let subtotal = new Decimal(0);

    const calculatedItems = items.map(item => {

        const unitPrice = new Decimal(item.unitPrice);

        const amount = unitPrice
            .mul(item.quantity)
            .toDecimalPlaces(2);

        subtotal = subtotal.plus(amount);

        return {
            description: item.description,
            quantity: item.quantity,
            unitPrice,
            amount
        };

    });

    const tax = new Decimal(taxAmount);

    const discountValue = new Decimal(discount);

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

    if (totalAmount.lte(0)) {
        throw new ApiError(
            400,
            "Invoice total must be positive"
        );
    }

    const maximum = new Decimal("9999999999.99");

    const amounts = [
        subtotal,
        tax,
        discountValue,
        totalAmount,
        ...calculatedItems.map(item => item.amount)
    ];

    if (amounts.some(amount => amount.gt(maximum))) {
        throw new ApiError(
            400,
            "Invoice amount exceeds supported limit"
        );
    }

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
        tokenHash
    };

};

// ==================== HASH PUBLIC TOKEN ====================

export const hashInvoiceToken = (token) => {

    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

};