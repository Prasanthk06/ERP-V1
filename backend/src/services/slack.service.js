import axios from "axios";
import prisma from "../config/prisma.js";

// ==================== CHANNEL CONFIGURATION ====================

function getWebhookUrl(channel) {

    switch (channel) {

        case "MARKETING":
            return process.env.SLACK_MARKETING_WEBHOOK_URL;

        case "SUPPORT":
        case "ERP":
            return process.env.SLACK_SUPPORT_WEBHOOK_URL ||
                process.env.SLACK_ERP_WEBHOOK_URL;

        case "PAYMENT":
        case "PAYMENTS":
            return process.env.SLACK_PAYMENTS_WEBHOOK_URL ||
                process.env.SLACK_PAYMENT_WEBHOOK_URL;

        default:
            return null;

    }

}

// ==================== SAFE TEXT ====================

export function escapeSlackText(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

}

function safeText(value, fallback = "Unavailable") {

    const text = String(value ?? "")
        .replace(/[\r\n\t]+/g, " ")
        .replace(/[*_~`]/g, "")
        .trim()
        .slice(0, 150);

    return escapeSlackText(text || fallback);

}

// ==================== SERVICE LABELS ====================

function serviceLabel(category) {

    const labels = {
        PRINTER: "Printer",
        SERVER: "Server",
        WIFI: "Wi-Fi"
    };

    return safeText(labels[category] || category);

}

function modeLabel(mode) {

    const labels = {
        VOICE: "Voice Assistance",
        SCREEN_SHARE: "Screen Sharing",
        REMOTE_ACCESS: "Remote Assistance"
    };

    return safeText(labels[mode] || mode);

}

// ==================== CUSTOMER LABEL ====================

function customerLabel(customer) {

    const number = safeText(
        customer?.customerNumber,
        "Unavailable"
    );

    return `#${number}`;

}

// ==================== SEND SLACK NOTIFICATION ====================

export async function sendSlackNotification(
    text,
    channel = "SUPPORT"
) {

    if (process.env.SLACK_ENABLED !== "true") {

        return {
            status: "DISABLED"
        };

    }

    const webhookUrl = getWebhookUrl(channel);

    if (!webhookUrl) {

        console.warn(
            `[Slack][${channel}] Webhook not configured.`
        );

        return {
            status: "NOT_CONFIGURED"
        };

    }

    try {

        const url = new URL(webhookUrl);

        if (
            url.protocol !== "https:" ||
            url.hostname !== "hooks.slack.com" ||
            !url.pathname.startsWith("/services/") ||
            url.username ||
            url.password ||
            url.port
        ) {

            return {
                status: "INVALID_CONFIGURATION"
            };

        }

        const response = await axios.post(

            webhookUrl,

            {
                text,
                unfurl_links: false,
                unfurl_media: false
            },

            {
                timeout: 5000,

                maxRedirects: 0,

                headers: {
                    "Content-Type": "application/json"
                }
            }

        );

        if (
            response.status !== 200 ||
            response.data !== "ok"
        ) {

            return {
                status: "FAILED",
                channel
            };

        }

        console.info(
            `[Slack][${channel}] Notification delivered.`
        );

        return {
            status: "SENT",
            channel
        };

    } catch (error) {

        console.error(
            `[Slack][${channel}] Notification failed:`,

            error.response?.status ||
            error.code ||
            "UNKNOWN_ERROR"
        );

        return {
            status: "FAILED",
            channel
        };

    }

}

// ==================== MARKETING LEAD ====================

export async function notifyNewLead(
    customer,
    category
) {

    const message = [

        ":dart: *New Lead Registered*",

        `*Customer:* ${safeText(customer.name)} (${customerLabel(customer)})`,

        `*Service:* ${serviceLabel(category)}`,

        "*Source:* Website"

    ].join("\n");

    return sendSlackNotification(
        message,
        "MARKETING"
    );

}

// ==================== SUPPORT REQUEST ====================

export async function notifySupportRequest(session) {

    const message = [

        ":bell: *Support Request*",

        `*Customer:* ${customerLabel(session.customer)}`,

        `*Service:* ${serviceLabel(session.category)}`,

        `*Mode:* ${modeLabel(session.mode)}`

    ].join("\n");

    return sendSlackNotification(
        message,
        "SUPPORT"
    );

}

// ==================== AGENT ASSIGNED ====================

export async function notifyAgentAssigned(
    session,
    reassigned = false
) {

    const title = reassigned
        ? "Agent Reassigned"
        : "Agent Assigned";

    const message = [

        `:technologist: *${title}*`,

        `*Customer:* ${customerLabel(session.customer)}`,

        `*Agent:* ${safeText(session.agent?.name, "Not assigned")}`,

        `*Service:* ${serviceLabel(session.category)}`

    ].join("\n");

    return sendSlackNotification(
        message,
        "SUPPORT"
    );

}

// ==================== SUPER TECHNICIAN ASSIGNED ====================

export async function notifySuperTechnicianAssigned(
    session
) {

    const message = [

        ":wrench: *Super Technician Assigned*",

        `*Customer:* ${customerLabel(session.customer)}`,

        `*Agent:* ${safeText(session.agent?.name, "Not assigned")}`,

        `*Super Technician:* ${safeText(session.superTechnician?.name)}`

    ].join("\n");

    return sendSlackNotification(
        message,
        "SUPPORT"
    );

}

// ==================== INVOICE NOTIFICATION DETAILS ====================

async function getInvoiceNotificationDetails(
    invoiceId
) {

    return prisma.invoice.findUnique({

        where: {
            id: invoiceId
        },

        include: {

            customer: {
                select: {
                    customerNumber: true
                }
            },

            createdBy: {
                select: {
                    name: true,
                    role: true
                }
            },

            supportSession: {
                select: {

                    category: true,

                    customer: {
                        select: {
                            customerNumber: true
                        }
                    },

                    agent: {
                        select: {
                            name: true
                        }
                    },

                    superTechnician: {
                        select: {
                            name: true
                        }
                    }

                }
            }

        }

    });

}

// ==================== REVENUE ATTRIBUTION ====================

function getResponsibleAgent(invoice) {

    // Direct-call invoices belong to the invoice creator.

    if (invoice.source === "DIRECT_CALL") {

        return safeText(
            invoice.createdBy?.name,
            "Not recorded"
        );

    }

    // Prefer the staff member who actually created
    // the support-session invoice.

    if (
        invoice.createdBy &&
        ["AGENT", "SUPER_TECHNICIAN"]
            .includes(invoice.createdBy.role)
    ) {

        return safeText(
            invoice.createdBy.name
        );

    }

    return safeText(
        invoice.supportSession?.agent?.name ||
        invoice.createdBy?.name,
        "Not assigned"
    );

}

// ==================== VERIFIED PAYMENT RECEIVED ====================

export async function notifyPaymentReceived(
    invoiceId,
    paymentMethod
) {

    try {

        const invoice =
            await getInvoiceNotificationDetails(
                invoiceId
            );

        if (!invoice || invoice.status !== "PAID") {

            return {
                status: "SKIPPED"
            };

        }

        const customer =
            invoice.customer ||
            invoice.supportSession?.customer;

        const agentName =
            getResponsibleAgent(invoice);

        const source =
            invoice.source === "DIRECT_CALL"
                ? "Direct Call"
                : "Support Session";

        const method =
            paymentMethod === "CREDIT_DEBIT_CARD"
                ? "Credit/Debit Card"
                : paymentMethod === "PAYPAL_WALLET"
                    ? "PayPal"
                    : "Unknown";

        const sandbox =
            process.env.PAYPAL_MODE === "sandbox";

        const message = [

            sandbox
                ? ":moneybag: *Payment Received — SANDBOX*"
                : ":moneybag: *Payment Received*",

            `*Customer:* ${customerLabel(customer)}`,

            `*Agent:* ${agentName}`,

            `*Amount:* ${invoice.totalAmount.toFixed(2)} ${invoice.currency}`,

            `*Source:* ${source} · ${method}`

        ].join("\n");

        return await sendSlackNotification(
            message,
            "PAYMENT"
        );

    } catch (error) {

        console.error(
            "[Slack] Payment notification preparation failed:",
            error.code || "UNKNOWN_ERROR"
        );

        return {
            status: "FAILED"
        };

    }

}

// ==================== INVOICE RENEWAL REQUEST ====================

export async function notifyInvoiceRenewal(
    invoiceId
) {

    try {

        const invoice =
            await getInvoiceNotificationDetails(
                invoiceId
            );

        if (
            !invoice ||
            !invoice.renewalRequestedAt ||
            !["SENT", "PROCESSING"].includes(invoice.status)
        ) {

            return {
                status: "SKIPPED"
            };

        }

        const customer =
            invoice.customer ||
            invoice.supportSession?.customer;

        const message = [

            ":arrows_counterclockwise: *Invoice Renewal Requested*",

            `*Customer:* ${customerLabel(customer)}`,

            `*Agent:* ${getResponsibleAgent(invoice)}`,

            `*Amount:* ${invoice.totalAmount.toFixed(2)} ${invoice.currency}`,

            "*Action:* Generate replacement invoice"

        ].join("\n");

        return await sendSlackNotification(
            message,
            "PAYMENT"
        );

    } catch (error) {

        console.error(
            "[Slack] Renewal notification preparation failed:",
            error.code || "UNKNOWN_ERROR"
        );

        return {
            status: "FAILED"
        };

    }

}