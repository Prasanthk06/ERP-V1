import { sendEmail } from "./email.service.js";

// ==================== HTML SAFETY ====================

const escapeHtml = (value) => {

    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );

};

// ==================== PAYMENT CONFIRMATION EMAIL ====================

export const sendPaymentConfirmationEmail = async ({
    customer,
    invoice,
    captureId,
    paidAt,
    invoiceUrl
}) => {

    const customerName = escapeHtml(customer.name);

    const customerNumber =
        escapeHtml(customer.customerNumber);

    const invoiceNumber =
        escapeHtml(invoice.invoiceNumber);

    const transactionId = escapeHtml(captureId);

    const currency = escapeHtml(invoice.currency);

    const amount = invoice.totalAmount.toFixed(2);

    const safeUrl = escapeHtml(invoiceUrl);

    const billingCountry =
        invoice.billingCountry === "CA"
            ? "Canada"
            : "United States";

    const paymentDate = new Intl.DateTimeFormat(
        "en-US",
        {
            dateStyle: "long",
            timeStyle: "short",
            timeZone: "UTC"
        }
    ).format(new Date(paidAt)) + " UTC";

    const subject =
        `Lin & S - Payment Confirmation ${invoice.invoiceNumber}`;

    // ==================== PLAIN TEXT ====================

    const text = `
Dear ${customer.name},

Your payment has been successfully received and verified.

Customer ID: ${customer.customerNumber}
Invoice Number: ${invoice.invoiceNumber}
Billing Country: ${billingCountry}
Transaction Reference: ${captureId}
Amount Paid: ${invoice.currency} ${amount}
Payment Date: ${paymentDate}
Payment Status: PAID

View and download your paid invoice:

${invoiceUrl}

Thank you for choosing Lin & S Corporation.

${process.env.PAYPAL_MODE === "sandbox"
    ? "Demonstration only - no real payment."
    : ""}
    `.trim();

    // ==================== HTML TEMPLATE ====================

    const html = `
<!DOCTYPE html>
<html>

<body style="
    margin:0;
    padding:30px 10px;
    background:#f1f5f9;
    font-family:Arial,sans-serif;
">

<table width="100%" cellspacing="0" cellpadding="0">
<tr>
<td align="center">

<table width="100%" cellspacing="0" cellpadding="0"
    style="
        max-width:600px;
        background:#ffffff;
        border:1px solid #e2e8f0;
        border-radius:8px;
        overflow:hidden;
    "
>

<tr>
<td style="
    background:#0f2039;
    color:#ffffff;
    padding:28px;
">

    <h2 style="margin:0;">
        Lin & S Corporation
    </h2>

    <p style="margin:8px 0 0;color:#cbd5e1;">
        Corporate Advisory & Services
    </p>

</td>
</tr>

<tr>
<td style="padding:28px;color:#334155;">

    <div style="
        padding:24px;
        background:#ecfdf5;
        border:1px solid #a7f3d0;
        border-radius:6px;
        text-align:center;
        margin-bottom:25px;
    ">

        <div style="
            font-size:36px;
            color:#047857;
        ">
            &#10003;
        </div>

        <h2 style="
            color:#047857;
            margin:8px 0;
        ">
            Payment Successful
        </h2>

        <p style="
            color:#047857;
            margin:0;
        ">
            Your payment has been verified.
        </p>

    </div>

    <p>Dear ${customerName},</p>

    <p>
        Thank you for your payment. Your technical
        support invoice has been successfully paid.
        Please retain this confirmation for your records.
    </p>

    <table width="100%" cellpadding="12"
        cellspacing="0"
        style="
            background:#f8fafc;
            border:1px solid #e2e8f0;
            font-size:14px;
        "
    >

        <tr>
            <td>Customer ID</td>
            <td align="right">
                ${customerNumber}
            </td>
        </tr>

        <tr>
            <td>Invoice Number</td>
            <td align="right"
                style="word-break:break-all;">
                ${invoiceNumber}
            </td>
        </tr>

        <tr>
            <td>Billing Country</td>
            <td align="right">
                ${billingCountry}
            </td>
        </tr>

        <tr>
            <td>Payment Method</td>
            <td align="right">
                PayPal
            </td>
        </tr>

        <tr>
            <td>Transaction Reference</td>
            <td align="right"
                style="word-break:break-all;">
                ${transactionId}
            </td>
        </tr>

        <tr>
            <td>Payment Date</td>
            <td align="right">
                ${paymentDate}
            </td>
        </tr>

        <tr>
            <td>Payment Status</td>
            <td align="right"
                style="
                    color:#047857;
                    font-weight:bold;
                ">
                PAID
            </td>
        </tr>

        <tr>
            <td style="
                font-weight:bold;
                border-top:1px solid #cbd5e1;
            ">
                Total Paid
            </td>

            <td align="right" style="
                font-weight:bold;
                font-size:22px;
                color:#047857;
                border-top:1px solid #cbd5e1;
            ">
                ${currency} ${amount}
            </td>
        </tr>

    </table>

    <div style="
        text-align:center;
        margin:30px 0;
    ">

        <a href="${safeUrl}" style="
            display:inline-block;
            background:#0f2039;
            color:#ffffff;
            padding:16px 26px;
            text-decoration:none;
            border-radius:5px;
            font-weight:bold;
        ">
            View Paid Invoice
        </a>

    </div>

    <p style="font-size:13px;color:#64748b;">
        You can print or save your paid invoice
        as a PDF from the invoice page.
    </p>

    <p>
        Thank you for choosing Lin & S Corporation.
    </p>

    <p>
        Regards,<br>
        <strong>Technical Support Team</strong><br>
        Lin & S Corporation
    </p>

</td>
</tr>

<tr>
<td style="
    background:#f8fafc;
    padding:20px;
    text-align:center;
    color:#64748b;
    font-size:12px;
">

    This is an automatically generated payment
    confirmation email.

    ${
        process.env.PAYPAL_MODE === "sandbox"
            ? "<p>Demonstration only — no real payment.</p>"
            : ""
    }

</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>
    `;

    const result = await sendEmail({
        to: customer.email,
        subject,
        text,
        html
    });

    if (
        !result.accepted?.length ||
        result.rejected?.length
    ) {

        throw new Error(
            "SMTP server did not accept the recipient"
        );

    }

    return result;

};