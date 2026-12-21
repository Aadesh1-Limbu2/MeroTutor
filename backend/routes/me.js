const express = require("express");
const bcrypt = require("bcryptjs");
const { asyncHandler } = require("../middleware/errors");
const { clean, validatePassword } = require("../lib/utils");
const { userOut } = require("../lib/mappers");

const USER_COLS = "id, name, email, role, phone, city, bio, email_updates, class_reminders";

module.exports = ({ pool, auth, sign, setAuthCookies }) => {
  const r = express.Router();
  r.use(auth);

  r.get("/", asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: "User not found." });
    res.json(userOut(rows[0]));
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
    res.json({ message: "Password changed. Other devices were signed out.", token });
  }));

  return r;
};
