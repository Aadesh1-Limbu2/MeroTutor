// Usage: npm run make-admin -- you@example.com
// Gives an existing account the admin role (so it can approve teacher applications at /admin).
require("dotenv").config();
const mysql = require("mysql2/promise");

(async () => {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!email) { console.error("Usage: npm run make-admin -- you@example.com"); process.exit(1); }
  const cfg = {
    host: process.env.DB_HOST || "localhost", user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "", database: process.env.DB_NAME || "merotutor",
  };
  const pool = mysql.createPool(cfg);
  console.log(`Using database "${cfg.database}" on ${cfg.host} (user ${cfg.user})`);
  const [r] = await pool.execute("UPDATE users SET role = 'admin' WHERE email = ?", [email]);
  if (r.affectedRows) {
    console.log(`Done: ${email} is now an admin. Sign out and sign in again.`);
  } else {
    const [rows] = await pool.query("SELECT id, email, role FROM users ORDER BY id LIMIT 20");
    console.log(`No account found with email ${email} in this database.`);
    console.log(rows.length ? "Accounts that exist here:" : "This database has no accounts at all.");
    rows.forEach((u) => console.log(`  #${u.id}  ${u.email}  (${u.role})`));
    console.log("If your account is not listed, the website is using a different backend or database. Stop all node.js processes, restart this backend, and sign up again.");
  }
  await pool.end();
})().catch((e) => { console.error("Failed:", e.message); process.exit(1); });
