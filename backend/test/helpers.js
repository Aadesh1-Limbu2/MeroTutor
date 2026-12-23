// Test harness: each test file gets its own fresh database (merotutor_test_<name>) and its own
// app instance on a random port, so files can run in parallel without touching your real data.
require("dotenv").config();
const mysql = require("mysql2/promise");
const { loadConfig } = require("../config");
const { createPool } = require("../db");
const { createApp } = require("../app");
const { setupDatabase } = require("../db/setup");

const SECRET = "test-secret-" + "x".repeat(40);

async function startTestApp(name, envOverrides = {}, { mailer } = {}) {
  const creds = { host: process.env.DB_HOST || "localhost", user: process.env.DB_USER || "root", password: process.env.DB_PASSWORD || "" };
  const database = `merotutor_test_${name}`;
  const admin = await mysql.createConnection(creds);
  await admin.query(`DROP DATABASE IF EXISTS \`${database}\``);
  await admin.end();
  await setupDatabase({ ...creds, database }, () => {});

  const config = loadConfig({
    JWT_SECRET: SECRET, FRONTEND_URL: "http://localhost:5173",
    RATE_LIMIT_SIGNIN_MAX: "1000", RATE_LIMIT_SIGNUP_MAX: "1000", RATE_LIMIT_SUPPORT_MAX: "1000",
    DB_HOST: creds.host, DB_USER: creds.user, DB_PASSWORD: creds.password, DB_NAME: database, ...envOverrides,
  });
  const pool = createPool(config.db);
  const server = await new Promise((resolve) => { const s = createApp({ config, pool, mailer }).listen(0, () => resolve(s)); });
  const base = `http://localhost:${server.address().port}/api`;

  async function call(method, path, { token, body, raw, headers } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...headers },
      body: raw ?? (body ? JSON.stringify(body) : undefined),
    });
    let json = null; try { json = await res.json(); } catch { /* empty body */ }
    return { status: res.status, body: json, headers: res.headers };
  }
  const signup = async (name, email, password = "secret12") => (await call("POST", "/auth/signup", { body: { name, email, password } })).body;
  const signin = async (email, password = "secret12") => (await call("POST", "/auth/signin", { body: { email, password } })).body;
  const makeAdmin = (email) => pool.execute("UPDATE users SET role = 'admin' WHERE email = ?", [email]);
  const teacherBody = (o = {}) => ({
    fullName: "Bob Teacher", email: "bob@t.com", phone: "9811111111", courses: ["Mathematics", "Physics"], mode: "both",
    city: "Birtamode", qualification: "BSc", experience: 3, rate: 600, availability: ["Mon", "Wed"], languages: "Nepali",
    bio: "I teach math and physics.", ...o,
  });
  // creates a user, files an application, and (optionally) has the admin approve it
  async function makeTeacher(admin, name, email, over = {}, approve = true) {
    const u = await signup(name, email);
    const a = await call("POST", "/teachers/apply", { token: u.token, body: teacherBody({ fullName: name, email, ...over }) });
    if (a.status !== 200) throw new Error("apply failed: " + JSON.stringify(a.body));
    if (approve) await call("PATCH", `/admin/teachers/${a.body.id}/status`, { token: admin.token, body: { status: "approved" } });
    return { user: u, token: u.token, appId: a.body.id };
  }
  async function makeAdminUser() {
    await signup("Admin", "admin@a.com"); await makeAdmin("admin@a.com");
    return signin("admin@a.com");
  }
  async function close() {
    await new Promise((r) => server.close(r));
    await pool.end();
    const c = await mysql.createConnection(creds);
    await c.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await c.end();
  }
  return { call, signup, signin, makeAdmin, makeAdminUser, makeTeacher, teacherBody, pool, config, base, close };
}

module.exports = { startTestApp, SECRET };
