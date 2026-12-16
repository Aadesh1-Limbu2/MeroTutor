import express from 'express';
import { readDb, writeDb, createNotificationEntry } from '../db.js';

const router = express.Router();

// GET /api/notifications
router.get('/', (_req, res) => {
  const db = readDb();
  res.json(db.notifications);
});

// POST /api/notifications
router.post('/', (req, res) => {
  const { title, message, type } = req.body || {};
  if (!title || !message) {
    return res.status(400).json({ error: 'title and message are required.' });
  }
  const db = readDb();
  const created = createNotificationEntry(db, { title, message, type });
  writeDb(db);
  return res.status(201).json(created);
});

// PATCH /api/notifications/read-all
router.patch('/read-all', (_req, res) => {
  const db = readDb();
  db.notifications = db.notifications.map(n => ({ ...n, is_read: true }));
  writeDb(db);
  res.json(db.notifications);
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', (req, res) => {
  const db = readDb();
  db.notifications = db.notifications.map(n =>
    n.id === req.params.id ? { ...n, is_read: true } : n
  );
  writeDb(db);
  res.json(db.notifications);
});

export default router;
