const express = require("express");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { DAYS, clean, toId, uniqBy } = require("../lib/utils");
const { asList } = require("../lib/mappers");

const bookingBase = (r) => ({
  id: r.id, subject: r.subject, mode: r.mode, preferredDays: asList(r.preferred_days),
  preferredTime: r.preferred_time || "", message: r.message || "", status: r.status, createdAt: r.created_at,
});

module.exports = ({ pool, auth }) => {
  const r = express.Router();
  r.use(auth);

  r.post("/", asyncHandler(async (req, res) => {
    const b = req.body;
    const teacherId = toId(b.teacherId), mode = clean(b.mode, 10);
    const subject = clean(b.subject, 100), time = clean(b.preferredTime, 50), message = clean(b.message, 1000);
    const days = Array.isArray(b.preferredDays) ? uniqBy(b.preferredDays.filter((d) => DAYS.includes(d))) : [];
    if (!teacherId || !subject) return res.status(400).json({ message: "Choose a tutor and a subject." });
    if (!["online", "offline"].includes(mode)) return res.status(400).json({ message: "Choose online or offline classes." });

    const [rows] = await pool.execute("SELECT id, user_id, mode FROM teacher_applications WHERE id = ? AND status = 'approved'", [teacherId]);
    if (!rows.length) return res.status(404).json({ message: "Tutor not found." });
    const t = rows[0];
    if (t.user_id === req.user.id) return res.status(400).json({ message: "You cannot book yourself." });
    const [course] = await pool.execute("SELECT name FROM teacher_courses WHERE teacher_id = ? AND name = ?", [teacherId, subject]);
    if (!course.length) return res.status(400).json({ message: "This tutor does not teach that subject." });
    if (t.mode !== "both" && t.mode !== mode) return res.status(400).json({ message: `This tutor teaches ${t.mode} only.` });

    // One open request per (student, tutor, subject). Locking the student's row makes
    // two simultaneous requests wait for each other, so the duplicate check cannot be raced.
    const outcome = await withTransaction(pool, async (conn) => {
      await conn.execute("SELECT id FROM users WHERE id = ? FOR UPDATE", [req.user.id]);
      const [dup] = await conn.execute(
        "SELECT id FROM bookings WHERE student_id = ? AND teacher_id = ? AND subject = ? AND status = 'pending'",
        [req.user.id, teacherId, course[0].name]);
      if (dup.length) return { duplicate: true };
      const [ins] = await conn.execute(
        "INSERT INTO bookings (student_id, teacher_id, subject, mode, preferred_days, preferred_time, message) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [req.user.id, teacherId, course[0].name, mode, JSON.stringify(days), time, message]);
      return { id: ins.insertId };
    });
    if (outcome.duplicate) return res.status(409).json({ message: "You already have a pending request for this subject with this tutor." });
    res.json({ id: outcome.id, status: "pending", message: "Request sent. The tutor will accept or decline it." });
  }));

  r.get("/mine", asyncHandler(async (req, res) => {
    const [sent] = await pool.execute(
      `SELECT b.*, t.full_name AS t_name, t.mode AS t_mode, t.city AS t_city, t.rate AS t_rate,
              t.email AS t_email, t.phone AS t_phone, t.status AS t_status
       FROM bookings b JOIN teacher_applications t ON t.id = b.teacher_id
       WHERE b.student_id = ? ORDER BY b.created_at DESC, b.id DESC`, [req.user.id]);

    const [mine] = await pool.execute("SELECT id FROM teacher_applications WHERE user_id = ? AND status = 'approved'", [req.user.id]);
    let received = [];
    if (mine.length) {
      const [rows] = await pool.execute(
        `SELECT b.*, u.name AS s_name, u.email AS s_email, u.phone AS s_phone
         FROM bookings b JOIN users u ON u.id = b.student_id
         WHERE b.teacher_id = ? ORDER BY b.created_at DESC, b.id DESC`, [mine[0].id]);
      received = rows.map((x) => ({
        ...bookingBase(x),
        // student contact is shared while a request is open or accepted
        student: ["pending", "accepted"].includes(x.status)
          ? { name: x.s_name, email: x.s_email, phone: x.s_phone || "" } : { name: x.s_name },
      }));
    }
    res.json({
      isTeacher: mine.length > 0,
      sent: sent.map((x) => ({
        ...bookingBase(x),
        teacher: {
          id: x.teacher_id, fullName: x.t_name, mode: x.t_mode, city: x.t_city || "",
          rate: x.t_rate ?? null, listed: x.t_status === "approved",
          ...(x.status === "accepted" ? { email: x.t_email, phone: x.t_phone || "" } : {}),
        },
      })),
      received,
    });
  }));

  r.patch("/:id", asyncHandler(async (req, res) => {
    const id = toId(req.params.id), action = clean(req.body.action, 10);
    if (!id) return res.status(400).json({ message: "Invalid booking id." });
    if (!["accept", "decline", "cancel"].includes(action)) return res.status(400).json({ message: "Action must be accept, decline or cancel." });

    const [rows] = await pool.execute(
      "SELECT b.*, t.user_id AS teacher_user_id FROM bookings b JOIN teacher_applications t ON t.id = b.teacher_id WHERE b.id = ?", [id]);
    if (!rows.length) return res.status(404).json({ message: "Request not found." });
    const b = rows[0];

    if (action === "cancel" && b.student_id !== req.user.id)
      return res.status(403).json({ message: "Only the student can cancel a request." });
    if (action !== "cancel" && b.teacher_user_id !== req.user.id)
      return res.status(403).json({ message: "Only the tutor can accept or decline a request." });
    if (b.status !== "pending") return res.status(409).json({ message: `This request is already ${b.status}.` });

    const status = { accept: "accepted", decline: "declined", cancel: "cancelled" }[action];
    const [upd] = await pool.execute("UPDATE bookings SET status = ? WHERE id = ? AND status = 'pending'", [status, id]);
    if (!upd.affectedRows) return res.status(409).json({ message: "This request was just changed. Refresh and try again." });
    res.json({ id, status });
  }));

  return r;
};
