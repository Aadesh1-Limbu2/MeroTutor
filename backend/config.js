const path = require("path");

// Reads and validates environment settings. The server refuses to start when something unsafe is missing.
class ConfigError extends Error {}

const PLACEHOLDERS = ["change-this", "changeme", "your-secret"];
const toInt = (v, fallback) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

function loadConfig(env = process.env) {
  const problems = [];

  const jwtSecret = (env.JWT_SECRET || "").trim();
  if (jwtSecret.length < 32 || PLACEHOLDERS.some((p) => jwtSecret.toLowerCase().includes(p))) {
    problems.push("JWT_SECRET is missing, shorter than 32 characters, or still a placeholder. Run:  npm run gen-secret");
  }

  const nodeEnv = env.NODE_ENV || "development";
  const rawOrigins = env.FRONTEND_URL || (nodeEnv === "production" ? "" : "http://localhost:5173");
  const frontendOrigins = rawOrigins.split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  if (!frontendOrigins.length) problems.push("FRONTEND_URL is required in production, for example https://your-site.com");
  for (const o of frontendOrigins) {
    try { new URL(o); } catch { problems.push(`FRONTEND_URL has an invalid address: ${o}`); }
  }

  if (problems.length) throw new ConfigError(problems.map((p) => ` - ${p}`).join("\n"));

  const windowMs = toInt(env.RATE_LIMIT_WINDOW_MIN, 15) * 60 * 1000;
  return {
    nodeEnv,
    isProd: nodeEnv === "production",
    port: toInt(env.PORT, 5000),
    jwtSecret,
    jwtExpiresIn: (env.JWT_EXPIRES_IN || "7d").trim() || "7d",
    uploadDir: env.UPLOAD_DIR ? path.resolve(env.UPLOAD_DIR) : path.join(__dirname, "uploads"),
    frontendOrigins,
    trustProxy: env.TRUST_PROXY ? (Number.isNaN(Number(env.TRUST_PROXY)) ? env.TRUST_PROXY : Number(env.TRUST_PROXY)) : false,
    rateLimit: {
      signin: { windowMs, limit: toInt(env.RATE_LIMIT_SIGNIN_MAX, 10) },
      signup: { windowMs, limit: toInt(env.RATE_LIMIT_SIGNUP_MAX, 10) },
      support: { windowMs, limit: toInt(env.RATE_LIMIT_SUPPORT_MAX, 5) },
      forgotPassword: { windowMs, limit: toInt(env.RATE_LIMIT_FORGOT_MAX, 5) },
      resetPassword: { windowMs, limit: toInt(env.RATE_LIMIT_RESET_MAX, 10) },
    },
    resetTokenTtlMinutes: Math.min(60, Math.max(5, toInt(env.RESET_TOKEN_TTL_MIN, 20))),
    smtp: {
      host: (env.SMTP_HOST || "").trim(),
      port: toInt(env.SMTP_PORT, 587),
      secure: String(env.SMTP_SECURE || "").toLowerCase() === "true",
      user: (env.SMTP_USER || "").trim(),
      pass: env.SMTP_PASS || "",
      from: (env.SMTP_FROM || "MeroTutor <no-reply@merotutor.local>").trim(),
    },
    db: {
      host: env.DB_HOST || "localhost",
      port: toInt(env.DB_PORT, 3306),
      user: env.DB_USER || "root",
      password: env.DB_PASSWORD || "",
      database: env.DB_NAME || "merotutor",
    },
  };
}

module.exports = { loadConfig, ConfigError };
