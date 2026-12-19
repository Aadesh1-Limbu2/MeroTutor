const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MODES = ["online", "offline", "both"];

const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const toId = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const likeEsc = (s) => s.replace(/[\\%_]/g, "\\$&");
const uniqBy = (arr, key = (x) => x) => { const seen = new Set(); return arr.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); };
const intOrNull = (v) => (v === "" || v === null || v === undefined ? null : Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : NaN);

// page / limit query parsing shared by every paginated route
function parsePaging(query, { defaultLimit, maxLimit }) {
  const page = query.page === undefined || query.page === "" ? 1 : Number(query.page);
  const limit = query.limit === undefined || query.limit === "" ? defaultLimit : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) return { error: "page must be a positive whole number." };
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) return { error: `limit must be a whole number from 1 to ${maxLimit}.` };
  return { page, limit, offset: (page - 1) * limit };
}
const pageOut = (items, total, { page, limit }) => ({ items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });

module.exports = { EMAIL_RE, DAYS, MODES, clean, toId, likeEsc, uniqBy, intOrNull, parsePaging, pageOut };
