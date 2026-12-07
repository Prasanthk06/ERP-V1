import axios from "axios";
import ApiError from "../utils/ApiError.js";

const BASE_URL = process.env.PAYPAL_BASE_URL ||
    "https://api-m.sandbox.paypal.com";


if (
    process.env.PAYPAL_MODE !== "sandbox" ||
    BASE_URL !== "https://api-m.sandbox.paypal.com"
) {

    throw new Error(
        "Only the official PayPal Sandbox API is currently permitted"
    );

}

// ==================== ACCESS TOKEN ====================

export const getPayPalAccessToken = async () => {

    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        throw new ApiError(
            503,
            "PayPal credentials not configured"
        );
    }

    const response = await axios.post(
        `${BASE_URL}/v1/oauth2/token`,
        "grant_type=client_credentials",
        {
            auth: {
                username: clientId,
                password: clientSecret
            },
            headers: {
                "Content-Type":
                    "application/x-www-form-urlencoded"
            },
            maxRedirects:0,

            timeout: 15000
        }
    );

    return response.data.access_token;
};

// ==================== COMMON REQUEST ====================

const paypalRequest = async (
    method,
    path,
    data,
    requestId
) => {

    const token = await getPayPalAccessToken();

    const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Prefer: "return=representation"
    };

    if (requestId) {
        headers["PayPal-Request-Id"] = requestId;
    }

    const response = await axios({
        method,
        url: `${BASE_URL}${path}`,
        data,
        headers,
        timeout: 20000
    });

    return response.data;
};

// ==================== CREATE PAYPAL ORDER ====================

export const createPayPalOrder = async (order) => {

    return paypalRequest(
        "POST",
        "/v2/checkout/orders",
        {
            intent: "CAPTURE",

            purchase_units: [
                {
                    reference_id: order.id,

                    amount: {
                        currency_code: order.currency,
                        value: order.amount.toFixed(2)
                    }
                }
            ]
        },
        order.id
    );
};

// ==================== CAPTURE PAYMENT ====================

export const capturePayPalOrder = async (
    paypalOrderId,
    paymentId
) => {

    return paypalRequest(
        "POST",
        `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
        {},
        `cap-${paymentId}`
    );
};

// ==================== GET PAYPAL ORDER ====================

export const getPayPalOrder = async (paypalOrderId) => {

    return paypalRequest(
        "GET",
        `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`
    );
};

// ==================== WEBHOOK VERIFICATION ====================


// ==================== WEBHOOK SIGNATURE VERIFICATION ====================

export const verifyPayPalWebhook = async (

    headers,

    event,

    rawBody

) => {

    const webhookId =
        process.env.PAYPAL_WEBHOOK_ID;

    if (!webhookId) {

        throw new ApiError(
            503,
            "PayPal webhook not configured"
        );

    }

    if (
        typeof rawBody !== "string" ||
        !rawBody
    ) {

        throw new ApiError(
            400,
            "Original webhook body unavailable"
        );

    }

    const verificationFields = {

        auth_algo:
            headers["paypal-auth-algo"],

        cert_url:
            headers["paypal-cert-url"],

        transmission_id:
            headers["paypal-transmission-id"],

        transmission_sig:
            headers["paypal-transmission-sig"],

        transmission_time:
            headers["paypal-transmission-time"],

        webhook_id: webhookId

    };

    const serializedFields =
        JSON.stringify(verificationFields);

    // Embed the original event JSON without
    // reserializing the event itself.

    const requestBody =

        serializedFields.slice(0, -1) +

        ',"webhook_event":' +

        rawBody +

        "}";

    const result = await paypalRequest(

        "POST",

        "/v1/notifications/verify-webhook-signature",

        requestBody

    );

    return result.verification_status === "SUCCESS";

};


// ==================== CREATE INVOICE PAYPAL ORDER ====================

export const createInvoicePayPalOrder = async (
    invoice,
    payment,
    publicToken
) => {

    const frontendUrl =
        process.env.FRONTEND_URL ||
        "http://localhost:5173";

    const returnUrl = new URL(
        `/invoice/${publicToken}`,
        frontendUrl
    );

    returnUrl.searchParams.set(
        "payment",
        "approved"
    );

    const cancelUrl = new URL(
        `/invoice/${publicToken}`,
        frontendUrl
    );

    cancelUrl.searchParams.set(
        "payment",
        "cancelled"
    );

    return paypalRequest(
        "POST",
        "/v2/checkout/orders",
        {
            intent: "CAPTURE",

            purchase_units: [
                {
                    reference_id: invoice.id,

                    custom_id: payment.id,

                    amount: {
                        currency_code: invoice.currency,
                        value: invoice.totalAmount.toFixed(2)
                    },

                    description: "Lin & S Technical Support"
                }
            ],

            payment_source: {
                paypal: {
                    experience_context: {
                        brand_name: "Lin & S Corporation",

                        shipping_preference: "NO_SHIPPING",

                        user_action: "PAY_NOW",

                        return_url: returnUrl.toString(),

                        cancel_url: cancelUrl.toString()
                    }
                }
            }
        },
        payment.createRequestId
    );

};

// ==================== GET INVOICE PAYPAL ORDER ====================

export const getInvoicePayPalOrder = async (
    paypalOrderId
) => {

    return paypalRequest(
        "GET",
        `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`
    );

};

// ==================== CAPTURE INVOICE PAYPAL ORDER ====================

export const captureInvoicePayPalOrder = async (
    payment
) => {

    return paypalRequest(
        "POST",
        `/v2/checkout/orders/${encodeURIComponent(payment.paypalOrderId)}/capture`,
        {},
        payment.captureRequestId
    );

};


// ==================== BROWSER-SAFE CLIENT TOKEN ====================

export const getPayPalBrowserClientToken = async () => {

    const clientId = process.env.PAYPAL_CLIENT_ID;

    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

    // Sandbox safety check.

    if (
        process.env.PAYPAL_MODE !== "sandbox" ||
        BASE_URL !== "https://api-m.sandbox.paypal.com"
    ) {

        throw new ApiError(
            503,
            "PayPal card testing is available only in sandbox"
        );

    }

    if (!clientId || !clientSecret) {

        throw new ApiError(
            503,
            "PayPal credentials not configured"
        );

    }

    const body = new URLSearchParams({

        grant_type: "client_credentials",

        response_type: "client_token",

        intent: "sdk_init"

    });

    try {

        const response = await axios.post(

            `${BASE_URL}/v1/oauth2/token`,

            body.toString(),

            {
                auth: {

                    username: clientId,

                    password: clientSecret

                },

                headers: {

                    "Content-Type":
                        "application/x-www-form-urlencoded"

                },

                timeout: 15000

            }

        );

        if (!response.data?.access_token) {

            throw new ApiError(
                502,
                "PayPal client token unavailable"
            );

        }

        return {

            clientToken: response.data.access_token,

            expiresIn: response.data.expires_in

        };

    } catch (error) {

        console.error(
            "[PayPal] Client token generation failed:",
            error.response?.status ||
            error.code ||
            "UNKNOWN_ERROR"
        );

        throw new ApiError(
            502,
            "Unable to generate PayPal browser client token"
        );

    }

};


// ==================== CREATE INVOICE CARD ORDER ====================

export const createInvoiceCardOrder = async (
    invoice,
    payment,
    publicToken
) => {

    if (
        process.env.PAYPAL_MODE !== "sandbox" ||
        BASE_URL !== "https://api-m.sandbox.paypal.com"
    ) {

        throw new ApiError(
            503,
            "Card payments are currently available only in sandbox"
        );

    }

    const frontendUrl =
        process.env.FRONTEND_URL ||
        "http://localhost:5173";

    const returnUrl = new URL(
        `/invoice/${publicToken}`,
        frontendUrl
    );

    returnUrl.searchParams.set(
        "cardPayment",
        "returned"
    );

    const cancelUrl = new URL(
        `/invoice/${publicToken}`,
        frontendUrl
    );

    cancelUrl.searchParams.set(
        "cardPayment",
        "cancelled"
    );

    return paypalRequest(

        "POST",

        "/v2/checkout/orders",

        {

            intent: "CAPTURE",

            purchase_units: [

                {

                    reference_id: invoice.id,

                    custom_id: payment.id,

                    amount: {

                        currency_code: invoice.currency,

                        value: invoice.totalAmount.toFixed(2)

                    },

                    description:
                        "Lin & S Technical Support"

                }

            ],

            payment_source: {

                card: {

                    attributes: {

                        verification: {

                            method: "SCA_ALWAYS"

                        }

                    },

                    experience_context: {

                        return_url: returnUrl.toString(),

                        cancel_url: cancelUrl.toString()

                    }

                }

            }

        },

        payment.createRequestId

    );

};