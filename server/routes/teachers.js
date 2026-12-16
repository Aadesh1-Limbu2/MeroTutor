import express from 'express';
import { readDb, writeDb, createNotificationEntry } from '../db.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/teachers
router.get('/', (req, res) => {
  const { search = '', category = 'all', maxFee, mode } = req.query;
  const statusParam = req.query.status;
  // If status is explicitly 'all' or empty string, do not filter by status. Default to 'approved'.
  const statusFilter =
    statusParam === undefined ? 'approved' : statusParam === 'all' || statusParam === '' ? null : statusParam;

  const db = readDb();
  const filtered = db.teachers.filter(t => {
    if (statusFilter && t.approval_status !== statusFilter) return false;

    if (category && category !== 'all') {
      const catMatch =
        t.category === category ||
        (Array.isArray(t.subjects) &&
          t.subjects.some(s => s.toLowerCase().includes(category.toLowerCase())));
      if (!catMatch) return false;
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const textMatch =
        (t.name || '').toLowerCase().includes(q) ||
        (t.subject || '').toLowerCase().includes(q) ||
        (t.title || '').toLowerCase().includes(q) ||
        (t.location || '').toLowerCase().includes(q) ||
        (Array.isArray(t.subjects) && t.subjects.some(s => s.toLowerCase().includes(q)));
      if (!textMatch) return false;
    }

    if (maxFee && Number(t.hourly_rate) > Number(maxFee)) return false;

    if (mode && mode !== 'all' && t.teaching_mode !== 'both' && t.teaching_mode !== mode) {
      return false;
    }

    return true;
  });

  res.json(filtered);
});

// GET /api/teachers/:id
router.get('/:id', (req, res) => {
  const db = readDb();
  const teacher = db.teachers.find(t => t.id === req.params.id);
  if (!teacher) {
    return res.status(404).json({ error: 'Teacher not found.' });
  }
  return res.json(teacher);
});

// POST /api/teachers
router.post('/', optionalAuth, (req, res) => {
  const teacherData = req.body || {};
  if (!teacherData.name || !teacherData.subject || !teacherData.qualification || !teacherData.bio) {
    return res.status(400).json({ error: 'Missing required teacher application fields.' });
  }

  const db = readDb();
  const subjectLower = (teacherData.subject || '').toLowerCase();
  const category = subjectLower.includes('math')
    ? 'math'
    : subjectLower.includes('science')
    ? 'science'
    : subjectLower.includes('code') || subjectLower.includes('python') || subjectLower.includes('it')
    ? 'coding'
    : subjectLower.includes('football')
    ? 'football'
    : 'other';

  const newTeacher = {
    id: `t-${Date.now()}`,
    user_id: teacherData.user_id || req.auth?.id || null,
    name: teacherData.name.trim(),
    email: teacherData.email || req.auth?.email || '',
    phone: teacherData.phone || '',
    avatar: null,
    title: teacherData.title || `${teacherData.subject} Instructor`,
    subject: teacherData.subject,
    subjects:
      Array.isArray(teacherData.subjects) && teacherData.subjects.length
        ? teacherData.subjects
        : [teacherData.subject],
    category,
    badge: `🎓 ${teacherData.subject} Instructor`,
    qualification: teacherData.qualification,
    experience_years: Number(teacherData.experience_years) || 1,
    hourly_rate: Number(teacherData.hourly_rate) || 600,
    rating: 5.0,
    total_reviews: 0,
    location: teacherData.location || 'Kathmandu & Online',
    teaching_mode: teacherData.teaching_mode || 'both',
    approval_status: 'pending',
    is_verified: false,
    bio: teacherData.bio,
    languages: Array.isArray(teacherData.languages) && teacherData.languages.length
      ? teacherData.languages
      : ['Nepali', 'English'],
    availability: teacherData.availability || {
      monday: ['17:00 - 19:00'],
      wednesday: ['17:00 - 19:00'],
      saturday: ['10:00 - 14:00']
    },
    created_at: new Date().toISOString()
  };

  db.teachers.push(newTeacher);
  createNotificationEntry(db, {
    title: 'New Teacher Application',
    message: `${newTeacher.name} applied to teach ${newTeacher.subject}. Review application in Admin Dashboard.`,
    type: 'approval'
  });

  writeDb(db);
  return res.status(201).json(newTeacher);
});

// PATCH /api/teachers/:id/approval
router.patch('/:id/approval', (req, res) => {
  const { status, isVerified = false } = req.body || {};
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid approval status.' });
  }

  const db = readDb();
  const index = db.teachers.findIndex(t => t.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Teacher not found.' });
  }

  db.teachers[index].approval_status = status;
  if (status === 'approved') {
    db.teachers[index].is_verified = Boolean(isVerified);
  } else if (status === 'rejected') {
    db.teachers[index].is_verified = false;
  }
  db.teachers[index].updated_at = new Date().toISOString();

  createNotificationEntry(db, {
    title: status === 'approved' ? 'Application Approved! 🎉' : 'Application Update',
    message:
      status === 'approved'
        ? 'Congratulations! Your teacher profile is now active on MeroTutor.'
        : 'Your teacher application was declined. You may update your credentials.',
    type: 'approval'
  });

  writeDb(db);
  return res.json(db.teachers[index]);
});

export default router;
