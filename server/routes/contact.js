import express from 'express';
import { readDb, writeDb } from '../db.js';

const router = express.Router();

// POST /api/contact
router.post('/', (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'All contact form fields are required.' });
  }

  const db = readDb();
  const entry = {
    id: `msg-${Date.now()}`,
    name: name.trim(),
    email: email.trim(),
    subject: subject.trim(),
    message: message.trim(),
    created_at: new Date().toISOString()
  };

  db.messages.unshift(entry);
  writeDb(db);
  return res.status(201).json({ success: true, message: entry });
});

export default router;
