# Merotutor

React (Vite) frontend + Node/Express API + MySQL (plain SQL, no ORM).

## First-time setup
1. Start MySQL in XAMPP.
2. Backend:
   ```
   cd backend
   npm install
   npm run db:setup      # creates/upgrades the database AND creates backend/.env with a random JWT_SECRET
   npm start             # http://localhost:5000
   ```
3. Frontend (second terminal):
   ```
   cd frontend
   npm install
   npm run dev           # http://localhost:5173
   ```

## Updating from an older version
Run `npm install` in both folders, then `npm run db:setup` in `backend` (keeps all data; adds new columns,
moves courses and days into their own tables, adds a strong `JWT_SECRET` to `.env` if it is missing).
Everyone is signed out once after this update.

## Settings in backend/.env  (see .env.example)
| Name | Meaning |
|---|---|
| `JWT_SECRET` | **Required**, 32+ random characters. The server will not start without it. `npm run gen-secret` creates one. |
| `FRONTEND_URL` | Website address allowed to call the API from a browser (default `http://localhost:5173`). **Required in production.** |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| `RATE_LIMIT_*` | Optional: attempts allowed per 15 minutes for sign in (10), sign up (10) and support (5) |
| `TRUST_PROXY` | Set to `1` when the API runs behind a reverse proxy |

## Make yourself an admin
1. Sign up on the website. 2. `cd backend` then `npm run make-admin -- your@email.com` 3. Sign out and sign in. An **Admin** link appears.
Admins approve or reject teacher applications (with an optional reason) and read the support inbox.

## Scripts
| Where | Command | What it does |
|---|---|---|
| backend | `npm test` | API integration tests (needs MySQL running; uses temporary `merotutor_test_*` databases, never your real data) |
| backend | `npm run lint` | ESLint |
| frontend | `npm test` | Component tests (Vitest) |
| frontend | `npm run lint` / `npm run build` | ESLint / production build |

## Backend layout
```
backend/
  server.js        start-up (checks .env and the database)
  app.js           builds the Express app (also used by the tests)
  config.js        reads and validates .env
  db.js            connection pool, transactions, schema check
  middleware/      auth (token + token_version), rate limits, error handling
  routes/          auth, me, teachers, bookings, admin, support
  lib/             helpers, response mappers, teacher data (courses/days tables)
  db/setup.js      create + upgrade the database
  test/            integration tests
```

## How the pieces fit
- Teacher applies -> status `pending` -> admin approves at `/admin` -> teacher appears in Find Tutors and gets the `teacher` role.
- Approved teachers can change rate, days, city, phone, mode and languages instantly. Changing name, qualification,
  experience, courses or bio sends the profile back for admin review (hidden until approved again).
- Students send a request from a tutor page; the tutor accepts or declines; the student can cancel while pending.
- Changing your password signs out every other device.
