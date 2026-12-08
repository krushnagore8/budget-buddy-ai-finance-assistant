"use server";

import { sendEmailSMTP } from "@/lib/smtp";

// Unified mailer: prefers SMTP (nodemailer + Gmail), falls back to Resend
// only if SMTP is not configured.
export async function sendEmail({ to, subject, react, text }) {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return sendEmailSMTP({ to, subject, react, text });
  }

  // Resend fallback (kept for backwards compatibility).
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: { message: "No email transport configured (set SMTP_* or RESEND_API_KEY)" },
    };
  }

  const { Resend } = await import("resend");
  const resend = new Resend(apiKey);
  try {
    const data = await resend.emails.send({
      from: "Finance App <onboarding@resend.dev>",
      to,
      subject,
      react,
    });
    if (data?.error) {
      return { success: false, error: { message: data.error?.message || "Resend error" } };
    }
    return { success: true, data: { ...data, id: data?.id || data?.data?.id } };
  } catch (error) {
    return { success: false, error: { message: error?.message || "Resend send failed" } };
  }
}
