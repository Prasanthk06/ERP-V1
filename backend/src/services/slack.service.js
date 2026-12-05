
import axios from "axios";

// ==================== WEBHOOK CONFIGURATION ====================

function getWebhookUrl(channel) {

    switch (channel) {

        case "ERP":
            return process.env.SLACK_ERP_WEBHOOK_URL;

        case "PAYMENT":
            return process.env.SLACK_PAYMENT_WEBHOOK_URL;

        default:
            return null;

    }

}

// ==================== ESCAPE SLACK TEXT ====================

export function escapeSlackText(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

}

// ==================== SEND NOTIFICATION ====================

export async function sendSlackNotification(
    text,
    channel = "ERP"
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

        // Every POST creates a separate channel message.
        // No thread_ts is included.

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
                status: "FAILED"
            };

        }

        console.log(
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
