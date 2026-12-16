import express from 'express';
import bcrypt from 'bcryptjs';
import { readDb, writeDb } from '../db.js';
import { signToken, sanitizeUser, requireAuth } from '../middleware/auth.js';

const router = express.Router();

export const DEMO_USERS = {
  student: {
    id: 'usr-student-1',
    email: 'student@merotutor.com',
    fullName: 'Aayush Maharjan',
    role: 'student',
    avatar: null,
    phone: '+977 9841234567',
    address: 'Kathmandu, Nepal',
    provider: 'demo'
  },
  parent: {
    id: 'usr-parent-1',
    email: 'parent@merotutor.com',
    fullName: 'Ramesh Sharma',
    role: 'parent',
    avatar: null,
    phone: '+977 9851098765',
    address: 'Lalitpur, Nepal',
    provider: 'demo'
  },
  teacher: {
    id: 't-1',
    email: 'pooja.math@merotutor.com',
    fullName: 'Pooja Sharma',
    role: 'teacher',
    avatar: null,
    phone: '+977 9812345678',
    address: 'Kathmandu, Nepal',
    provider: 'demo'
  },
  admin: {
    id: 'usr-admin-1',
    email: 'admin@merotutor.com',
    fullName: 'Platform Admin',
    role: 'admin',
    avatar: null,
    phone: '+977 9801122334',
    address: 'Tinkune, Kathmandu, Nepal',
    provider: 'demo'
  }
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { email, password, fullName, role = 'student', phone, address } = req.body || {};

    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Email address is required.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const allowedRoles = ['student', 'parent', 'teacher'];
    const safeRole = allowedRoles.includes(role) ? role : 'student';

    const db = readDb();
    const existing = db.users.find(u => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = {
      id: `usr-${Date.now()}`,
      email: normalizedEmail,
      fullName: (fullName && fullName.trim()) || normalizedEmail.split('@')[0],
      role: safeRole,
      avatar: null,
      phone: phone || '+977 98XXXXXXXX',
      address: address || 'Nepal',
      provider: 'email',
      passwordHash,
      created_at: new Date().toISOString()
    };

    db.users.push(newUser);
    writeDb(db);

    const safeUser = sanitizeUser(newUser);
    const token = signToken(safeUser);

    return res.status(201).json({
      success: true,
      user: safeUser,
      token
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Server error during registration.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Email address is required.' });
    }
    if (!password) {
      return res.status(400).json({ error: 'Password is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const db = readDb();
    const existingUser = db.users.find(u => u.email.toLowerCase() === normalizedEmail);

    if (existingUser) {
      if (!existingUser.passwordHash) {
        return res.status(401).json({
          error: 'This account uses Google Sign-In. Please click "Continue with Google (Gmail)".'
        });
      }
      const isMatch = await bcrypt.compare(password, existingUser.passwordHash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const safeUser = sanitizeUser(existingUser);
      const token = signToken(safeUser);
      return res.json({ success: true, user: safeUser, token });
    }

    // Allow built-in demo personas when logging in with their demo emails
    const demoMatch = Object.values(DEMO_USERS).find(
      d => d.email.toLowerCase() === normalizedEmail
    );
    if (demoMatch) {
      const token = signToken(demoMatch);
      return res.json({ success: true, user: demoMatch, token });
    }

    return res.status(401).json({ error: 'No account found with this email. Please create an account first.' });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Server error during sign in.' });
  }
});

// POST /api/auth/google
router.post('/google', (req, res) => {
  try {
    const { email, username, preferredRole = 'student' } = req.body || {};

    const userEmail = (email && email.trim()) ? email.trim().toLowerCase() : 'learner.student@gmail.com';
    const emailPrefix = userEmail.split('@')[0];
    const finalName = (username && username.trim()) ? username.trim() : emailPrefix;
    const allowedRoles = ['student', 'parent', 'teacher'];
    const safeRole = allowedRoles.includes(preferredRole) ? preferredRole : 'student';

    const db = readDb();
    let userRecord = db.users.find(u => u.email.toLowerCase() === userEmail);

    if (userRecord) {
      // Update username/role if provided
      if (username && username.trim()) {
        userRecord.fullName = username.trim();
      }
      if (preferredRole && allowedRoles.includes(preferredRole)) {
        userRecord.role = safeRole;
      }
      userRecord.updated_at = new Date().toISOString();
    } else {
      userRecord = {
        id: `usr-g-${Date.now()}`,
        email: userEmail,
        fullName: finalName,
        role: safeRole,
        avatar: null,
        phone: '+977 9840000000',
        address: 'Kathmandu, Nepal',
        provider: 'google',
        created_at: new Date().toISOString()
      };
      db.users.push(userRecord);
    }

    writeDb(db);

    const safeUser = sanitizeUser(userRecord);
    const token = signToken(safeUser);
    return res.json({ success: true, user: safeUser, token });
  } catch (err) {
    console.error('Google auth error:', err);
    return res.status(500).json({ error: 'Server error during Google sign in.' });
  }
});

// POST /api/auth/demo-switch
router.post('/demo-switch', (req, res) => {
  const { role } = req.body || {};
  const demoUser = DEMO_USERS[role];
  if (!demoUser) {
    return res.status(400).json({ error: 'Invalid demo role.' });
  }
  const token = signToken(demoUser);
  return res.json({ success: true, user: demoUser, token });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const db = readDb();
  const found = db.users.find(u => u.id === req.auth.id);
  if (found) {
    return res.json({ user: sanitizeUser(found) });
  }
  const demoFound = Object.values(DEMO_USERS).find(d => d.id === req.auth.id);
  if (demoFound) {
    return res.json({ user: demoFound });
  }
  return res.status(404).json({ error: 'User not found.' });
});

export default router;
