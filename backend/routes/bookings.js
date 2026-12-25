const express = require("express");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { DAYS, clean, toId, uniqBy } = require("../lib/utils");
const { asList } = require("../lib/mappers");
const { notifyUser, queueNotification } = require("../lib/notifications");

const bookingBase = (r) => ({
  id: r.id, subject: r.subject, mode: r.mode, preferredDays: asList(r.preferred_days),
  preferredTime: r.preferred_time || "", message: r.message || "", status: r.status, createdAt: r.created_at,
});

// Allowed status transitions: pending -> accepted|declined|cancelled; accepted -> completed.
const TRANSITIONS = {
  pending: {
    accept: { next: "accepted", actor: "teacher", message: "Booking accepted." },
    decline: { next: "declined", actor: "teacher", message: "Booking declined." },
    cancel: { next: "cancelled", actor: "student", message: "Booking cancelled." },
  },
  accepted: {
    complete: { next: "completed", actor: "teacher", message: "Booking marked as completed." },
  },
};

module.exports = ({ pool, config, mailer, auth }) => {
  const r = express.Router();
  r.use(auth);

  r.post("/", asyncHandler(async (req, res) => {
    const b = req.body;
    const teacherId = toId(b.teacherId), mode = clean(b.mode, 10);
    const subject = clean(b.subject, 100), time = clean(b.preferredTime, 50), message = clean(b.message, 1000);
    const days = Array.isArray(b.preferredDays) ? uniqBy(b.preferredDays.filter((d) => DAYS.includes(d))) : [];
    if (!teacherId || !subject) return res.status(400).json({ message: "Choose a tutor and a subject." });
    if (!["online", "offline"].includes(mode)) return res.status(400).json({ message: "Choose online or offline classes." });
    if (time && (!/\d/.test(time) || !/^[\d:\sAPMapmto\-–.]+$/.test(time))) {
      return res.status(400).json({ message: "Choose a valid time slot (for example, 5:00 PM - 6:00 PM)." });
    }

    const [rows] = await pool.execute("SELECT id, user_id, mode, full_name FROM teacher_applications WHERE id = ? AND status = 'approved'", [teacherId]);
    if (!rows.length) return res.status(404).json({ message: "Tutor not found." });
    const t = rows[0];
    if (t.user_id === req.user.id) return res.status(400).json({ message: "You cannot book yourself." });
    const [course] = await pool.execute("SELECT name FROM teacher_courses WHERE teacher_id = ? AND name = ?", [teacherId, subject]);
    if (!course.length) return res.status(400).json({ message: "This tutor does not teach that subject." });
    if (t.mode !== "both" && t.mode !== mode) return res.status(400).json({ message: `This tutor teaches ${t.mode} only.` });

    // Validate preferredDays against the tutor's configured availability.
    const [availRows] = await pool.execute("SELECT day FROM teacher_availability WHERE teacher_id = ?", [teacherId]);
    if (availRows.length && days.length) {
      const availSet = new Set(availRows.map((a) => a.day));
      const badDays = days.filter((d) => !availSet.has(d));
      if (badDays.length) {
        return res.status(400).json({ message: `This tutor is only available on: ${availRows.map((a) => a.day).join(", ")}.` });
      }
    }

    // Lock the student's row so simultaneous duplicate or conflicting requests serialize cleanly.
    const outcome = await withTransaction(pool, async (conn) => {
      await conn.execute("SELECT id FROM users WHERE id = ? FOR UPDATE", [req.user.id]);
      const [dup] = await conn.execute(
        "SELECT id FROM bookings WHERE student_id = ? AND teacher_id = ? AND subject = ? AND status = 'pending'",
        [req.user.id, teacherId, course[0].name]);
      if (dup.length) return { conflict: "You already have a pending request for this subject with this tutor." };

      if (days.length && time) {
        const [active] = await conn.execute(
          "SELECT id, preferred_days, preferred_time FROM bookings WHERE student_id = ? AND status IN ('pending', 'accepted')",
          [req.user.id]);
        const normTime = time.toLowerCase();
        const hasTimeConflict = active.some((existing) => {
          if ((existing.preferred_time || "").trim().toLowerCase() !== normTime) return false;
          const existingDays = asList(existing.preferred_days);
          return existingDays.some((d) => days.includes(d));
        });
        if (hasTimeConflict) {
          return { conflict: "You already have a pending or accepted booking at this day and time." };
        }
      }

      const [ins] = await conn.execute(
        "INSERT INTO bookings (student_id, teacher_id, subject, mode, preferred_days, preferred_time, message) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [req.user.id, teacherId, course[0].name, mode, JSON.stringify(days), time, message]);
      return { id: ins.insertId };
    });
    if (outcome.conflict) return res.status(409).json({ message: outcome.conflict });

    const scheduleLine = `Schedule: ${days.length ? days.join(", ") : "Flexible"}${time ? ` · ${time}` : ""}`;
    queueNotification(notifyUser({
      pool, mailer, config,
      userId: req.user.id,
      type: "booking_submitted",
      relatedId: outcome.id,
      subject: `Booking request sent: ${course[0].name}`,
      title: "Booking request submitted",
      lines: [
        `Your booking request to ${t.full_name} for ${course[0].name} (${mode}) has been submitted.`,
        scheduleLine,
        "Status: Pending. You will be notified once the tutor responds.",
      ],
      actionPath: "/profile",
      actionLabel: "View My Bookings",
    }));
    queueNotification(notifyUser({
      pool, mailer, config,
      userId: t.user_id,
      type: "booking_received",
      relatedId: outcome.id,
      subject: `New booking request: ${course[0].name}`,
      title: "New booking request received",
      lines: [
        `A student sent a booking request for ${course[0].name} (${mode}).`,
        scheduleLine,
        "Status: Pending. Open your dashboard to accept or decline.",
      ],
      actionPath: "/profile",
      actionLabel: "Review Request",
    }));

    res.json({
      id: outcome.id,
      status: "pending",
      message: `Booking request sent to ${t.full_name} for ${course[0].name} (${mode}). Track it on your profile.`,
    });
  }));

  r.get("/mine", asyncHandler(async (req, res) => {
    const [sent] = await pool.execute(
      `SELECT b.id, b.teacher_id, b.subject, b.mode, b.preferred_days, b.preferred_time, b.message, b.status, b.created_at,
              t.full_name AS t_name, t.mode AS t_mode, t.city AS t_city, t.rate AS t_rate,
              t.email AS t_email, t.phone AS t_phone, t.status AS t_status,
              rv.id AS review_id, rv.rating AS review_rating, rv.title AS review_title, rv.comment AS review_comment
       FROM bookings b
       JOIN teacher_applications t ON t.id = b.teacher_id
       LEFT JOIN reviews rv ON rv.booking_id = b.id
       WHERE b.student_id = ? ORDER BY b.created_at DESC, b.id DESC`, [req.user.id]);

    const [mine] = await pool.execute("SELECT id FROM teacher_applications WHERE user_id = ? AND status = 'approved'", [req.user.id]);
    let received = [];
    if (mine.length) {
      const [rows] = await pool.execute(
        `SELECT b.id, b.subject, b.mode, b.preferred_days, b.preferred_time, b.message, b.status, b.created_at,
                u.name AS s_name, u.email AS s_email, u.phone AS s_phone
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
        review: x.review_id ? { id: x.review_id, rating: x.review_rating, title: x.review_title || "", comment: x.review_comment } : null,
        teacher: {
          id: x.teacher_id, fullName: x.t_name, mode: x.t_mode, city: x.t_city || "",
          rate: x.t_rate ?? null, listed: x.t_status === "approved",
          ...(x.status === "accepted" || x.status === "completed" ? { email: x.t_email, phone: x.t_phone || "" } : {}),
        },
      })),
      received,
    });
  }));

  r.patch("/:id", asyncHandler(async (req, res) => {
    const id = toId(req.params.id), action = clean(req.body.action, 10);
    if (!id) return res.status(400).json({ message: "Invalid booking id." });
    if (!["accept", "decline", "cancel", "complete"].includes(action)) return res.status(400).json({ message: "Action must be accept, decline, cancel or complete." });

    const result = await withTransaction(pool, async (conn) => {
      const [rows] = await conn.execute(
        `SELECT b.id, b.student_id, b.subject, b.mode, b.preferred_days, b.preferred_time, b.status,
                t.user_id AS teacher_user_id, t.full_name AS teacher_name
         FROM bookings b JOIN teacher_applications t ON t.id = b.teacher_id WHERE b.id = ? FOR UPDATE`,
        [id]);
      if (!rows.length) return { status: 404, message: "Request not found." };
      const b = rows[0];

      const isStudent = b.student_id === req.user.id;
      const isTeacher = b.teacher_user_id === req.user.id;
      if (action === "cancel" && !isStudent) {
        return { status: 403, message: "Only the student can cancel a request." };
      }
      if (action !== "cancel" && !isTeacher) {
        return { status: 403, message: "Only the tutor can accept, decline or complete a request." };
      }

      const transition = TRANSITIONS[b.status]?.[action];
      if (!transition) {
        return { status: 409, message: `Cannot ${action} a booking that is already ${b.status}.` };
      }

      await conn.execute("UPDATE bookings SET status = ? WHERE id = ?", [transition.next, id]);
      return { status: 200, next: transition.next, message: transition.message, booking: b };
    });

    if (result.status !== 200) return res.status(result.status).json({ message: result.message });

    const b = result.booking;
    const days = asList(b.preferred_days);
    const scheduleLine = `Schedule: ${days.length ? days.join(", ") : "Flexible"}${b.preferred_time ? ` · ${b.preferred_time}` : ""}`;
    if (result.next === "accepted") {
      queueNotification(notifyUser({
        pool, mailer, config, userId: b.student_id, type: "booking_accepted", relatedId: id,
        subject: `Booking accepted: ${b.subject}`,
        title: "Your booking was accepted",
        lines: [
          `${b.teacher_name} accepted your ${b.subject} (${b.mode}) booking request.`,
          scheduleLine,
          "Status: Accepted. Open your dashboard to view your tutor's contact details.",
        ],
        actionPath: "/profile", actionLabel: "View Booking Details",
      }));
    } else if (result.next === "declined") {
      queueNotification(notifyUser({
        pool, mailer, config, userId: b.student_id, type: "booking_declined", relatedId: id,
        subject: `Booking declined: ${b.subject}`,
        title: "Your booking was declined",
        lines: [
          `${b.teacher_name} declined your ${b.subject} (${b.mode}) booking request.`,
          scheduleLine,
          "Status: Declined. You can browse other tutors or send a new request.",
        ],
        actionPath: "/tutors", actionLabel: "Find Another Tutor",
      }));
    } else if (result.next === "cancelled") {
      queueNotification(notifyUser({
        pool, mailer, config, userId: b.student_id, type: "booking_cancelled", relatedId: id,
        subject: `Booking cancelled: ${b.subject}`,
        title: "Booking cancelled",
        lines: [
          `Your ${b.subject} (${b.mode}) booking request with ${b.teacher_name} has been cancelled.`,
          scheduleLine,
          "Status: Cancelled.",
        ],
        actionPath: "/profile", actionLabel: "View My Bookings",
      }));
      queueNotification(notifyUser({
        pool, mailer, config, userId: b.teacher_user_id, type: "booking_cancelled_by_student", relatedId: id,
        subject: `Booking cancelled by student: ${b.subject}`,
        title: "Booking request cancelled",
        lines: [
          `A student cancelled their ${b.subject} (${b.mode}) booking request.`,
          scheduleLine,
          "Status: Cancelled.",
        ],
        actionPath: "/profile", actionLabel: "Open Dashboard",
      }));
    }

    res.json({ id, status: result.next, message: result.message });
  }));

  return r;
};
