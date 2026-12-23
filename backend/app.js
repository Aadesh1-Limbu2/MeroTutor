const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { createAuth } = require("./middleware/auth");
const { createLimiters } = require("./middleware/rateLimit");
const { notFound, errorHandler } = require("./middleware/errors");
const { createMailer } = require("./lib/mailer");

// Builds the Express app. Kept separate from server.js so tests can start it on their own database.
function createApp({ config, pool, mailer = createMailer(config) }) {
  const app = express();
  if (config.trustProxy) app.set("trust proxy", config.trustProxy);

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // Only the configured frontend origin(s) may call the API from a browser.
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || config.frontendOrigins.includes(origin)),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  }));
  app.use(express.json({ limit: "100kb" }));

  const limiters = createLimiters(config);
  const { sign, setAuthCookies, clearAuthCookies, csrfProtect, auth, optionalAuth, requireAdmin } = createAuth({ pool, config });
  app.use("/api", csrfProtect);
  const ctx = { pool, config, limiters, mailer, sign, setAuthCookies, clearAuthCookies, auth, optionalAuth, requireAdmin };

  app.get("/api/health", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false, message: "Database unavailable." });
    }
  });

  app.use("/api/auth", require("./routes/auth")(ctx));
  app.use("/api/me", require("./routes/me")(ctx));
  app.use("/api/teachers", require("./routes/teachers")(ctx));
  app.use("/api/bookings", require("./routes/bookings")(ctx));
  app.use("/api/reviews", require("./routes/reviews")(ctx));
  app.use("/api/admin", require("./routes/admin")(ctx));
  app.use("/api/support", require("./routes/support")(ctx));

  app.use("/api", notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
