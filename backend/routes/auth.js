const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { EMAIL_RE, clean, validatePassword } = require("../lib/utils");
const { userOut } = require("../lib/mappers");

const FORGOT_MSG = "If an account with that email exists, a password reset link has been sent.";

module.exports = ({ pool, config, limiters, mailer, sign, setAuthCookies, clearAuthCookies }) => {
  const r = express.Router();

  r.post("/signup", limiters.signup, asyncHandler(async (req, res) => {
    const name = clean(req.body.name, 100), email = clean(req.body.email, 150).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const pwErr = validatePassword(password);
    if (!name || !EMAIL_RE.test(email))
      return res.status(400).json({ message: "Enter your name and a valid email address." });
    if (pwErr)
      return res.status(400).json({ message: pwErr });

    const [exists] = await pool.execute("SELECT id FROM users WHERE email = ?", [email]);
    if (exists.length) return res.status(409).json({ message: "This email is already registered." });

    const hash = await bcrypt.hash(password, 10);
    let insertId;
    try {
      [{ insertId }] = await pool.execute("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, hash]);
    } catch (e) {
      if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "This email is already registered." });
      throw e;
    }
    const [rows] = await pool.execute(
      "SELECT id, name, email, role, phone, city, bio, avatar_path, email_updates, class_reminders, token_version FROM users WHERE email = ?",
      [email],
    );
    const token = sign(insertId, rows[0].token_version);
    setAuthCookies(res, token);
    res.json({ token, user: userOut(rows[0]) });
  }));

  r.post("/signin", limiters.signin, asyncHandler(async (req, res) => {
    const email = clean(req.body.email, 150).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const [rows] = await pool.execute(
      "SELECT id, name, email, password, role, phone, city, bio, avatar_path, email_updates, class_reminders, token_version FROM users WHERE email = ?",
      [email],
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "Wrong email or password." });
    const token = sign(user.id, user.token_version);
    setAuthCookies(res, token);
    res.json({ token, user: userOut(user) });
  }));

  r.post("/signout", (_req, res) => {
    clearAuthCookies(res);
    res.json({ ok: true });
  });

  r.post("/forgot-password", limiters.forgotPassword, asyncHandler(async (req, res) => {
    const email = clean(req.body.email, 150).toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }

    const [rows] = await pool.execute("SELECT id, name, email FROM users WHERE email = ?", [email]);
    if (rows.length) {
      const user = rows[0];
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const ttl = config.resetTokenTtlMinutes || 20;

      await withTransaction(pool, async (conn) => {
        await conn.execute("UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL", [user.id]);
        await conn.execute(
          "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))",
          [user.id, tokenHash, ttl],
        );
      });

      const baseOrigin = config.frontendOrigins[0] || "http://localhost:5173";
      const resetUrl = `${baseOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`;
      try {
        await mailer.sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl, expiresMinutes: ttl });
      } catch (err) {
        // Log only safe error metadata; never expose reset tokens or email details to the caller.
        if (config.nodeEnv !== "test") {
          console.error("Password reset email failed:", err.code || err.message);
        }
      }
    }

    res.json({ message: FORGOT_MSG });
  }));

  r.post("/reset-password", limiters.resetPassword, asyncHandler(async (req, res) => {
    const rawToken = typeof req.body.token === "string" ? req.body.token.trim() : "";
    const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";
    if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
      return res.status(400).json({ message: "This reset link is invalid or has expired." });
    }
    const pwErr = validatePassword(newPassword);
    if (pwErr) return res.status(400).json({ message: pwErr });

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const hash = await bcrypt.hash(newPassword, 10);

    const outcome = await withTransaction(pool, async (conn) => {
      const [rows] = await conn.execute(
        "SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ? FOR UPDATE",
        [tokenHash],
      );
      if (!rows.length) return { status: 400, message: "This reset link is invalid or has expired." };
      const rec = rows[0];
      if (rec.used_at) return { status: 400, message: "This reset link has already been used." };
      if (new Date(rec.expires_at).getTime() <= Date.now()) {
        return { status: 400, message: "This reset link has expired. Please request a new one." };
      }

      await conn.execute("UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?", [hash, rec.user_id]);
      await conn.execute("UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL", [rec.user_id]);
      return { status: 200 };
    });

    if (outcome.status !== 200) return res.status(outcome.status).json({ message: outcome.message });
    clearAuthCookies(res);
    res.json({ message: "Your password has been reset. You can now sign in with your new password." });
  }));

  return r;
};
