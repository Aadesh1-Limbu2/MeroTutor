const express = require("express");
const fs = require("fs");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { clean, toId, parsePaging, pageOut } = require("../lib/utils");
const { teacherOut } = require("../lib/mappers");
const { attachLists } = require("../lib/teacherData");
const { safeResolve, mimeForFile } = require("../lib/uploads");

module.exports = ({ pool, config, auth, requireAdmin }) => {
  const r = express.Router();
  r.use(auth, requireAdmin);

  const withAccount = (t) => ({ ...teacherOut(t), accountName: t.account_name, accountEmail: t.account_email });

  r.get("/teachers", asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, { defaultLimit: 20, maxLimit: 100 });
    if (paging.error) return res.status(400).json({ message: paging.error });
    const status = clean(req.query.status, 10);
    const verification = clean(req.query.verification, 15);
    if (status && !["pending", "approved", "rejected"].includes(status)) return res.status(400).json({ message: "Invalid status." });
    if (verification && !["unsubmitted", "pending", "verified", "rejected"].includes(verification)) return res.status(400).json({ message: "Invalid verification status." });

    const clauses = [], params = [];
    if (status) { clauses.push("t.status = ?"); params.push(status); }
    if (verification) { clauses.push("t.verification_status = ?"); params.push(verification); }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM teacher_applications t ${where}`, params);
    const [rows] = await pool.execute(
      `SELECT t.*, u.name AS account_name, u.email AS account_email
       FROM teacher_applications t JOIN users u ON u.id = t.user_id ${where}
       ORDER BY FIELD(t.status, 'pending', 'approved', 'rejected'), t.created_at DESC, t.id DESC
       LIMIT ${paging.limit} OFFSET ${paging.offset}`, params);
    res.json(pageOut((await attachLists(pool, rows)).map(withAccount), total, paging));
  }));

  r.get("/teachers/:id/certificate", asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid application id." });
    const [rows] = await pool.execute("SELECT certificate_path, certificate_name FROM teacher_applications WHERE id = ?", [id]);
    if (!rows.length || !rows[0].certificate_path) return res.status(404).json({ message: "Certificate not found." });
    const full = safeResolve(config.uploadDir, "certificates", rows[0].certificate_path);
    if (!full || !fs.existsSync(full)) return res.status(404).json({ message: "Certificate file missing." });
    res.setHeader("Content-Type", mimeForFile(rows[0].certificate_path));
    res.setHeader("X-Content-Type-Options", "nosniff");
    const safeName = String(rows[0].certificate_name || "certificate").replace(/[^a-zA-Z0-9._-]/g, "_");
    res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
    return fs.createReadStream(full).pipe(res);
  }));

  r.patch("/teachers/:id/verification", asyncHandler(async (req, res) => {
    const id = toId(req.params.id), status = clean(req.body.status, 15);
    const reason = clean(req.body.reason, 500);
    if (!id) return res.status(400).json({ message: "Invalid application id." });
    if (!["verified", "rejected"].includes(status)) return res.status(400).json({ message: "Verification status must be verified or rejected." });

    const outcome = await withTransaction(pool, async (conn) => {
      const [rows] = await conn.execute("SELECT certificate_path FROM teacher_applications WHERE id = ? FOR UPDATE", [id]);
      if (!rows.length) return { code: 404, message: "Application not found." };
      if (!rows[0].certificate_path) return { code: 400, message: "No certificate submitted for this teacher." };
      await conn.execute(
        `UPDATE teacher_applications
         SET verification_status = ?, verification_reason = ?, verified_by = ?, verified_at = NOW()
         WHERE id = ?`,
        [status, status === "rejected" && reason ? reason : null, req.user.id, id],
      );
      return { code: 200 };
    });
    if (outcome.code !== 200) return res.status(outcome.code).json({ message: outcome.message });

    const [out] = await pool.execute(
      `SELECT t.*, u.name AS account_name, u.email AS account_email
       FROM teacher_applications t JOIN users u ON u.id = t.user_id WHERE t.id = ?`, [id]);
    res.json(withAccount((await attachLists(pool, out))[0]));
  }));

  r.patch("/teachers/:id/status", asyncHandler(async (req, res) => {
    const id = toId(req.params.id), status = clean(req.body.status, 10);
    const reason = clean(req.body.reason, 500);
    if (!id) return res.status(400).json({ message: "Invalid application id." });
    if (!["approved", "rejected"].includes(status)) return res.status(400).json({ message: "Status must be approved or rejected." });

    const found = await withTransaction(pool, async (conn) => {
      const [rows] = await conn.execute("SELECT user_id FROM teacher_applications WHERE id = ? FOR UPDATE", [id]);
      if (!rows.length) return false;
      // the reason is only kept for rejections; approving clears any earlier reason
      await conn.execute("UPDATE teacher_applications SET status = ?, rejection_reason = ? WHERE id = ?",
        [status, status === "rejected" && reason ? reason : null, id]);
      // keep users.role in step (admins are never downgraded)
      if (status === "approved") await conn.execute("UPDATE users SET role = 'teacher' WHERE id = ? AND role = 'student'", [rows[0].user_id]);
      else await conn.execute("UPDATE users SET role = 'student' WHERE id = ? AND role = 'teacher'", [rows[0].user_id]);
      return true;
    });
    if (!found) return res.status(404).json({ message: "Application not found." });

    const [out] = await pool.execute(
      `SELECT t.*, u.name AS account_name, u.email AS account_email
       FROM teacher_applications t JOIN users u ON u.id = t.user_id WHERE t.id = ?`, [id]);
    res.json(withAccount((await attachLists(pool, out))[0]));
  }));

  // Support inbox: messages sent from the Help page
  r.get("/support", asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, { defaultLimit: 20, maxLimit: 100 });
    if (paging.error) return res.status(400).json({ message: paging.error });
    const [[{ total }]] = await pool.execute("SELECT COUNT(*) AS total FROM support_messages");
    const [rows] = await pool.execute(
      `SELECT id, name, email, message, created_at FROM support_messages
       ORDER BY created_at DESC, id DESC LIMIT ${paging.limit} OFFSET ${paging.offset}`);
    res.json(pageOut(rows.map((m) => ({ id: m.id, name: m.name || "", email: m.email, message: m.message, createdAt: m.created_at })), total, paging));
  }));

  return r;
};
