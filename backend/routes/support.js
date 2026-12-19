const express = require("express");
const { asyncHandler } = require("../middleware/errors");
const { EMAIL_RE, clean } = require("../lib/utils");

module.exports = ({ pool, limiters }) => {
  const r = express.Router();
  r.post("/", limiters.support, asyncHandler(async (req, res) => {
    const name = clean(req.body.name, 100), email = clean(req.body.email, 150), message = clean(req.body.message, 2000);
    if (!EMAIL_RE.test(email) || !message) return res.status(400).json({ message: "Add a valid email and a message." });
    await pool.execute("INSERT INTO support_messages (name, email, message) VALUES (?, ?, ?)", [name, email, message]);
    res.json({ message: "Message sent. We'll reply by email." });
  }));
  return r;
};
