import nodemailer from "nodemailer";

const createTransporter = () => {
    return nodemailer.createTransport({

        host: process.env.SMTP_HOST,

        port: Number(process.env.SMTP_PORT || 465),

        secure: process.env.SMTP_SECURE === "true",

        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        },

        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000

    });
};

// ==================== VERIFY SMTP ====================

export const verifyEmailConnection = async () => {

    const transporter = createTransporter();

    await transporter.verify();

    console.log("SMTP connection successful");

};

// ==================== SEND EMAIL ====================

export const sendEmail = async ({
    to,
    subject,
    text,
    html
}) => {

    const transporter = createTransporter();

    const result = await transporter.sendMail({

        from: {
            name: process.env.SMTP_FROM_NAME,
            address: process.env.SMTP_FROM_EMAIL
        },

        to,
        subject,
        text,
        html

    });

    return {
        messageId: result.messageId,
        accepted: result.accepted,
        rejected: result.rejected
    };

};