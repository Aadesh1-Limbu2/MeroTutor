const express = require("express");
const fs = require("fs");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { MODES, clean, toId, likeEsc, parsePaging, pageOut } = require("../lib/utils");
const { teacherOut, publicTeacher } = require("../lib/mappers");
const { attachLists, saveLists, parseTeacher, changedSensitiveFields } = require("../lib/teacherData");
const { AVATAR_MAX_BYTES, CERT_MAX_BYTES, safeResolve, saveUpload, removeUpload, mimeForFile } = require("../lib/uploads");
const { notifyUser, notifyAdmins, queueNotification } = require("../lib/notifications");

const EDU_FIELDS = new Set(["qualification", "institution", "fieldOfStudy", "graduationYear"]);

module.exports = ({ pool, config, mailer, auth, optionalAuth }) => {
  const r = express.Router();
  const rawAvatar = express.raw({ type: "*/*", limit: AVATAR_MAX_BYTES + 1024 });
  const rawCert = express.raw({ type: "*/*", limit: CERT_MAX_BYTES + 1024 });

  const streamUpload = (res, subDir, filename, downloadName) => {
    const full = safeResolve(config.uploadDir, subDir, filename);
    if (!full || !fs.existsSync(full)) return res.status(404).json({ message: "File not found." });
    res.setHeader("Content-Type", mimeForFile(filename));
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (downloadName) {
      const safeDownload = String(downloadName).replace(/[^a-zA-Z0-9._-]/g, "_");
      res.setHeader("Content-Disposition", `inline; filename="${safeDownload}"`);
    }
    return fs.createReadStream(full).pipe(res);
  };

  // ----- the signed-in user's own application -----
  r.post("/apply", auth, asyncHandler(async (req, res) => {
    const { data: d, error } = parseTeacher(req.body);
    if (error) return res.status(400).json({ message: error });
    let id;
    try {
      id = await withTransaction(pool, async (conn) => {
        const [exists] = await conn.execute("SELECT id FROM teacher_applications WHERE user_id = ? FOR UPDATE", [req.user.id]);
        if (exists.length) return null;
        const [ins] = await conn.execute(
          `INSERT INTO teacher_applications
           (user_id, full_name, email, phone, mode, city, qualification, institution, field_of_study, graduation_year, experience, rate, languages, bio, methodology)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [req.user.id, d.fullName, d.email, d.phone, d.mode, d.city, d.qualification, d.institution, d.fieldOfStudy, d.graduationYear, d.experience, d.rate, d.languages, d.bio, d.methodology]);
        await saveLists(conn, ins.insertId, d.courses, d.availability);
        return ins.insertId;
      });
    } catch (e) {
      if (e.code === "ER_DUP_ENTRY") id = null; else throw e;
    }
    if (!id) return res.status(409).json({ message: "You already applied. Check your profile for the status." });
    queueNotification(notifyUser({
      pool, mailer, config, userId: req.user.id, type: "teacher_application_submitted", relatedId: id,
      subject: "Teacher application submitted",
      title: "We received your teacher application",
      lines: [
        "Thank you for applying to teach on MeroTutor.",
        "Status: Pending review. An administrator will review your application and notify you once a decision is made.",
      ],
      actionPath: "/profile", actionLabel: "View Application Status",
    }));
    queueNotification(notifyAdmins({
      pool, mailer, config, type: "admin_new_teacher_application", relatedId: id,
      subject: `New teacher application: ${d.fullName}`,
      title: "New teacher application needs review",
      lines: [
        `${d.fullName} submitted a teacher application for: ${d.courses.join(", ")}.`,
        "Open the Admin dashboard to review and approve or reject it.",
      ],
    }));
    const [rows] = await pool.execute("SELECT * FROM teacher_applications WHERE id = ?", [id]);
    res.json(teacherOut((await attachLists(pool, rows))[0]));
  }));

  r.get("/mine", auth, asyncHandler(async (req, res) => {
    const [rows] = await pool.execute("SELECT * FROM teacher_applications WHERE user_id = ?", [req.user.id]);
    res.json(rows.length ? teacherOut((await attachLists(pool, rows))[0]) : null);
  }));

  // Policy: editing contact and logistics (phone, email, languages, mode, city, rate, days, methodology) is instant.
  // Editing identity/educational fields on an approved profile sends it back to "pending" for admin re-approval.
  // Editing verified educational fields resets verification_status back to "pending" (if a certificate exists) or "unsubmitted".
  r.put("/mine", auth, asyncHandler(async (req, res) => {
    const { data: d, error } = parseTeacher(req.body);
    if (error) return res.status(400).json({ message: error });

    const result = await withTransaction(pool, async (conn) => {
      const [found] = await conn.execute("SELECT * FROM teacher_applications WHERE user_id = ? FOR UPDATE", [req.user.id]);
      if (!found.length) return null;
      const [current] = await attachLists(conn, found);

      const changed = changedSensitiveFields(current, d);
      let status = current.status, reason = current.rejection_reason, requiresReview = false;
      if (current.status === "rejected") { status = "pending"; reason = null; }
      else if (current.status === "approved" && changed.length) { status = "pending"; reason = null; requiresReview = true; }

      const eduChanged = changed.some((f) => EDU_FIELDS.has(f));
      let vStatus = current.verification_status || "unsubmitted";
      let vReason = current.verification_reason || null;
      let vBy = current.verified_by || null;
      let vAt = current.verified_at || null;
      if (eduChanged && vStatus === "verified") {
        vStatus = current.certificate_path ? "pending" : "unsubmitted";
        vReason = null; vBy = null; vAt = null;
      }

      await conn.execute(
        `UPDATE teacher_applications SET full_name = ?, email = ?, phone = ?, mode = ?, city = ?, qualification = ?,
         institution = ?, field_of_study = ?, graduation_year = ?, experience = ?, rate = ?, languages = ?, bio = ?, methodology = ?,
         status = ?, rejection_reason = ?, verification_status = ?, verification_reason = ?, verified_by = ?, verified_at = ? WHERE id = ?`,
        [d.fullName, d.email, d.phone, d.mode, d.city, d.qualification, d.institution, d.fieldOfStudy, d.graduationYear,
         d.experience, d.rate, d.languages, d.bio, d.methodology, status, reason, vStatus, vReason, vBy, vAt, current.id]);
      await saveLists(conn, current.id, d.courses, d.availability);
      if (requiresReview) await conn.execute("UPDATE users SET role = 'student' WHERE id = ? AND role = 'teacher'", [req.user.id]);
      return { id: current.id, requiresReview, changed };
    });
    if (!result) return res.status(404).json({ message: "You have not applied to teach yet." });

    const [rows] = await pool.execute("SELECT * FROM teacher_applications WHERE id = ?", [result.id]);
    res.json({ ...teacherOut((await attachLists(pool, rows))[0]), requiresReview: result.requiresReview, changedFields: result.changed });
  }));

  // ----- profile picture & educational certificate uploads -----
  r.post("/mine/avatar", auth, rawAvatar, asyncHandler(async (req, res) => {
    const [found] = await pool.execute("SELECT id, avatar_path FROM teacher_applications WHERE user_id = ?", [req.user.id]);
    if (!found.length) return res.status(404).json({ message: "Apply to become a teacher before uploading a profile picture." });
    const saved = saveUpload(config.uploadDir, "avatars", req.body, { allowPdf: false, maxBytes: AVATAR_MAX_BYTES });
    if (saved.error) return res.status(400).json({ message: saved.error });

    await pool.execute("UPDATE teacher_applications SET avatar_path = ? WHERE id = ?", [saved.filename, found[0].id]);
    if (found[0].avatar_path) removeUpload(config.uploadDir, "avatars", found[0].avatar_path);
    res.json({ avatarUrl: `/api/teachers/${found[0].id}/avatar?v=${encodeURIComponent(saved.filename)}` });
  }));

  r.post("/mine/certificate", auth, rawCert, asyncHandler(async (req, res) => {
    const [found] = await pool.execute("SELECT id, certificate_path FROM teacher_applications WHERE user_id = ?", [req.user.id]);
    if (!found.length) return res.status(404).json({ message: "Apply to become a teacher before uploading a certificate." });
    const saved = saveUpload(config.uploadDir, "certificates", req.body, { allowPdf: true, maxBytes: CERT_MAX_BYTES });
    if (saved.error) return res.status(400).json({ message: saved.error });

    let originalName = "certificate";
    try { originalName = decodeURIComponent(req.headers["x-file-name"] || "certificate"); } catch { /* ignore */ }
    const certName = clean(originalName, 150) || "certificate";

    // Never auto-verify on upload; always set verification_status = 'pending'.
    await pool.execute(
      `UPDATE teacher_applications
       SET certificate_path = ?, certificate_name = ?, verification_status = 'pending', verification_reason = NULL, verified_by = NULL, verified_at = NULL
       WHERE id = ?`,
      [saved.filename, certName, found[0].id],
    );
    if (found[0].certificate_path) removeUpload(config.uploadDir, "certificates", found[0].certificate_path);

    queueNotification(notifyUser({
      pool, mailer, config, userId: req.user.id, type: "certificate_submitted", relatedId: found[0].id,
      subject: "Certificate submitted for verification",
      title: "Certificate received",
      lines: [
        "Your educational certificate has been securely submitted for verification.",
        "Status: Pending admin review. You will be notified once a decision is made.",
      ],
      actionPath: "/profile", actionLabel: "View Verification Status",
    }));

    const [rows] = await pool.execute("SELECT * FROM teacher_applications WHERE id = ?", [found[0].id]);
    res.json(teacherOut((await attachLists(pool, rows))[0]));
  }));

  r.get("/mine/certificate", auth, asyncHandler(async (req, res) => {
    const [rows] = await pool.execute("SELECT certificate_path, certificate_name FROM teacher_applications WHERE user_id = ?", [req.user.id]);
    if (!rows.length || !rows[0].certificate_path) return res.status(404).json({ message: "No certificate uploaded." });
    return streamUpload(res, "certificates", rows[0].certificate_path, rows[0].certificate_name);
  }));

  // ----- public tutor discovery (approved teachers only) -----
  r.get("/", asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, { defaultLimit: 12, maxLimit: 50 });
    if (paging.error) return res.status(400).json({ message: paging.error });

    const where = ["t.status = 'approved'"], params = [];
    const q = clean(req.query.q, 100), subject = clean(req.query.subject, 100);
    const city = clean(req.query.city, 100), mode = clean(req.query.mode, 10);
    const courseMatch = "EXISTS (SELECT 1 FROM teacher_courses c WHERE c.teacher_id = t.id AND (c.name LIKE ? OR c.name LIKE ?))";
    if (q) {
      const contains = `%${likeEsc(q)}%`;
      where.push(`(t.full_name LIKE ? OR t.bio LIKE ? OR ${courseMatch})`);
      params.push(contains, contains, `${likeEsc(q)}%`, `% ${likeEsc(q)}%`);
    }
    if (subject) { where.push(courseMatch); params.push(`${likeEsc(subject)}%`, `% ${likeEsc(subject)}%`); }
    if (city) { where.push("t.city LIKE ?"); params.push(`%${likeEsc(city)}%`); }
    if (mode) {
      if (!MODES.includes(mode)) return res.status(400).json({ message: "Mode must be online, offline or both." });
      if (mode === "both") where.push("t.mode = 'both'");
      else { where.push("t.mode IN (?, 'both')"); params.push(mode); }
    }
    if (req.query.maxRate !== undefined && req.query.maxRate !== "") {
      const max = Number(req.query.maxRate);
      if (!Number.isFinite(max) || max < 0) return res.status(400).json({ message: "Max rate must be a positive number." });
      where.push("t.rate IS NOT NULL AND t.rate <= ?"); params.push(max);
    }

    const clause = where.join(" AND ");
    const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM teacher_applications t WHERE ${clause}`, params);
    const [rows] = await pool.execute(
      `SELECT t.id, t.full_name, t.mode, t.city, t.qualification, t.institution, t.field_of_study, t.graduation_year,
              t.experience, t.rate, t.languages, t.bio, t.methodology, t.avatar_path, t.verification_status
       FROM teacher_applications t WHERE ${clause}
       ORDER BY t.created_at DESC, t.id DESC LIMIT ${paging.limit} OFFSET ${paging.offset}`, params);
    const items = (await attachLists(pool, rows)).map(publicTeacher);
    res.json(pageOut(items, total, paging));
  }));

  r.get("/:id/avatar", optionalAuth, asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid tutor id." });
    const [rows] = await pool.execute("SELECT user_id, status, avatar_path FROM teacher_applications WHERE id = ?", [id]);
    if (!rows.length || !rows[0].avatar_path) return res.status(404).json({ message: "Avatar not found." });
    const row = rows[0];
    const canView = row.status === "approved" || (req.user && (req.user.role === "admin" || req.user.id === row.user_id));
    if (!canView) return res.status(404).json({ message: "Avatar not found." });
    res.setHeader("Cache-Control", "public, max-age=3600");
    return streamUpload(res, "avatars", row.avatar_path);
  }));

  r.get("/:id", optionalAuth, asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid tutor id." });
    const [rows] = await pool.execute(
      `SELECT id, user_id, full_name, mode, city, qualification, institution, field_of_study, graduation_year,
              experience, rate, languages, bio, methodology, avatar_path, verification_status
       FROM teacher_applications WHERE id = ? AND status = 'approved'`, [id]);
    if (!rows.length) return res.status(404).json({ message: "Tutor not found." });
    const [t] = await attachLists(pool, rows);
    res.json({ ...publicTeacher(t), isOwn: !!req.userId && t.user_id === req.userId });
  }));

  return r;
};
