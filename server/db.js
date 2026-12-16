import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_DIR = path.join(__dirname, 'data');
export const DB_PATH = path.join(DATA_DIR, 'db.json');

const DEFAULT_DB = {
  users: [],
  teachers: [],
  bookings: [],
  reviews: [],
  favorites: {}, // { [userId]: [teacherId, ...] }
  notifications: [
    {
      id: 'n-1',
      title: 'Welcome to MeroTutor',
      message: 'Find verified tutors and coaches across Nepal or register to teach.',
      type: 'system',
      is_read: false,
      created_at: new Date().toISOString()
    }
  ],
  messages: []
};

function ensureDbFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
  }
}

export function readDb() {
  ensureDbFile();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      favorites: parsed.favorites && typeof parsed.favorites === 'object' && !Array.isArray(parsed.favorites)
        ? parsed.favorites
        : {},
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : []
    };
  } catch (err) {
    console.error('Failed to read database file, using default structure:', err);
    return structuredClone(DEFAULT_DB);
  }
}

export function writeDb(data) {
  ensureDbFile();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

export function createNotificationEntry(db, { title, message, type = 'system', user_id = null }) {
  const newItem = {
    id: `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    user_id,
    title,
    message,
    type,
    is_read: false,
    created_at: new Date().toISOString()
  };
  db.notifications.unshift(newItem);
  return newItem;
}
