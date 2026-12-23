import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import Icon from "../components/Icons.jsx";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setMsg({ type: "", text: "" });
    setBusy(true);
    try {
      const res = await api("/auth/forgot-password", { method: "POST", body: { email } });
      setMsg({ type: "ok", text: res.message });
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container section">
      <div className="auth">
        <aside className="auth-side">
          <h2>Account recovery</h2>
          <p>We&apos;ll send a single-use password reset link to your email if an account is registered.</p>
          <ul>
            <li><Icon name="check" size={18} /> Works for students, teachers &amp; admins</li>
            <li><Icon name="check" size={18} /> Links expire automatically</li>
            <li><Icon name="check" size={18} /> Existing sessions are secured on reset</li>
          </ul>
        </aside>
        <div className="auth-form">
          <h1>Forgot Password?</h1>
          <p className="muted">Enter your registered email address and we&apos;ll send you instructions to reset your password.</p>
          <form onSubmit={submit} className="form">
            <label>Email<span className="req" aria-hidden="true">*</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </label>
            {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
            <button className="btn btn-lg full" disabled={busy}>{busy ? "Sending..." : "Send Reset Link"}</button>
          </form>
          <p className="muted">
            Remembered your password? <Link to="/signin">Back to Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
