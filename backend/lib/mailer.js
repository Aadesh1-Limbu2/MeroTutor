const nodemailer = require("nodemailer");
const { EMAIL_RE } = require("./utils");

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripHeaderBreaks(s) {
  return String(s || "").replace(/[\r\n]+/g, " ").trim();
}

function renderEmailLayout({ title, name, bodyHtml, actionLabel, actionUrl, footerNote }) {
  const safeName = escapeHtml(name || "there");
  const safeTitle = escapeHtml(title);
  const safeUrl = actionUrl ? escapeHtml(actionUrl) : "";
  const safeAction = actionLabel ? escapeHtml(actionLabel) : "";
  const safeFooter = escapeHtml(
    footerNote || "Need help? Visit the MeroTutor Help page from your dashboard.",
  );

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:#2563eb;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:800;">MeroTutor</h1>
        <p style="margin:4px 0 0;font-size:13px;opacity:.9;">Learn • Teach • Grow</p>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${safeTitle}</h2>
        <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
        ${bodyHtml}
        ${safeUrl && safeAction ? `
        <p style="margin:20px 0 24px;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;border-radius:10px;">
            ${safeAction}
          </a>
        </p>
        <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#64748b;word-break:break-all;">
          If the button does not work, copy and paste this link into your browser:<br />${safeUrl}
        </p>` : ""}
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
        <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">
          ${safeFooter}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildResetEmailHtml({ name, resetUrl, expiresMinutes }) {
  return renderEmailLayout({
    title: "Reset your password",
    name,
    bodyHtml: `
      <p style="margin:0 0 16px;line-height:1.6;color:#334155;">
        We received a request to reset your MeroTutor password. Click the button below to choose a new password.
      </p>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#475569;">
        This link expires in <strong>${Number(expiresMinutes)} minutes</strong> and can only be used once.
      </p>`,
    actionLabel: "Reset Password",
    actionUrl: resetUrl,
    footerNote: "If you did not request a password reset, you can safely ignore this email—your password will remain unchanged.",
  });
}

function buildNotificationEmail({ name, title, lines = [], actionLabel, actionUrl, footerNote }) {
  const safeLines = lines.filter(Boolean).map((l) => String(l));
  const bodyHtml = safeLines
    .map((l) => `<p style="margin:0 0 12px;line-height:1.6;color:#334155;">${escapeHtml(l)}</p>`)
    .join("\n");
  const textParts = [`Hi ${name || "there"},`, "", ...safeLines];
  if (actionUrl) textParts.push("", `${actionLabel || "Open MeroTutor"}: ${actionUrl}`);
  if (footerNote) textParts.push("", footerNote);
  return {
    html: renderEmailLayout({ title, name, bodyHtml, actionLabel, actionUrl, footerNote }),
    text: textParts.join("\n"),
  };
}

function createMailer(config) {
  const { smtp } = config;
  const transport = smtp?.host
    ? nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        family: 4,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.pass } } : {}),
      })
    : nodemailer.createTransport({ jsonTransport: true });

  async function sendWithRetry(mail, attempts = 2) {
    const cleanTo = stripHeaderBreaks(mail.to).toLowerCase();
    if (!EMAIL_RE.test(cleanTo)) {
      const err = new Error("Invalid recipient email address.");
      err.code = "INVALID_EMAIL";
      throw err;
    }
    const payload = {
      from: smtp?.from || "MeroTutor <no-reply@merotutor.local>",
      to: cleanTo,
      subject: stripHeaderBreaks(mail.subject),
      text: mail.text,
      html: mail.html,
    };
    let lastErr;
    for (let i = 0; i < attempts; i++) {
      try {
        return await transport.sendMail(payload);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }

  return {
    async sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes }) {
      return sendWithRetry({
        to,
        subject: "Reset your MeroTutor password",
        text: `Hi ${name || "there"},\n\nReset your MeroTutor password using this link (valid for ${expiresMinutes} minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
        html: buildResetEmailHtml({ name, resetUrl, expiresMinutes }),
      });
    },

    async sendNotificationEmail({ to, name, subject, title, lines, actionLabel, actionUrl, footerNote }) {
      const { html, text } = buildNotificationEmail({ name, title, lines, actionLabel, actionUrl, footerNote });
      return sendWithRetry({ to, subject, text, html });
    },
  };
}

module.exports = { createMailer, buildResetEmailHtml, buildNotificationEmail, renderEmailLayout };
