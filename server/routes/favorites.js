import express from 'express';
import { readDb, writeDb } from '../db.js';

const router = express.Router();

// GET /api/favorites?studentId=...
router.get('/', (req, res) => {
  const studentId = req.query.studentId;
  if (!studentId) return res.json([]);

  const db = readDb();
  return res.json(db.favorites[studentId] || []);
});

// POST /api/favorites/toggle
router.post('/toggle', (req, res) => {
  const { teacherId, studentId } = req.body || {};
  if (!studentId || !teacherId) {
    return res.status(400).json({ error: 'studentId and teacherId are required.' });
  }

  const db = readDb();
  const current = Array.isArray(db.favorites[studentId]) ? db.favorites[studentId] : [];
  const updated = current.includes(teacherId)
    ? current.filter(id => id !== teacherId)
    : [...current, teacherId];

  db.favorites[studentId] = updated;
  writeDb(db);
  return res.json(updated);
});

export default router;
