const express = require("express");
const bcrypt = require("bcryptjs");
const { asyncHandler } = require("../middleware/errors");
const { EMAIL_RE, clean, validatePassword } = require("../lib/utils");
const { userOut } = require("../lib/mappers");

module.exports = ({ pool, limiters, sign, setAuthCookies, clearAuthCookies }) => {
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
      "SELECT id, name, email, role, phone, city, bio, email_updates, class_reminders, token_version FROM users WHERE email = ?",
      [email],
    );
    // Note: insertId already returned above; select without password hash.
    const token = sign(insertId, rows[0].token_version);
    setAuthCookies(res, token);
    res.json({ token, user: userOut(rows[0]) });
  }));

  r.post("/signin", limiters.signin, asyncHandler(async (req, res) => {
    const email = clean(req.body.email, 150).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const [rows] = await pool.execute(
      "SELECT id, name, email, password, role, phone, city, bio, email_updates, class_reminders, token_version FROM users WHERE email = ?",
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

  return r;
};
