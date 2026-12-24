import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api } from "../api.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";

function Toggle({ label, hint, checked, onChange, disabled }) {
  return (
    <div className="setting-row">
      <div><b>{label}</b><small>{hint}</small></div>
      <button className={`switch ${checked ? "on" : ""}`} onClick={onChange} disabled={disabled} role="switch" aria-checked={checked} aria-label={label}><i /></button>
    </div>
  );
}

// Notification preferences are saved on the account, so they follow you to every device.
function Notifications() {
  const { token, user, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const flip = async (key) => {
    if (busy) return;
    setBusy(true); setMsg({ type: "", text: "" });
    try { setUser(await api("/me/preferences", { method: "PUT", token, body: { [key]: !user[key] } })); }
    catch (err) { setMsg({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  return (
    <>
      <section className="panel setting-card">
        <Toggle label="Email updates" hint="Bookings, application status, certificate verification" checked={user.emailUpdates} disabled={busy} onChange={() => flip("emailUpdates")} />
      </section>
      <section className="panel setting-card">
        <Toggle label="Class reminders" hint="Before a class starts" checked={user.classReminders} disabled={busy} onChange={() => flip("classReminders")} />
      </section>
      {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
    </>
  );
}

function ChangePassword() {
  const { token, replaceToken } = useAuth();
  const [f, setF] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setMsg({ type: "", text: "" });
    if (f.newPassword.length < 8) return setMsg({ type: "error", text: "New password must be at least 8 characters (12+ recommended)." });
    if (f.newPassword !== f.confirm) return setMsg({ type: "error", text: "The new passwords do not match." });
    setBusy(true);
    try {
      const r = await api("/me/password", { method: "PUT", token, body: { currentPassword: f.currentPassword, newPassword: f.newPassword } });
      replaceToken(r.token); // this device stays signed in; every other device is signed out
      setMsg({ type: "ok", text: r.message });
      setF({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) { setMsg({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };

  return (
    <form className="form" onSubmit={submit}>
      <label>Current password
        <div className="pw-wrap">
          <input type={showPw ? "text" : "password"} autoComplete="current-password" value={f.currentPassword} onChange={set("currentPassword")} required />
          <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide passwords" : "Show passwords"} aria-pressed={showPw}>
            {showPw ? "Hide" : "Show"}
          </button>
        </div>
      </label>
      <div className="two">
        <label>New password<input type={showPw ? "text" : "password"} autoComplete="new-password" value={f.newPassword} onChange={set("newPassword")} minLength={8} maxLength={72} required /></label>
        <label>Confirm new password<input type={showPw ? "text" : "password"} autoComplete="new-password" value={f.confirm} onChange={set("confirm")} required /></label>
      </div>
      {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
      <div><button className="btn" disabled={busy}>{busy ? "Saving..." : "Change password"}</button></div>
    </form>
  );
}

export default function Settings() {
  const { user, token, signOut } = useAuth();
  const nav = useNavigate();
  const [confirmOut, setConfirmOut] = useState(false);
  const [teacher, setTeacher] = useState(null);
  const [teacherError, setTeacherError] = useState("");

  const loadTeacher = useCallback(() => {
    if (!token) { setTeacher(null); setTeacherError(""); return; }
    setTeacherError("");
    api("/teachers/mine", { token }).then(setTeacher).catch((e) => setTeacherError(e.message));
  }, [token]);
  useEffect(() => { loadTeacher(); }, [loadTeacher]);

  return (
    <div className="container narrow section settings-page">
      <div className="settings-head">
        <h1>Settings</h1>
        <p className="muted">Account, teaching, security and notifications</p>
      </div>

      <section className="panel setting-card">
        {user ? (
          <div className="setting-row">
            <div><b>Account</b><small>{user.name} · {user.email}</small></div>
            <Link className="btn btn-outline" to="/profile">Open</Link>
          </div>
        ) : (
          <div className="setting-row">
            <div><b>You are signed out</b><small>Sign in to use your profile and apply to teach.</small></div>
            <div className="row"><Link className="btn" to="/signin">Sign in</Link><Link className="btn btn-outline" to="/signup">Sign up</Link></div>
          </div>
        )}
      </section>

      {user && (
        <section className="panel setting-teach-card">
          {teacherError ? (
            <div className="setting-row">
              <div><b>Could not load your teacher application</b><small>{teacherError}</small></div>
              <button type="button" className="btn btn-outline" onClick={loadTeacher}>Try again</button>
            </div>
          ) : teacher ? (
            <div className="setting-row">
              <div>
                <b>Your teacher application</b>
                <small>Status: <span className={`pill ${teacher.status}`}>{teacher.status}</span></small>
              </div>
              <Link className="btn btn-outline" to="/profile">View or edit</Link>
            </div>
          ) : (
            <div className="setting-row">
              <div>
                <b>Become a teacher</b>
                <small>Apply to teach: choose courses, set your rate and days. After you apply, this shows your status with &ldquo;View or edit&rdquo;.</small>
              </div>
              <Link className="btn btn-accent" to="/become-teacher">Become a teacher</Link>
            </div>
          )}
        </section>
      )}

      {user && (
        <section className="panel setting-card">
          <h2>Change password</h2>
          <ChangePassword />
        </section>
      )}

      {user && <Notifications />}

      <section className="panel setting-card">
        <div className="setting-row">
          <div><b>Help and support</b><small>Questions and contact</small></div>
          <Link className="btn btn-outline" to="/help">Get help</Link>
        </div>
      </section>

      {user && (
        <section className="panel setting-card">
          <div className="setting-row">
            <div><b>Sign out</b><small>This device</small></div>
            <button type="button" className="btn btn-danger-soft" onClick={() => setConfirmOut(true)}>Sign out</button>
          </div>
          <ConfirmDialog
            open={confirmOut}
            title="Sign out of MeroTutor?"
            message="You will need to sign in again to access your profile and bookings."
            confirmLabel="Sign out"
            cancelLabel="Stay signed in"
            onCancel={() => setConfirmOut(false)}
            onConfirm={() => { setConfirmOut(false); signOut(); nav("/"); }}
          />
        </section>
      )}
    </div>
  );
}
