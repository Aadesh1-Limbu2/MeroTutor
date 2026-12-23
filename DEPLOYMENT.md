# MeroTutor – Deployment Guide

This guide walks through running **MeroTutor** locally and deploying it to production.

- **Frontend:** React + Vite (`frontend/`) — e.g. Vercel
- **Backend:** Node.js + Express (`backend/`) — e.g. Railway or Render
- **Database:** MySQL / MariaDB

---

## 1. Prerequisites

- Node.js 18+ (LTS recommended) and `npm`
- MySQL 8+ or MariaDB 10.4+ (local: XAMPP MySQL; production: Railway MySQL, Aiven, or TiDB Cloud)
- A Gmail App Password or SMTP provider (Brevo, Resend, SendGrid, etc.) for password reset and notification emails

---

## 2. Local Development Setup

### A. Database (XAMPP)
1. Open **XAMPP Control Panel** and start **MySQL**.
2. In `backend/`:
   ```bash
   cp .env.example .env
   npm install
   npm run gen-secret
   npm run db:setup
   ```
   `npm run db:setup` creates the `merotutor` database, all tables, and indexes safely without deleting existing data.

### B. Backend
From `backend/`:
```bash
npm run dev
```
The API runs on `http://localhost:5000`. Check `http://localhost:5000/api/health` — it should return `{"ok":true}`.

### C. Frontend
From `frontend/`:
```bash
npm install
npm run dev
```
Open `http://localhost:5173`. Vite automatically proxies `/api` to `http://localhost:5000`.

### D. Create an Admin Account
Sign up normally on the website, then run from `backend/`:
```bash
npm run make-admin -- your-email@example.com
```

---

## 3. Environment Variables

### Backend (`backend/.env` locally, or hosting dashboard in production)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port (default `5000`; set automatically by Railway/Render) |
| `NODE_ENV` | Prod | Set to `production` in production (enables `Secure; SameSite=None` cookies) |
| `JWT_SECRET` | **Yes** | 32+ random characters (`npm run gen-secret` generates one) |
| `JWT_EXPIRES_IN` | No | JWT lifetime (default `7d`) |
| `FRONTEND_URL` | **Yes** (prod) | Allowed browser origin(s), comma-separated, no trailing slash (e.g. `https://mero-tutor-gilt.vercel.app`) |
| `TRUST_PROXY` | Prod | Set to `1` behind Railway/Render/Nginx so rate limits see real client IPs |
| `DB_HOST` | **Yes** | MySQL host |
| `DB_PORT` | No | MySQL port (default `3306`) |
| `DB_USER` | **Yes** | MySQL user |
| `DB_PASSWORD` | **Yes** | MySQL password |
| `DB_NAME` | **Yes** | MySQL database name (e.g. `merotutor` or `railway`) |
| `UPLOAD_DIR` | No | Directory for uploaded avatars and certificates (default `backend/uploads`) |
| `RESET_TOKEN_TTL_MIN` | No | Password reset link expiry in minutes (default `20`, range `5–60`) |
| `SMTP_HOST` | Email | SMTP server host (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | Email | SMTP port (e.g. `587`) |
| `SMTP_SECURE` | Email | `false` for port 587 STARTTLS, `true` for port 465 |
| `SMTP_USER` | Email | SMTP username (Gmail address for Gmail) |
| `SMTP_PASS` | Email | SMTP password (16-char Google App Password for Gmail) |
| `SMTP_FROM` | Email | Sender header (e.g. `"MeroTutor <you@gmail.com>"`) |

> **Security:** Never commit `.env` files or secrets to Git.

### Frontend (`frontend/` / Vercel Environment Variables)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | **Yes** (prod) | Deployed backend URL, **no trailing slash** (e.g. `https://merotutor-api.up.railway.app`). Leave unset locally. |

---

## 4. Database Migrations

All migrations are non-destructive SQL files in `backend/db/migrations/`:
1. `001_phase3_indexes.sql` — Composite indexes for `bookings` and `teacher_applications`
2. `002_phase5_teacher_profiles.sql` — Educational fields, `avatar_path`, certificate & verification columns
3. `003_phase6_password_resets.sql` — `password_reset_tokens` table (SHA-256 hashed tokens)
4. `004_phase7_notifications.sql` — `notification_logs` table
5. `005_phase8_user_avatar.sql` — `users.avatar_path` column
6. `006_phase9_reviews.sql` — `'completed'` booking status and `reviews` table

To create a fresh database or upgrade an existing one safely, run:
```bash
npm run db:setup
```
Or run each SQL file in order on your production MySQL console.

---

## 5. Production Deployment

### A. Backend + MySQL on Railway
1. Create a new project on [railway.app](https://railway.app) and click **+ Create → Database → Add MySQL**.
2. Click **+ Create → GitHub Repo** and select your repository.
3. In the backend service **Settings → Source → Root Directory**, set: `backend`.
4. In **Settings → Deploy → Custom Start Command**, set:
   ```text
   npm run db:setup && npm start
   ```
5. In **Variables**, add:
   - `NODE_ENV=production`
   - `TRUST_PROXY=1`
   - `FRONTEND_URL=https://<your-vercel-domain>`
   - `JWT_SECRET=<32+ random characters>`
   - `DB_HOST=${{MySQL.MYSQLHOST}}`
   - `DB_PORT=${{MySQL.MYSQLPORT}}`
   - `DB_USER=${{MySQL.MYSQLUSER}}`
   - `DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}`
   - `DB_NAME=${{MySQL.MYSQLDATABASE}}`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
6. Under **Settings → Networking**, click **Generate Domain**.
7. Verify `https://<your-railway-domain>/api/health` returns `{"ok":true}`.

### B. Frontend on Vercel
The repository includes a root `vercel.json` configured for `frontend/` and SPA routing.
1. Keep Vercel's **Root Directory** empty (`./`).
2. Add Environment Variable: `VITE_API_URL=https://<your-railway-domain>` (no trailing `/`).
3. **Redeploy** so Vite bakes `VITE_API_URL` into the build.

### C. Production Build Locally
```bash
npm run build --prefix frontend
```
Output is written to `frontend/dist/`.

---

## 6. Domain, HTTPS & File Storage

- **HTTPS:** Vercel and Railway provide automatic HTTPS. Always use `https://` for both `FRONTEND_URL` and `VITE_API_URL` in production so `Secure; SameSite=None` session cookies work properly.
- **File Uploads:** By default, uploaded images and certificates are stored under `backend/uploads/`. On ephemeral cloud hosts, mount a **persistent volume** and point `UPLOAD_DIR` to it (e.g. `/data/uploads`), or migrate storage to S3/R2/Cloudinary.
- **Private Certificates:** Never serve `backend/uploads/certificates/` via `express.static`. Certificates are only streamed through authenticated owner/admin endpoints (`GET /api/teachers/mine/certificate` and `GET /api/admin/teachers/:id/certificate`).

---

## 7. Backup & Restore

**Backup:**
```bash
mysqldump -h <HOST> -P <PORT> -u <USER> -p <DB_NAME> > merotutor-backup.sql
```
**Restore:**
```bash
mysql -h <HOST> -P <PORT> -u <USER> -p <DB_NAME> < merotutor-backup.sql
```

---

## 8. Common Deployment Issues

| Problem | Cause & Fix |
| --- | --- |
| `404` on `/api/...` on Vercel | `VITE_API_URL` is missing or Vercel wasn't redeployed after adding it. |
| CORS error in browser | `FRONTEND_URL` on backend doesn't exactly match your Vercel URL (no trailing slash). |
| `vite: Permission denied` (exit 126) | `node_modules/` was committed from Windows. Ensure `.gitignore` ignores `node_modules/`. |
| Railway says "Railpack found no app to build" | Set Railway service **Root Directory** to `backend`. |
| Reset emails not arriving | Check `SMTP_*` env vars, use port `587` (`SMTP_SECURE=false`), verify email is registered, and check Spam. |
| Backend exits with `ConfigError` | `JWT_SECRET` is shorter than 32 chars or `FRONTEND_URL` is missing in `NODE_ENV=production`. |
