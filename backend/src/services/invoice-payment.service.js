
import { Prisma } from "@prisma/client";

import ApiError from "../utils/ApiError.js";

import {
    validatePaymentRegion
} from "../config/payment.config.js";

// ==================== VERIFY ORDER ====================

export const verifyInvoiceOrder = (
    order,
    invoice,
    payment
) => {

    if (order.id !== payment.paypalOrderId) {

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

    const units = order.purchase_units;

    if (!Array.isArray(units) || units.length !== 1) {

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

    const expectedAmount =
        new Prisma.Decimal(invoice.totalAmount);

    const actualAmount =
        new Prisma.Decimal(unit.amount.value);

    if (
        !expectedAmount.equals(actualAmount) ||
        !expectedAmount.equals(payment.amount)
    ) {

        throw new ApiError(
            400,
            "Payment amount mismatch"
        );

    }

    return unit;

};

// ==================== VERIFY PAYER COUNTRY ====================

export const verifyPayerCountry = (
    order,
    invoice
) => {

    const paypalAccount = order.payment_source?.paypal;

    const accountCountry =
        paypalAccount?.address?.country_code;

    const legacyCountry =
        order.payer?.address?.country_code;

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

    if (payerCountry !== invoice.billingCountry) {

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
        unit.payments?.captures || [];

    if (captures.length !== 1) {

        throw new ApiError(
            409,
            "Payment capture requires reconciliation"
        );

    }

    const capture = captures[0];

    if (
        !capture.id ||
        !capture.amount ||
        capture.amount.currency_code !== invoice.currency
    ) {

        throw new ApiError(
            400,
            "Invalid capture details"
        );

    }

    const capturedAmount =
        new Prisma.Decimal(capture.amount.value);

    if (
        !capturedAmount.equals(invoice.totalAmount)
    ) {

        throw new ApiError(
            400,
            "Captured payment amount mismatch"
        );

    }

    return capture;

};


// ==================== VERIFY CARD BILLING COUNTRY ====================


// ==================== VERIFY CARD BILLING COUNTRY ====================

// ==================== VERIFY CARD BILLING COUNTRY ====================

export const verifyCardBillingCountry = (
    order,
    invoice
) => {

    const card = order.payment_source?.card;

    if (!card) {
        throw new ApiError(
            403,
            "Unable to verify card payment source"
        );
    }

    // Always validate the invoice country and currency.

    validatePaymentRegion(
        invoice.billingCountry,
        invoice.currency
    );

    const billingCountry =
        card.billing_address?.country_code
            ?.trim()
            .toUpperCase() || null;

    const issuingCountry =
        card.bin_details?.bin_country_code
            ?.trim()
            .toUpperCase() || null;

    console.log("[CARD COUNTRY VERIFICATION]", {
        orderStatus: order.status,
        billingCountry,
        issuingCountry,
        invoiceCountry: invoice.billingCountry,
        currency: invoice.currency
    });

    // If PayPal provides a billing country,
    // it must match the invoice.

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

    // Permit missing billing information ONLY
    // during sandbox integration testing.
    // Never treat the invoice country as verified.

    if (
        process.env.PAYPAL_MODE === "sandbox" &&
        process.env.PAYPAL_BASE_URL ===
            "https://api-m.sandbox.paypal.com" &&
        process.env.PAYPAL_ALLOW_UNVERIFIED_CARD_BILLING === "true"
    ) {

        console.warn(
            "[SANDBOX] Card billing country was not returned by PayPal."
        );

        return null;

    }

    throw new ApiError(
        403,
        "Card billing country unavailable"
    );

};
