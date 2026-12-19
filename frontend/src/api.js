// Small fetch wrapper. Errors carry `status` (0 = could not reach the server) so callers can react properly.
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export async function api(path, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    const err = new Error(data?.message || (res.status >= 500
      ? "The server is not responding. Start MySQL and the backend, then try again."
      : "Something went wrong."));
    err.status = res.status;
    throw err;
  }
  return data;
}
