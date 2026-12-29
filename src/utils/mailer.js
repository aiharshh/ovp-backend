import nodemailer from "nodemailer";

export const sendEmail = async( { to, subject, html, text }) => {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!user || !pass) {
        throw new Error("Email service is not configured (missing SMTP_USER / SMTP_PASS)");
    }
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user, pass },
    });
    await transporter.sendMail({
        from: `"TwiTube" <${user}>`,
        to,
        subject,
        text,
        html,
    });
}