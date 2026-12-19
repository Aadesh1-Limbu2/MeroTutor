const jwt = require("jsonwebtoken");

// Tokens carry { id, tv }. tv must match users.token_version, so changing a password
// (which bumps token_version) signs the user out everywhere else.
function createAuth({ pool, config }) {
  const sign = (id, tokenVersion) => jwt.sign({ id, tv: tokenVersion }, config.jwtSecret, { algorithm: "HS256", expiresIn: "7d" });

  async function loadUser(req) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return null;
    let payload;
    try { payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] }); } catch { return null; }
    const [rows] = await pool.execute("SELECT id, role, token_version FROM users WHERE id = ?", [payload.id]);
    if (!rows.length || rows[0].token_version !== payload.tv) return null;
    return { id: rows[0].id, role: rows[0].role };
  }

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

  return { sign, auth, optionalAuth, requireAdmin };
}

module.exports = { createAuth };
