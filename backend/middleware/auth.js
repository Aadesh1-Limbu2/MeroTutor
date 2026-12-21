const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const AUTH_COOKIE = "mt_token";
const CSRF_COOKIE = "mt_csrf";
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60;
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try { out[key] = decodeURIComponent(val); } catch { out[key] = val; }
  }
  return out;
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

// Tokens carry { id, tv }. tv must match users.token_version, so changing a password
// (which bumps token_version) signs the user out everywhere else.
function createAuth({ pool, config }) {
  const sign = (id, tokenVersion) => jwt.sign(
    { id, tv: tokenVersion },
    config.jwtSecret,
    { algorithm: "HS256", expiresIn: config.jwtExpiresIn || "7d" },
  );

  const cookieAttrs = (httpOnly, maxAge = COOKIE_MAX_AGE) => {
    const sameSite = config.isProd ? "None" : "Lax";
    const parts = [`Path=/`, `Max-Age=${maxAge}`, `SameSite=${sameSite}`];
    if (httpOnly) parts.push("HttpOnly");
    if (config.isProd) parts.push("Secure");
    return parts.join("; ");
  };

  const setAuthCookies = (res, token) => {
    const csrf = crypto.randomBytes(32).toString("hex");
    res.setHeader("Set-Cookie", [
      `${AUTH_COOKIE}=${encodeURIComponent(token)}; ${cookieAttrs(true)}`,
      `${CSRF_COOKIE}=${csrf}; ${cookieAttrs(false)}`,
    ]);
  };

  const clearAuthCookies = (res) => {
    res.setHeader("Set-Cookie", [
      `${AUTH_COOKIE}=; ${cookieAttrs(true, 0)}`,
      `${CSRF_COOKIE}=; ${cookieAttrs(false, 0)}`,
    ]);
  };

  async function loadUser(req) {
    const header = req.headers.authorization || "";
    const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    const cookies = parseCookies(req.headers.cookie);
    const token = bearer || cookies[AUTH_COOKIE] || "";
    if (!token) return null;
    let payload;
    try { payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] }); } catch { return null; }
    if (!Number.isInteger(payload.id) || payload.id <= 0 || !Number.isInteger(payload.tv)) return null;
    const [rows] = await pool.execute("SELECT id, role, token_version FROM users WHERE id = ?", [payload.id]);
    if (!rows.length || rows[0].token_version !== payload.tv) return null;
    return { id: rows[0].id, role: rows[0].role };
  }

  // Enforces double-submit CSRF token and Origin check on cookie-authenticated mutations.
  const csrfProtect = (req, res, next) => {
    if (!MUTATING.has(req.method)) return next();
    const header = req.headers.authorization || "";
    if (header.startsWith("Bearer ")) return next();
    const cookies = parseCookies(req.headers.cookie);
    if (!cookies[AUTH_COOKIE]) return next();

    const origin = req.headers.origin;
    if (origin && !config.frontendOrigins.includes(origin)) {
      return res.status(403).json({ message: "Cross-site request blocked." });
    }
    const csrfHeader = req.headers["x-csrf-token"];
    if (!cookies[CSRF_COOKIE] || !safeEqual(cookies[CSRF_COOKIE], csrfHeader)) {
      return res.status(403).json({ message: "Invalid or missing CSRF token." });
    }
    next();
  };

  const auth = (req, res, next) => {
    loadUser(req).then((u) => {
      if (!u) return res.status(401).json({ message: "Please sign in first." });
      req.user = u; req.userId = u.id;
      next();
    }).catch(next);
  };

  const optionalAuth = (req, res, next) => {
    loadUser(req).then((u) => { req.user = u; req.userId = u ? u.id : null; next(); }).catch(next);
  };

  // use after auth
  const requireAdmin = (req, res, next) => {
    if (req.user?.role !== "admin") return res.status(403).json({ message: "Admins only." });
    next();
  };

  return { sign, setAuthCookies, clearAuthCookies, csrfProtect, auth, optionalAuth, requireAdmin };
}

module.exports = { createAuth, AUTH_COOKIE, CSRF_COOKIE };
