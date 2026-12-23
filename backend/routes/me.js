const express = require("express");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const { asyncHandler } = require("../middleware/errors");
const { clean, validatePassword } = require("../lib/utils");
const { userOut } = require("../lib/mappers");
const { notifyUser, queueNotification } = require("../lib/notifications");
const { PROFILE_IMAGE_MAX_BYTES, safeResolve, saveUpload, removeUpload, mimeForFile } = require("../lib/uploads");

const USER_COLS = "id, name, email, role, phone, city, bio, avatar_path, email_updates, class_reminders";
const PROFILE_SUBDIR = "profile-images";

module.exports = ({ pool, config, mailer, auth, sign, setAuthCookies }) => {
  const r = express.Router();
  const rawProfileImg = express.raw({ type: "*/*", limit: PROFILE_IMAGE_MAX_BYTES + 1024 });
  r.use(auth);

  r.get("/", asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: "User not found." });
    res.json(userOut(rows[0]));
  }));

  r.get("/avatar", asyncHandler(async (req, res) => {
    const [rows] = await pool.execute("SELECT avatar_path FROM users WHERE id = ?", [req.user.id]);
    if (!rows.length || !rows[0].avatar_path) return res.status(404).json({ message: "Profile image not found." });
    const full = safeResolve(config.uploadDir, PROFILE_SUBDIR, rows[0].avatar_path);
    if (!full || !fs.existsSync(full)) return res.status(404).json({ message: "Profile image not found." });
    res.setHeader("Content-Type", mimeForFile(rows[0].avatar_path));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=3600");
    return fs.createReadStream(full).pipe(res);
  }));

  r.post("/avatar", rawProfileImg, asyncHandler(async (req, res) => {
    const [found] = await pool.execute("SELECT avatar_path FROM users WHERE id = ?", [req.user.id]);
    if (!found.length) return res.status(404).json({ message: "User not found." });
    const saved = saveUpload(config.uploadDir, PROFILE_SUBDIR, req.body, { allowPdf: false, maxBytes: PROFILE_IMAGE_MAX_BYTES });
    if (saved.error) return res.status(400).json({ message: saved.error });

    await pool.execute("UPDATE users SET avatar_path = ? WHERE id = ?", [saved.filename, req.user.id]);
    if (found[0].avatar_path) removeUpload(config.uploadDir, PROFILE_SUBDIR, found[0].avatar_path);
    const [updated] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    const user = userOut(updated[0]);
    res.json({ avatarUrl: user.avatarUrl, user });
  }));

  r.delete("/avatar", asyncHandler(async (req, res) => {
    const [found] = await pool.execute("SELECT avatar_path FROM users WHERE id = ?", [req.user.id]);
    if (!found.length) return res.status(404).json({ message: "User not found." });
    await pool.execute("UPDATE users SET avatar_path = NULL WHERE id = ?", [req.user.id]);
    if (found[0].avatar_path) removeUpload(config.uploadDir, PROFILE_SUBDIR, found[0].avatar_path);
    const [updated] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    res.json({ avatarUrl: null, user: userOut(updated[0]) });
  }));

  r.put("/", asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: "User not found." });
    const cur = rows[0], b = req.body;
    const name = typeof b.name === "string" ? clean(b.name, 100) : cur.name;
    if (!name) return res.status(400).json({ message: "Name cannot be empty." });
    await pool.execute("UPDATE users SET name = ?, phone = ?, city = ?, bio = ? WHERE id = ?", [
      name,
      typeof b.phone === "string" ? clean(b.phone, 20) : cur.phone,
      typeof b.city === "string" ? clean(b.city, 100) : cur.city,
      typeof b.bio === "string" ? clean(b.bio, 2000) : cur.bio,
      req.user.id,
    ]);
    const [updated] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    res.json(userOut(updated[0]));
  }));

  // Notification preferences are saved on the account (they follow the user to every device).
  r.put("/preferences", asyncHandler(async (req, res) => {
    const { emailUpdates, classReminders } = req.body;
    if ((emailUpdates !== undefined && typeof emailUpdates !== "boolean") || (classReminders !== undefined && typeof classReminders !== "boolean"))
      return res.status(400).json({ message: "Preferences must be true or false." });
    let nextEmail = emailUpdates;
    let nextReminders = classReminders;
    if (nextEmail === undefined || nextReminders === undefined) {
      const [rows] = await pool.execute("SELECT email_updates, class_reminders FROM users WHERE id = ?", [req.user.id]);
      const cur = rows[0];
      nextEmail = nextEmail ?? !!cur.email_updates;
      nextReminders = nextReminders ?? !!cur.class_reminders;
    }
    await pool.execute("UPDATE users SET email_updates = ?, class_reminders = ? WHERE id = ?", [
      nextEmail ? 1 : 0, nextReminders ? 1 : 0, req.user.id,
    ]);
    const [updated] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    res.json(userOut(updated[0]));
  }));

  // Changing the password bumps token_version, which invalidates every other signed-in device.
  // A fresh token is returned so the current device stays signed in.
  r.put("/password", asyncHandler(async (req, res) => {
    const current = typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
    const next = typeof req.body.newPassword === "string" ? req.body.newPassword : "";
    if (!current || !next) return res.status(400).json({ message: "Enter your current and new password." });
    const pwErr = validatePassword(next);
    if (pwErr) return res.status(400).json({ message: pwErr });
    const [rows] = await pool.execute("SELECT password FROM users WHERE id = ?", [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: "User not found." });
    if (!(await bcrypt.compare(current, rows[0].password))) return res.status(400).json({ message: "Current password is incorrect." });
    if (current === next) return res.status(400).json({ message: "New password must be different from the current one." });
    await pool.execute("UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?", [await bcrypt.hash(next, 10), req.user.id]);
    const [v] = await pool.execute("SELECT token_version FROM users WHERE id = ?", [req.user.id]);
    const token = sign(req.user.id, v[0].token_version);
    setAuthCookies(res, token);
    queueNotification(notifyUser({
      pool, mailer, config, userId: req.user.id, type: "password_changed",
      subject: "Your MeroTutor password was changed",
      title: "Password changed successfully",
      lines: [
        "Your MeroTutor account password was just changed.",
        "For your security, all other signed-in devices have been signed out.",
        "If you did not make this change, please reset your password immediately.",
      ],
      actionPath: "/forgot-password",
      actionLabel: "Reset Password",
      footerNote: "This is a security notification and is always sent regardless of email update preferences.",
      optional: false,
    }));
    res.json({ message: "Password changed. Other devices were signed out.", token });
  }));

  return r;
};
