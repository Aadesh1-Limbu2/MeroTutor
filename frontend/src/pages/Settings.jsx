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
      <Toggle label="Email updates" hint="Booking updates, application status, and certificate verification." checked={user.emailUpdates} disabled={busy} onChange={() => flip("emailUpdates")} />
      <Toggle label="Class reminders" hint="Get reminded before a class starts." checked={user.classReminders} disabled={busy} onChange={() => flip("classReminders")} />
      <p className="muted small">Your choices are saved to your account. Important security emails (such as password changes and resets) are always sent.</p>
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
    <div className="container narrow section">
      <h1>Settings</h1>

      <section className="panel">
        <h2>Account</h2>
        {user ? (
          <>
            <div className="setting-row">
              <div><b>{user.name}</b><small>{user.email}</small></div>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmOut(true)}>Sign out</button>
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
          </>
        ) : (
          <div className="setting-row">
            <div><b>You are signed out</b><small>Sign in to use your profile and apply to teach.</small></div>
            <div className="row"><Link className="btn" to="/signin">Sign in</Link><Link className="btn btn-ghost" to="/signup">Sign up</Link></div>
          </div>
        )}
        <div className="setting-row">
          <div><b>Profile</b><small>Update your name, phone and city.</small></div>
          <Link className="btn btn-ghost" to="/profile">Open</Link>
        </div>
      </section>

      <section className="panel">
        <h2>Teaching</h2>
        {teacherError ? (
          <div className="setting-row">
            <div><b>Could not load your teacher application</b><small>{teacherError}</small></div>
            <button className="btn btn-ghost" onClick={loadTeacher}>Try again</button>
          </div>
        ) : teacher ? (
          <div className="setting-row">
            <div>
              <b>Your teacher application</b>
              <small>Status: <span className={`pill ${teacher.status}`}>{teacher.status}</span></small>
            </div>
            <Link className="btn btn-ghost" to="/profile">View or edit</Link>
          </div>
        ) : (
          <div className="setting-row">
            <div><b>Become a teacher</b><small>Share your courses, set your rate and teach online or offline.</small></div>
            <Link className="btn" to="/become-teacher">Become a Teacher</Link>
          </div>
        )}
      </section>

      {user && (
        <section className="panel">
          <h2>Change password</h2>
          <ChangePassword />
        </section>
      )}

      {user && (
        <section className="panel">
          <h2>Notifications</h2>
          <Notifications />
        </section>
      )}

      <section className="panel">
        <h2>Help and support</h2>
        <div className="setting-row">
          <div><b>Help and support</b><small>Read common answers or message our team.</small></div>
          <Link className="btn btn-ghost" to="/help">Get help</Link>
        </div>
      </section>
    </div>
  );
}
