// Small fetch wrapper. Errors carry `status` (0 = could not reach the server) so callers can react properly.
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function apiUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return path.startsWith("/api") ? `${API_BASE}${path}` : `${API_BASE}/api${path}`;
}

export async function apiUpload(path, file, { token } = {}) {
  const csrf = getCsrfToken();
  const authHeader = token && token !== "cookie" ? { Authorization: `Bearer ${token}` } : {};
  let res;
  try {
    res = await fetch(apiUrl(path), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name || "upload"),
        ...authHeader,
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      },
      body: file,
    });
  } catch {
    const err = new Error("Cannot reach the server. Is the backend running?");
    err.status = 0;
    throw err;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || "Upload failed.");
    err.status = res.status;
    throw err;
  }
  return data;
}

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
  const contentType = res.headers?.get?.("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || (res.status >= 500 || res.status === 404
      ? (import.meta.env.DEV
        ? "Cannot reach the local backend API. Make sure the backend server is running on http://localhost:5000."
        : "Cannot reach the backend API. Make sure the backend server is running and VITE_API_URL is configured.")
      : "Something went wrong."));
    err.status = res.status;
    throw err;
  }
  if (res.status !== 204 && !isJson && data === null) {
    const err = new Error(import.meta.env.DEV
      ? "Backend API returned a non-JSON response. Make sure the backend server is running on http://localhost:5000."
      : "Backend API is not reachable (received non-JSON response). Configure VITE_API_URL to point to your backend server.");
    err.status = 0;
    throw err;
  }
  return data;
}
