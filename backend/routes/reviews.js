const express = require("express");
const { asyncHandler } = require("../middleware/errors");
const { withTransaction } = require("../db");
const { clean, toId, parsePaging, pageOut } = require("../lib/utils");

const MIN_COMMENT = 10;
const MAX_COMMENT = 1500;

function validateReviewInput(body) {
  const rating = Number(body.rating);
  const title = clean(body.title, 120);
  const comment = clean(body.comment, MAX_COMMENT);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Rating must be a whole number from 1 to 5." };
  }
  if (!comment || comment.length < MIN_COMMENT) {
    return { error: `Review must be at least ${MIN_COMMENT} characters.` };
  }
  return { rating, title, comment };
}

const publicReviewOut = (r) => ({
  id: r.id,
  bookingId: r.booking_id,
  teacherId: r.teacher_id,
  studentName: r.student_name ? r.student_name.split(/\s+/)[0] : "Student",
  rating: r.rating,
  title: r.title || "",
  comment: r.comment,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

module.exports = ({ pool, auth }) => {
  const r = express.Router();

  // Public reviews and rating summary for an approved teacher (published reviews only).
  r.get("/teacher/:teacherId", asyncHandler(async (req, res) => {
    const teacherId = toId(req.params.teacherId);
    if (!teacherId) return res.status(400).json({ message: "Invalid tutor id." });
    const paging = parsePaging(req.query, { defaultLimit: 10, maxLimit: 50 });
    if (paging.error) return res.status(400).json({ message: paging.error });

    const [agg] = await pool.execute(
      `SELECT COUNT(*) AS total,
              COALESCE(ROUND(AVG(rating), 2), 0) AS average_rating,
              SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS star_5,
              SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS star_4,
              SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS star_3,
              SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS star_2,
              SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS star_1
       FROM reviews
       WHERE teacher_id = ? AND status = 'published'`,
      [teacherId],
    );
    const s = agg[0];
    const total = Number(s.total) || 0;
    const [rows] = await pool.execute(
      `SELECT rv.id, rv.booking_id, rv.teacher_id, rv.rating, rv.title, rv.comment, rv.created_at, rv.updated_at,
              u.name AS student_name
       FROM reviews rv JOIN users u ON u.id = rv.student_id
       WHERE rv.teacher_id = ? AND rv.status = 'published'
       ORDER BY rv.created_at DESC, rv.id DESC
       LIMIT ${paging.limit} OFFSET ${paging.offset}`,
      [teacherId],
    );

    res.json({
      summary: {
        averageRating: total > 0 ? Number(s.average_rating) : 0,
        totalReviews: total,
        distribution: {
          5: Number(s.star_5) || 0,
          4: Number(s.star_4) || 0,
          3: Number(s.star_3) || 0,
          2: Number(s.star_2) || 0,
          1: Number(s.star_1) || 0,
        },
      },
      ...pageOut(rows.map(publicReviewOut), total, paging),
    });
  }));

  // Signed-in student's own reviews.
  r.get("/mine", auth, asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      `SELECT rv.id, rv.booking_id, rv.teacher_id, rv.rating, rv.title, rv.comment, rv.status, rv.created_at, rv.updated_at,
              t.full_name AS teacher_name
       FROM reviews rv JOIN teacher_applications t ON t.id = rv.teacher_id
       WHERE rv.student_id = ?
       ORDER BY rv.created_at DESC, rv.id DESC`,
      [req.user.id],
    );
    res.json(rows.map((rv) => ({
      id: rv.id,
      bookingId: rv.booking_id,
      teacherId: rv.teacher_id,
      teacherName: rv.teacher_name,
      rating: rv.rating,
      title: rv.title || "",
      comment: rv.comment,
      status: rv.status,
      createdAt: rv.created_at,
      updatedAt: rv.updated_at,
    })));
  }));

  // Submit a review for a completed booking owned by the signed-in student.
  r.post("/", auth, asyncHandler(async (req, res) => {
    const bookingId = toId(req.body.bookingId);
    if (!bookingId) return res.status(400).json({ message: "Choose a completed booking to review." });
    const validated = validateReviewInput(req.body);
    if (validated.error) return res.status(400).json({ message: validated.error });

    let outcome;
    try {
      outcome = await withTransaction(pool, async (conn) => {
        const [bRows] = await conn.execute(
          `SELECT b.id, b.student_id, b.teacher_id, b.status, t.user_id AS teacher_user_id
           FROM bookings b JOIN teacher_applications t ON t.id = b.teacher_id
           WHERE b.id = ? FOR UPDATE`,
          [bookingId],
        );
        if (!bRows.length) return { code: 404, message: "Booking not found." };
        const b = bRows[0];
        if (b.student_id !== req.user.id) return { code: 403, message: "You can only review your own bookings." };
        if (b.teacher_user_id === req.user.id) return { code: 400, message: "You cannot review yourself." };
        if (b.status !== "completed") return { code: 400, message: "You can only review a completed booking." };

        const [dup] = await conn.execute("SELECT id FROM reviews WHERE booking_id = ?", [bookingId]);
        if (dup.length) return { code: 409, message: "You have already reviewed this booking." };

        const [ins] = await conn.execute(
          "INSERT INTO reviews (booking_id, student_id, teacher_id, rating, title, comment) VALUES (?, ?, ?, ?, ?, ?)",
          [bookingId, req.user.id, b.teacher_id, validated.rating, validated.title, validated.comment],
        );
        return { code: 201, id: ins.insertId, teacherId: b.teacher_id };
      });
    } catch (e) {
      if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "You have already reviewed this booking." });
      throw e;
    }

    if (outcome.code !== 201) return res.status(outcome.code).json({ message: outcome.message });
    res.status(201).json({
      id: outcome.id,
      bookingId,
      teacherId: outcome.teacherId,
      rating: validated.rating,
      title: validated.title,
      comment: validated.comment,
      status: "published",
      message: "Thank you! Your review has been published.",
    });
  }));

  // Edit own review.
  r.put("/:id", auth, asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid review id." });
    const validated = validateReviewInput(req.body);
    if (validated.error) return res.status(400).json({ message: validated.error });

    const [rows] = await pool.execute("SELECT id, student_id FROM reviews WHERE id = ?", [id]);
    if (!rows.length) return res.status(404).json({ message: "Review not found." });
    if (rows[0].student_id !== req.user.id) return res.status(403).json({ message: "You can only edit your own reviews." });

    await pool.execute(
      "UPDATE reviews SET rating = ?, title = ?, comment = ? WHERE id = ?",
      [validated.rating, validated.title, validated.comment, id],
    );
    res.json({
      id,
      rating: validated.rating,
      title: validated.title,
      comment: validated.comment,
      message: "Review updated.",
    });
  }));

  return r;
};
