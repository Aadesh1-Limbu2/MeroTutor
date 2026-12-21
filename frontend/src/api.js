// Small fetch wrapper. Errors carry `status` (0 = could not reach the server) so callers can react properly.
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getCsrfToken() {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)mt_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export async function api(path, { method = "GET", body, token } = {}) {
  const csrf = MUTATING.has(method.toUpperCase()) ? getCsrfToken() : "";
  const authHeader = token && token !== "cookie" ? { Authorization: `Bearer ${token}` } : {};
  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...authHeader,
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error("Cannot reach the server. Is the backend running?");
    err.status = 0;
    throw err;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || (res.status >= 500 || res.status === 404
      ? "Cannot reach the backend API. Make sure the backend server is running and VITE_API_URL is configured."
      : "Something went wrong."));
    err.status = res.status;
    throw err;
  }
  if (res.status !== 204 && data === null) {
    const err = new Error("Backend API is not reachable (received non-JSON response). Configure VITE_API_URL to point to your backend server.");
    err.status = 0;
    throw err;
  }
  return data;
}
