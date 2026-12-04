import { sendEmail } from "./email.service.js";

// ==================== HTML SAFETY ====================

const escapeHtml = (value) => {

    return String(value ?? "").replace(
        /[&<>"']/g,
        (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );

};

// ==================== INVOICE EMAIL ====================

export const sendInvoiceEmail = async ({
    customer,
    invoice,
    invoiceUrl
}) => {

    const customerName = escapeHtml(customer.name);

    const invoiceNumber =
        escapeHtml(invoice.invoiceNumber);

    const customerNumber =
        escapeHtml(customer.customerNumber);

    const currency = escapeHtml(invoice.currency);

    const amount = Number(
        invoice.totalAmount
    ).toFixed(2);

    const safeUrl = escapeHtml(invoiceUrl);

    const billingCountry =
        invoice.billingCountry === "CA"
            ? "Canada"
            : "United States";

    const subject =
        `Lin & S - Invoice ${invoice.invoiceNumber}`;

    const text = `
Dear ${customer.name},

Your technical support invoice is ready.

Customer ID: ${customer.customerNumber}
Invoice Number: ${invoice.invoiceNumber}
Billing Country: ${billingCountry}
Total Payable: ${invoice.currency} ${amount}

View your invoice and make a payment:

${invoiceUrl}

Thank you for choosing Lin & S Corporation.
    `.trim();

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
    color:white;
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

    <h2 style="color:#0f2039;margin-top:0;">
        Your Technical Support Invoice
    </h2>

    <p>Dear ${customerName},</p>

    <p>
        Your technical support invoice has been
        generated. Please review the invoice details
        and complete your payment using the link below.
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
            <td>Currency</td>
            <td align="right">
                ${currency}
            </td>
        </tr>

        <tr>
            <td style="
                font-weight:bold;
                border-top:1px solid #cbd5e1;
            ">
                Total Payable
            </td>

            <td align="right" style="
                font-weight:bold;
                font-size:20px;
                color:#0f2039;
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
            View Invoice & Pay
        </a>

    </div>

    <p style="font-size:12px;color:#64748b;">
        If the button does not work, copy and paste
        the following link into your browser:
    </p>

    <p style="
        font-size:12px;
        word-break:break-all;
        color:#2563eb;
    ">
        ${safeUrl}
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
    This is an automatically generated invoice email.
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