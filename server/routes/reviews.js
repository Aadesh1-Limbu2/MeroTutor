import express from 'express';
import { readDb, writeDb, createNotificationEntry } from '../db.js';

const router = express.Router();

// GET /api/reviews?teacherId=...
router.get('/', (req, res) => {
  const { teacherId } = req.query;
  const db = readDb();
  if (teacherId) {
    return res.json(db.reviews.filter(r => r.teacher_id === teacherId));
  }
  return res.json(db.reviews);
});

// POST /api/reviews
router.post('/', (req, res) => {
  const { teacher_id, student_name, student_avatar = null, rating, comment } = req.body || {};
  if (!teacher_id || !comment || !comment.trim()) {
    return res.status(400).json({ error: 'Teacher ID and comment are required.' });
  }

  const db = readDb();
  const newReview = {
    id: `r-${Date.now()}`,
    teacher_id,
    student_name: student_name || 'Verified Student',
    student_avatar: student_avatar || null,
    rating: Math.min(5, Math.max(1, Number(rating) || 5)),
    comment: comment.trim(),
    created_at: new Date().toISOString()
  };

  db.reviews.unshift(newReview);

  // Recalculate teacher rating
  const tIndex = db.teachers.findIndex(t => t.id === teacher_id);
  if (tIndex !== -1) {
    const teacherReviews = db.reviews.filter(r => r.teacher_id === teacher_id);
    const avg = teacherReviews.reduce((sum, r) => sum + r.rating, 0) / teacherReviews.length;
    db.teachers[tIndex].rating = Number(avg.toFixed(1));
    db.teachers[tIndex].total_reviews = teacherReviews.length;
  }

  createNotificationEntry(db, {
    title: 'New Review Posted',
    message: 'Thank you for reviewing your lesson! Your feedback was published.',
    type: 'review'
  });

  writeDb(db);
  return res.status(201).json(newReview);
});

export default router;
