import nodemailer from "nodemailer";
import { render } from "@react-email/components";

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return cachedTransporter;
}

export async function sendEmailSMTP({ to, subject, react, text }) {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      success: false,
      error: { message: "SMTP is not configured (missing SMTP_HOST/USER/PASS)" },
    };
  }

  let html;
  if (react) {
    html = await render(react, { pretty: false });
  }

  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
  const fromName = process.env.SMTP_FROM_NAME || "BudgetBuddy";

  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      html,
      text,
    });
    return { success: true, data: { id: info.messageId, info } };
  } catch (error) {
    console.error("[smtp] sendMail failed:", error?.message || error);
    return {
      success: false,
      error: { message: error?.message || "SMTP send failed" },
    };
  }
}
