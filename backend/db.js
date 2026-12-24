const mysql = require("mysql2/promise");

function createPool(db) {
  return mysql.createPool({
    ...db,
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 10,
    idleTimeout: 60000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    connectTimeout: 10000,
    allowPublicKeyRetrieval: true,
  });
}

// Runs fn(connection) inside a transaction; rolls back on any error.
async function withTransaction(pool, fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    try { await conn.rollback(); } catch { /* connection already gone */ }
    throw e;
  } finally {
    conn.release();
  }
}

// Fails early with a clear message when the database was not upgraded after an update.
async function checkSchema(pool) {
  const probes = [
    "SELECT token_version, email_updates, class_reminders, role, avatar_path FROM users LIMIT 1",
    "SELECT rejection_reason, institution, field_of_study, graduation_year, methodology, avatar_path, certificate_path, verification_status FROM teacher_applications LIMIT 1",
    "SELECT teacher_id, name FROM teacher_courses LIMIT 1",
    "SELECT teacher_id, day FROM teacher_availability LIMIT 1",
    "SELECT id FROM bookings LIMIT 1",
    "SELECT id FROM support_messages LIMIT 1",
    "SELECT id FROM password_reset_tokens LIMIT 1",
    "SELECT id FROM notification_logs LIMIT 1",
    "SELECT id FROM reviews LIMIT 1",
  ];
  for (const sql of probes) await pool.query(sql);
}

module.exports = { createPool, withTransaction, checkSchema };
