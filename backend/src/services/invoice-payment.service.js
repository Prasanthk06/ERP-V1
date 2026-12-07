
import { Prisma } from "@prisma/client";

import ApiError from "../utils/ApiError.js";

import {
    validatePaymentRegion
} from "../config/payment.config.js";

// ==================== SAFE DECIMAL VALIDATION ====================

function parsePositiveAmount(value) {

    try {

        const amount = new Prisma.Decimal(value);

        if (
            !amount.isFinite() ||
            amount.lte(0) ||
            amount.decimalPlaces() > 2
        ) {

            throw new Error("Invalid amount");

        }

        return amount;

    } catch {

        throw new ApiError(
            400,
            "Invalid payment amount"
        );

    }

}

// ==================== VERIFY ORDER ====================

export const verifyInvoiceOrder = (
    order,
    invoice,
    payment
) => {

    if (
        !order ||
        !invoice ||
        !payment
    ) {

        throw new ApiError(
            400,
            "Invalid payment verification data"
        );

    }

    if (
        payment.invoiceId !== invoice.id ||
        payment.provider !== "PAYPAL"
    ) {

        throw new ApiError(
            400,
            "Invalid invoice payment association"
        );

    }

    if (
        !payment.paypalOrderId ||
        order.id !== payment.paypalOrderId
    ) {

        throw new ApiError(
            400,
            "PayPal order mismatch"
        );

    }

    if (order.intent !== "CAPTURE") {

        throw new ApiError(
            400,
            "Invalid payment intent"
        );

    }

    validatePaymentRegion(
        invoice.billingCountry,
        invoice.currency
    );

    if (
        payment.billingCountry !== invoice.billingCountry
    ) {

        throw new ApiError(
            400,
            "Invoice billing country mismatch"
        );

    }

    const units = order.purchase_units;

    if (
        !Array.isArray(units) ||
        units.length !== 1
    ) {

        throw new ApiError(
            400,
            "Invalid purchase units"
        );

    }

    const unit = units[0];

    if (
        unit.reference_id !== invoice.id ||
        unit.custom_id !== payment.id
    ) {

        throw new ApiError(
            400,
            "Invoice reference mismatch"
        );

    }

    if (
        unit.amount?.currency_code !== invoice.currency ||
        payment.currency !== invoice.currency
    ) {

        throw new ApiError(
            400,
            "Payment currency mismatch"
        );

    }

    const expectedAmount = parsePositiveAmount(
        invoice.totalAmount
    );

    const actualAmount = parsePositiveAmount(
        unit.amount.value
    );

    const storedAmount = parsePositiveAmount(
        payment.amount
    );

    if (
        !expectedAmount.equals(actualAmount) ||
        !expectedAmount.equals(storedAmount)
    ) {

        throw new ApiError(
            400,
            "Payment amount mismatch"
        );

    }

    return unit;

};

// ==================== COUNTRY NORMALIZATION ====================

function normalizeCountry(value) {

    if (typeof value !== "string") {
        return null;
    }

    const country = value
        .trim()
        .toUpperCase();

    return /^[A-Z]{2}$/.test(country)
        ? country
        : null;

}

// ==================== VERIFY PAYPAL PAYER COUNTRY ====================

export const verifyPayerCountry = (
    order,
    invoice
) => {

    const paypalAccount =
        order.payment_source?.paypal;

    if (!paypalAccount) {

        throw new ApiError(
            403,
            "Invalid PayPal wallet payment source"
        );

    }

    const accountCountry = normalizeCountry(
        paypalAccount.address?.country_code
    );

    const legacyCountry = normalizeCountry(
        order.payer?.address?.country_code
    );

    if (
        accountCountry &&
        legacyCountry &&
        accountCountry !== legacyCountry
    ) {

        throw new ApiError(
            403,
            "Conflicting payer country information"
        );

    }

    const payerCountry =
        accountCountry || legacyCountry;

    if (!payerCountry) {

        throw new ApiError(
            403,
            "Unable to verify PayPal payer country"
        );

    }

    validatePaymentRegion(
        payerCountry,
        invoice.currency
    );

    if (
        payerCountry !== invoice.billingCountry
    ) {

        throw new ApiError(
            403,
            "PayPal payer country does not match invoice billing country"
        );

    }

    return payerCountry;

};

// ==================== VERIFY CAPTURE ====================

export const verifyInvoiceCapture = (
    order,
    invoice,
    payment
) => {

    const unit = verifyInvoiceOrder(
        order,
        invoice,
        payment
    );

    const captures =
        unit.payments?.captures;

    if (
        !Array.isArray(captures) ||
        captures.length !== 1
    ) {

        throw new ApiError(
            409,
            "Payment capture requires reconciliation"
        );

    }

    const capture = captures[0];

    if (
        typeof capture.id !== "string" ||
        !capture.id ||
        !capture.amount ||
        capture.amount.currency_code !== invoice.currency
    ) {

        throw new ApiError(
            400,
            "Invalid capture details"
        );

    }

    if (
        payment.captureId &&
        payment.captureId !== capture.id
    ) {

        throw new ApiError(
            409,
            "Payment capture reference mismatch"
        );

    }

    const capturedAmount = parsePositiveAmount(
        capture.amount.value
    );

    const expectedAmount = parsePositiveAmount(
        invoice.totalAmount
    );

    if (
        !capturedAmount.equals(expectedAmount)
    ) {

        throw new ApiError(
            400,
            "Captured payment amount mismatch"
        );

    }

    return capture;

};

// ==================== VERIFY CARD BILLING COUNTRY ====================

export const verifyCardBillingCountry = (
    order,
    invoice
) => {

    const card =
        order.payment_source?.card;

    if (!card) {

        throw new ApiError(
            403,
            "Unable to verify card payment source"
        );

    }

    validatePaymentRegion(
        invoice.billingCountry,
        invoice.currency
    );

    const billingCountry = normalizeCountry(
        card.billing_address?.country_code
    );

    if (billingCountry) {

        validatePaymentRegion(
            billingCountry,
            invoice.currency
        );

        if (
            billingCountry !== invoice.billingCountry
        ) {

            throw new ApiError(
                403,
                "Card billing country does not match invoice billing country"
            );

        }

        return billingCountry;

    }

    // Temporary exception for sandbox testing only.

    const sandboxExceptionAllowed =

        process.env.PAYPAL_MODE === "sandbox" &&

        process.env.PAYPAL_BASE_URL ===
            "https://api-m.sandbox.paypal.com" &&

        process.env.PAYPAL_ALLOW_UNVERIFIED_CARD_BILLING ===
            "true";

    if (sandboxExceptionAllowed) {

        console.warn(
            "[SANDBOX] Card billing country could not be verified."
        );

        return null;

    }

    throw new ApiError(
        403,
        "Card billing country unavailable"
    );

};
