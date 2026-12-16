import express from 'express';
import { readDb, writeDb, createNotificationEntry } from '../db.js';

const router = express.Router();

// GET /api/bookings
router.get('/', (req, res) => {
  const { role, userId } = req.query;
  const db = readDb();
  const bookings = db.bookings;

  if (role === 'admin') {
    return res.json(bookings);
  }

  if (role === 'teacher') {
    if (!userId) return res.json([]);
    const matchingTeacherIds = new Set(
      db.teachers.filter(t => t.id === userId || t.user_id === userId).map(t => t.id)
    );
    matchingTeacherIds.add(userId);
    return res.json(bookings.filter(b => matchingTeacherIds.has(b.teacher_id)));
  }

  if (role === 'student' || role === 'parent') {
    if (!userId) return res.json([]);
    return res.json(bookings.filter(b => b.student_id === userId));
  }

  return res.json(
    userId ? bookings.filter(b => b.student_id === userId || b.teacher_id === userId) : []
  );
});

// POST /api/bookings
router.post('/', (req, res) => {
  const bookingData = req.body || {};
  if (!bookingData.teacher_id || !bookingData.booking_date || !bookingData.time_slot) {
    return res.status(400).json({ error: 'Teacher, date, and time slot are required.' });
  }

  const db = readDb();
  const newBooking = {
    id: `b-${Date.now()}`,
    student_id: bookingData.student_id || '',
    student_name: bookingData.student_name || 'Student Learner',
    student_email: bookingData.student_email || '',
    teacher_id: bookingData.teacher_id,
    teacher_name: bookingData.teacher_name || 'Instructor',
    subject: bookingData.subject || 'Tutoring',
    lesson_mode: bookingData.lesson_mode || 'online',
    booking_date: bookingData.booking_date,
    time_slot: bookingData.time_slot,
    duration_minutes: Number(bookingData.duration_minutes) || 60,
    fee: Number(bookingData.fee) || 0,
    status: 'pending',
    student_notes: bookingData.student_notes || '',
    teacher_notes: '',
    created_at: new Date().toISOString()
  };

  db.bookings.unshift(newBooking);
  createNotificationEntry(db, {
    title: 'Booking Request Submitted',
    message: `Your booking request with ${newBooking.teacher_name} for ${newBooking.booking_date} is pending confirmation.`,
    type: 'booking'
  });

  writeDb(db);
  return res.status(201).json(newBooking);
});

// PATCH /api/bookings/:id/status
router.patch('/:id/status', (req, res) => {
  const { status, notes = '' } = req.body || {};
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid booking status.' });
  }

  const db = readDb();
  const index = db.bookings.findIndex(b => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  db.bookings[index].status = status;
  if (notes) {
    db.bookings[index].teacher_notes = notes;
  }
  db.bookings[index].updated_at = new Date().toISOString();

  createNotificationEntry(db, {
    title: `Booking ${status.toUpperCase()}`,
    message: `Your lesson with ${db.bookings[index].teacher_name} is now ${status}.`,
    type: 'booking'
  });

  writeDb(db);
  return res.json(db.bookings[index]);
});

export default router;
