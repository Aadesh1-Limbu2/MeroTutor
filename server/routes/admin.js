import express from 'express';
import { readDb } from '../db.js';

const router = express.Router();

// GET /api/admin/stats
router.get('/stats', (_req, res) => {
  const db = readDb();
  const teachers = db.teachers;
  const bookings = db.bookings;
  const studentUsers = db.users.filter(u => u.role === 'student' || u.role === 'parent');

  const pendingTeachers = teachers.filter(t => t.approval_status === 'pending');
  const approvedTeachers = teachers.filter(t => t.approval_status === 'approved');
  const totalRevenue = bookings.reduce((sum, b) => sum + (Number(b.fee) || 0), 0);

  res.json({
    totalUsers: db.users.length,
    totalStudents: studentUsers.length,
    totalTeachers: teachers.length,
    approvedTeachers: approvedTeachers.length,
    pendingApplications: pendingTeachers.length,
    totalBookings: bookings.length,
    confirmedBookings: bookings.filter(b => b.status === 'confirmed').length,
    totalRevenue
  });
});

export default router;
