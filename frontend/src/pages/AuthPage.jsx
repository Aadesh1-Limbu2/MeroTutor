import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import Icon from "../components/Icons.jsx";

export default function AuthPage({ mode }) {
  const isSignup = mode === "signup";
  const { signIn, signUp } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const from = location.state?.from || "/profile";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      if (isSignup) await signUp(form.name, form.email, form.password);
      else await signIn(form.email, form.password);
      nav(from, { replace: true });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="container section">
      <div className="auth">
        <aside className="auth-side">
          <h2>{isSignup ? "Join Merotutor" : "Welcome back"}</h2>
          <p>Learn from people near you, or online.</p>
          <ul>
            <li><Icon name="check" size={18} /> Find tutors for any subject</li>
            <li><Icon name="check" size={18} /> Online and offline classes</li>
            <li><Icon name="check" size={18} /> Manage bookings and schedules</li>
          </ul>
        </aside>
        <div className="auth-form">
          <h1>{isSignup ? "Create your account" : "Sign in"}</h1>
          <form onSubmit={submit} className="form">
            {isSignup && <label>Full name<span className="req" aria-hidden="true">*</span><input value={form.name} onChange={set("name")} placeholder="e.g. Aadesh Limbu" required /></label>}
            <label>Email<span className="req" aria-hidden="true">*</span><input type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" required /></label>
            <label>Password<span className="req" aria-hidden="true">*</span>
              <div className="pw-wrap">
                <input type={showPw ? "text" : "password"} value={form.password} onChange={set("password")} minLength={isSignup ? 8 : undefined} maxLength={isSignup ? 72 : undefined} required />
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw}>
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
              {isSignup && <small>At least 8 characters (12+ recommended, max 72).</small>}
            </label>
            {error && <p className="alert error">{error}</p>}
            <button className="btn btn-lg full" disabled={busy}>{busy ? "Please wait..." : isSignup ? "Create account" : "Sign in"}</button>
          </form>
          <p className="muted">
            {!isSignup && <><Link to="/forgot-password">Forgot password?</Link><br /></>}
            {isSignup ? "Already have an account? " : "New here? "}
            <Link to={isSignup ? "/signin" : "/signup"} state={location.state}>{isSignup ? "Sign in" : "Create an account"}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
