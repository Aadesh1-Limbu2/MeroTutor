// Centralized, non-blocking notification dispatcher with preference checks and delivery logging.
const { clean } = require("./utils");

function frontendBase(config) {
  return (config?.frontendOrigins?.[0] || "http://localhost:5173").replace(/\/+$/, "");
}

async function logNotification(pool, { userId, type, relatedId, status, errorCode }) {
  try {
    await pool.execute(
      "INSERT INTO notification_logs (user_id, type, related_id, status, error_code, sent_at) VALUES (?, ?, ?, ?, ?, ?)",
      [userId || null, clean(type, 60), relatedId || null, status, errorCode ? clean(errorCode, 100) : null, status === "sent" ? new Date() : null],
    );
  } catch {
    // Logging must never break user-facing requests.
  }
}

async function notifyUser({
  pool,
  mailer,
  config,
  userId,
  type,
  relatedId = null,
  subject,
  title,
  lines = [],
  actionPath = "/profile",
  actionLabel = "Open Dashboard",
  footerNote,
  optional = true,
}) {
  if (!userId || !mailer?.sendNotificationEmail) return;
  try {
    const [rows] = await pool.execute("SELECT id, name, email, email_updates FROM users WHERE id = ?", [userId]);
    if (!rows.length) return;
    const u = rows[0];
    if (optional && !u.email_updates) {
      await logNotification(pool, { userId: u.id, type, relatedId, status: "skipped" });
      return;
    }
    const actionUrl = actionPath ? `${frontendBase(config)}${actionPath}` : undefined;
    await mailer.sendNotificationEmail({
      to: u.email,
      name: u.name,
      subject,
      title,
      lines,
      actionLabel,
      actionUrl,
      footerNote,
    });
    await logNotification(pool, { userId: u.id, type, relatedId, status: "sent" });
  } catch (err) {
    const code = err?.code || "SEND_FAILED";
    await logNotification(pool, { userId, type, relatedId, status: "failed", errorCode: code });
    if (config?.nodeEnv !== "test") {
      console.error(`Notification (${type}) failed:`, code);
    }
  }
}

async function notifyAdmins({ pool, mailer, config, type, relatedId = null, subject, title, lines = [], actionPath = "/admin", actionLabel = "Review in Admin" }) {
  try {
    const [admins] = await pool.execute("SELECT id FROM users WHERE role = 'admin'");
    await Promise.all(
      admins.map((a) =>
        notifyUser({ pool, mailer, config, userId: a.id, type, relatedId, subject, title, lines, actionPath, actionLabel, optional: true }),
      ),
    );
  } catch {
    // Ignore admin lookup failures for background notifications.
  }
}

// Fire-and-forget wrapper so DB operations are never blocked or rolled back by SMTP latency/errors.
function queueNotification(promise) {
  Promise.resolve(promise).catch(() => {});
}

module.exports = { notifyUser, notifyAdmins, queueNotification, logNotification };
