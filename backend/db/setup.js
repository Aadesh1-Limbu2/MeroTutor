// Creates the database and tables, and upgrades an older Merotutor database in place
// (no data is deleted). Safe to run again and again. Used by `npm run db:setup` and by the tests.
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

const q = (name) => "`" + name.replace(/`/g, "``") + "`";

async function hasColumn(conn, db, table, column) {
  const [r] = await conn.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?", [db, table, column]);
  return r.length > 0;
}
async function hasIndex(conn, db, table, index) {
  const [r] = await conn.query(
    "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?", [db, table, index]);
  return r.length > 0;
}

async function setupDatabase({ host, port = 3306, user, password, database }, log = console.log) {
    const conn = await mysql.createConnection({ host, port, user, password, multipleStatements: true, allowPublicKeyRetrieval: true });
  try {
    const sql = fs.readFileSync(path.join(__dirname, "..", "schema.sql"), "utf8").replace(/\bmerotutor\b/g, database);
    await conn.query(sql);
    const t = (name) => `${q(database)}.${name}`;

    // --- older databases: add columns that were introduced later ---
    const addColumn = async (table, column, ddl, after) => {
      if (await hasColumn(conn, database, table, column)) return false;
      await conn.query(`ALTER TABLE ${t(table)} ADD COLUMN ${column} ${ddl}${after ? ` AFTER ${after}` : ""}`);
      log(`Upgraded: added ${table}.${column}`);
      return true;
    };
    if (await addColumn("users", "role", "ENUM('student','teacher','admin') NOT NULL DEFAULT 'student'", "password")) {
      await conn.query(`UPDATE ${t("users")} u JOIN ${t("teacher_applications")} a ON a.user_id = u.id SET u.role = 'teacher' WHERE a.status = 'approved'`);
    }
    await addColumn("users", "token_version", "INT NOT NULL DEFAULT 0", "role");
    await addColumn("users", "email_updates", "TINYINT(1) NOT NULL DEFAULT 1", "token_version");
    await addColumn("users", "class_reminders", "TINYINT(1) NOT NULL DEFAULT 1", "email_updates");
    await addColumn("users", "avatar_path", "VARCHAR(255) NULL", "bio");
    const [bCol] = await conn.query(
      "SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'status'",
      [database],
    );
    if (bCol.length && !String(bCol[0].COLUMN_TYPE).includes("'completed'")) {
      await conn.query(`ALTER TABLE ${t("bookings")} MODIFY COLUMN status ENUM('pending','accepted','declined','cancelled','completed') NOT NULL DEFAULT 'pending'`);
      log("Upgraded: added 'completed' to bookings.status");
    }
    await addColumn("teacher_applications", "rejection_reason", "VARCHAR(500) NULL", "status");
    await addColumn("teacher_applications", "institution", "VARCHAR(150) DEFAULT ''", "qualification");
    await addColumn("teacher_applications", "field_of_study", "VARCHAR(150) DEFAULT ''", "institution");
    await addColumn("teacher_applications", "graduation_year", "INT NULL", "field_of_study");
    await addColumn("teacher_applications", "methodology", "TEXT", "bio");
    await addColumn("teacher_applications", "avatar_path", "VARCHAR(255) NULL", "methodology");
    await addColumn("teacher_applications", "certificate_path", "VARCHAR(255) NULL", "avatar_path");
    await addColumn("teacher_applications", "certificate_name", "VARCHAR(150) NULL", "certificate_path");
    await addColumn("teacher_applications", "verification_status", "ENUM('unsubmitted','pending','verified','rejected') NOT NULL DEFAULT 'unsubmitted'", "certificate_name");
    await addColumn("teacher_applications", "verification_reason", "VARCHAR(500) NULL", "verification_status");
    await addColumn("teacher_applications", "verified_by", "INT NULL", "verification_reason");
    await addColumn("teacher_applications", "verified_at", "TIMESTAMP NULL", "verified_by");

    // --- courses / availability: move from JSON text columns into their own tables ---
    if (await hasColumn(conn, database, "teacher_applications", "courses")) {
      const hasAvail = await hasColumn(conn, database, "teacher_applications", "availability");
      const [rows] = await conn.query(`SELECT id, courses${hasAvail ? ", availability" : ""} FROM ${t("teacher_applications")}`);
      const list = (v) => { try { const p = JSON.parse(v || "[]"); return Array.isArray(p) ? p : []; } catch { return []; } };
      for (const row of rows) {
        for (const name of list(row.courses)) {
          const n = String(name).trim().slice(0, 60);
          if (n) await conn.query(`INSERT IGNORE INTO ${t("teacher_courses")} (teacher_id, name) VALUES (?, ?)`, [row.id, n]);
        }
        if (hasAvail) for (const day of list(row.availability)) {
          if (["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].includes(day))
            await conn.query(`INSERT IGNORE INTO ${t("teacher_availability")} (teacher_id, day) VALUES (?, ?)`, [row.id, day]);
        }
      }
      await conn.query(`ALTER TABLE ${t("teacher_applications")} DROP COLUMN courses`);
      if (hasAvail) await conn.query(`ALTER TABLE ${t("teacher_applications")} DROP COLUMN availability`);
      log(`Upgraded: moved courses and days of ${rows.length} teacher(s) into their own tables`);
    }

    // --- indexes that older databases do not have ---
    if (!(await hasIndex(conn, database, "teacher_applications", "idx_teacher_status")))
      await conn.query(`ALTER TABLE ${t("teacher_applications")} ADD INDEX idx_teacher_status (status, created_at)`);
    if (!(await hasIndex(conn, database, "teacher_applications", "idx_teacher_status_mode_rate")))
      await conn.query(`ALTER TABLE ${t("teacher_applications")} ADD INDEX idx_teacher_status_mode_rate (status, mode, rate)`);
    if (!(await hasIndex(conn, database, "teacher_applications", "idx_teacher_verification")))
      await conn.query(`ALTER TABLE ${t("teacher_applications")} ADD INDEX idx_teacher_verification (verification_status, created_at)`);
    if (!(await hasIndex(conn, database, "bookings", "idx_bookings_student_status_created")))
      await conn.query(`ALTER TABLE ${t("bookings")} ADD INDEX idx_bookings_student_status_created (student_id, status, created_at)`);
    if (!(await hasIndex(conn, database, "bookings", "idx_bookings_teacher_status_created")))
      await conn.query(`ALTER TABLE ${t("bookings")} ADD INDEX idx_bookings_teacher_status_created (teacher_id, status, created_at)`);
    if (!(await hasIndex(conn, database, "support_messages", "idx_support_created")))
      await conn.query(`ALTER TABLE ${t("support_messages")} ADD INDEX idx_support_created (created_at)`);
  } finally {
    await conn.end();
  }
}

module.exports = { setupDatabase };
