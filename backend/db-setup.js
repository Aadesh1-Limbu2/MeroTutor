// Run: npm run db:setup
// Creates the database and tables, upgrades older databases without deleting data,
// and makes sure backend/.env has a strong JWT_SECRET. Safe to run again and again.
const { ensureEnv } = require("./scripts/ensure-env");
const env = ensureEnv();
if (env.changed) console.log("Saved a new random JWT_SECRET in backend/.env (sessions from before are signed out).");
require("dotenv").config();
const { setupDatabase } = require("./db/setup");

setupDatabase({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "merotutor",
}).then(() => console.log("Database and tables are ready."))
  .catch((e) => {
    console.error("Setup failed:", e.message);
    console.error("Is MySQL running (XAMPP > MySQL > Start)? Is the password in .env correct?");
    process.exit(1);
  });
