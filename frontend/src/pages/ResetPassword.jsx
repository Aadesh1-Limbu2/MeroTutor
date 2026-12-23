import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = (params.get("token") || "").trim();

  const [form, setForm] = useState({ newPassword: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setMsg({ type: "", text: "" });
    if (form.newPassword.length < 8) {
      return setMsg({ type: "error", text: "Password must be at least 8 characters (12+ recommended)." });
    }
    if (form.newPassword !== form.confirm) {
      return setMsg({ type: "error", text: "The passwords do not match." });
    }
    setBusy(true);
    try {
      const res = await api("/auth/reset-password", {
        method: "POST",
        body: { token, newPassword: form.newPassword },
      });
      setMsg({ type: "ok", text: res.message });
      setDone(true);
      setForm({ newPassword: "", confirm: "" });
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <h1>Invalid reset link</h1>
          <p className="muted">This password reset link is missing a token. Request a new link to continue.</p>
          <div className="row center-row">
            <Link className="btn" to="/forgot-password">Request Reset Link</Link>
            <Link className="btn btn-ghost" to="/signin">Back to Sign in</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow section">
      <div className="panel">
        <h1>Reset your password</h1>
        <p className="muted">Choose a strong new password (at least 8 characters, 12+ recommended).</p>
        {done ? (
          <>
            <p className="alert ok">{msg.text}</p>
            <Link className="btn" to="/signin">Sign in with new password</Link>
          </>
        ) : (
          <form onSubmit={submit} className="form">
            <label>New password<span className="req" aria-hidden="true">*</span>
              <div className="pw-wrap">
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={form.newPassword}
                  onChange={set("newPassword")}
                  minLength={8}
                  maxLength={72}
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide passwords" : "Show passwords"} aria-pressed={showPw}>
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            <label>Confirm password<span className="req" aria-hidden="true">*</span>
              <input
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                value={form.confirm}
                onChange={set("confirm")}
                minLength={8}
                maxLength={72}
                required
              />
            </label>
            {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
            <div className="row">
              <button className="btn btn-lg" disabled={busy}>{busy ? "Resetting..." : "Reset Password"}</button>
              <Link className="btn btn-ghost" to="/signin">Back to Sign in</Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
