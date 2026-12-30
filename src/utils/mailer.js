import nodemailer from "nodemailer";

export const sendEmail = async ({ to, subject, html, text }) => {
    const brevoKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER;

    // Prefer Brevo HTTPS API (port 443) so cloud hosts like Render that block SMTP still deliver fast.
    if (brevoKey) {
        if (!senderEmail) {
            throw new Error("Email sender is not configured (missing BREVO_SENDER_EMAIL / SMTP_USER)");
        }
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
                accept: "application/json",
                "content-type": "application/json",
                "api-key": brevoKey,
            },
            body: JSON.stringify({
                sender: { name: "TwiTube", email: senderEmail },
                to: [{ email: to }],
                subject,
                htmlContent: html,
                textContent: text,
            }),
            signal: AbortSignal.timeout(10000),
        });

        if (!res.ok) {
            const errText = await res.text().catch(() => "");
            throw new Error(`Brevo API error (${res.status}): ${errText}`);
        }
        return;
    }

    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!user || !pass) {
        throw new Error("Email service is not configured (missing BREVO_API_KEY or SMTP_USER / SMTP_PASS)");
    }

    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user, pass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
    });
    await transporter.sendMail({
        from: `"TwiTube" <${user}>`,
        to,
        subject,
        text,
        html,
    });
};
