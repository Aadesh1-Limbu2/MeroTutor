const express = require("express");
const fs = require("fs");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { clean, toId, parsePaging, pageOut } = require("../lib/utils");
const { teacherOut } = require("../lib/mappers");
const { attachLists } = require("../lib/teacherData");
const { safeResolve, mimeForFile } = require("../lib/uploads");
const { notifyUser, queueNotification } = require("../lib/notifications");

module.exports = ({ pool, config, mailer, auth, requireAdmin }) => {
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
      const [rows] = await conn.execute("SELECT user_id, certificate_path FROM teacher_applications WHERE id = ? FOR UPDATE", [id]);
      if (!rows.length) return { code: 404, message: "Application not found." };
      if (!rows[0].certificate_path) return { code: 400, message: "No certificate submitted for this teacher." };
      await conn.execute(
        `UPDATE teacher_applications
         SET verification_status = ?, verification_reason = ?, verified_by = ?, verified_at = NOW()
         WHERE id = ?`,
        [status, status === "rejected" && reason ? reason : null, req.user.id, id],
      );
      return { code: 200, userId: rows[0].user_id };
    });
    if (outcome.code !== 200) return res.status(outcome.code).json({ message: outcome.message });

    queueNotification(notifyUser({
      pool, mailer, config, userId: outcome.userId,
      type: status === "verified" ? "certificate_verified" : "certificate_rejected",
      relatedId: id,
      subject: status === "verified" ? "Certificate verified!" : "Certificate verification update",
      title: status === "verified" ? "Your certificate is verified" : "Certificate verification rejected",
      lines: status === "verified"
        ? [
            "Congratulations! An administrator verified your educational certificate.",
            "A Verified badge is now shown on your public tutor profile.",
          ]
        : [
            "Your submitted certificate could not be verified at this time.",
            ...(reason ? [`Reason: ${reason}`] : []),
            "Please upload a clearer document from your profile to resubmit.",
          ],
      actionPath: "/profile",
      actionLabel: "View Verification Status",
    }));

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
    const record = (await attachLists(pool, out))[0];
    queueNotification(notifyUser({
      pool, mailer, config, userId: record.user_id,
      type: status === "approved" ? "teacher_application_approved" : "teacher_application_rejected",
      relatedId: id,
      subject: status === "approved" ? "Teacher application approved!" : "Teacher application update",
      title: status === "approved" ? "Welcome to MeroTutor as a teacher" : "Teacher application rejected",
      lines: status === "approved"
        ? [
            "Your teacher application has been approved by our admin team.",
            "Your profile is now live in Find Tutors and students can send you booking requests.",
          ]
        : [
            "Your teacher application was not approved at this time.",
            ...(reason ? [`Reason: ${reason}`] : []),
            "You can update your application from your profile and submit it for review again.",
          ],
      actionPath: "/profile",
      actionLabel: "View My Profile",
    }));
    res.json(withAccount(record));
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

  // Review moderation
  r.get("/reviews", asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, { defaultLimit: 20, maxLimit: 100 });
    if (paging.error) return res.status(400).json({ message: paging.error });
    const status = clean(req.query.status, 15);
    if (status && !["published", "hidden"].includes(status)) return res.status(400).json({ message: "Invalid status." });

    const where = status ? "WHERE rv.status = ?" : "";
    const params = status ? [status] : [];
    const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM reviews rv ${where}`, params);
    const [rows] = await pool.execute(
      `SELECT rv.id, rv.booking_id, rv.rating, rv.title, rv.comment, rv.status, rv.created_at, rv.moderated_at,
              u.name AS student_name, t.full_name AS teacher_name, m.name AS moderator_name
       FROM reviews rv
       JOIN users u ON u.id = rv.student_id
       JOIN teacher_applications t ON t.id = rv.teacher_id
       LEFT JOIN users m ON m.id = rv.moderated_by
       ${where}
       ORDER BY rv.created_at DESC, rv.id DESC
       LIMIT ${paging.limit} OFFSET ${paging.offset}`,
      params,
    );
    res.json(pageOut(rows.map((rv) => ({
      id: rv.id,
      bookingId: rv.booking_id,
      rating: rv.rating,
      title: rv.title || "",
      comment: rv.comment,
      status: rv.status,
      studentName: rv.student_name,
      teacherName: rv.teacher_name,
      moderatorName: rv.moderator_name || "",
      moderatedAt: rv.moderated_at || null,
      createdAt: rv.created_at,
    })), total, paging));
  }));

  r.patch("/reviews/:id/status", asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    const status = clean(req.body.status, 15);
    if (!id) return res.status(400).json({ message: "Invalid review id." });
    if (!["published", "hidden"].includes(status)) return res.status(400).json({ message: "Status must be published or hidden." });

    const [upd] = await pool.execute(
      "UPDATE reviews SET status = ?, moderated_by = ?, moderated_at = NOW() WHERE id = ?",
      [status, req.user.id, id],
    );
    if (!upd.affectedRows) return res.status(404).json({ message: "Review not found." });
    res.json({ id, status });
  }));

  return r;
};
