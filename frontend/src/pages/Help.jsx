import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api } from "../api.js";

export default function Help() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => { if (user) setForm((f) => ({ ...f, name: user.name, email: user.email })); }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg({ type: "", text: "" });
    try {
      const r = await api("/support", { method: "POST", body: form });
      setMsg({ type: "ok", text: r.message });
      setForm((f) => ({ ...f, message: "" }));
    } catch (err) { setMsg({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };

  return (
    <div className="container narrow section">
      <h1>Help and support</h1>
      <section className="panel">
        <h2>Common questions</h2>
        <details>
          <summary>How do I become a teacher?</summary>
          <p>Open <Link to="/settings">Settings</Link>, find the Teaching section and press Become a Teacher. Fill in the form and submit. An admin reviews every application.</p>
        </details>
        <details>
          <summary>Can I teach both online and offline?</summary>
          <p>Yes. Choose Both as the teaching mode and add your city for in-person classes.</p>
        </details>
        <details>
          <summary>How do I change my personal details?</summary>
          <p>Open your profile (click your name at the top right), edit your information and select Save changes.</p>
        </details>
        <details>
          <summary>How do I edit my teacher application?</summary>
          <p>Open your profile and press Edit application. Rate, available days, city and contact details change right away. If you change your name, qualification, experience, courses or bio, an admin reviews your profile again and it stays hidden from Find Tutors until approved.</p>
        </details>
        <details>
          <summary>My application was rejected. What now?</summary>
          <p>Your profile shows the reason the admin gave. Edit the application to fix it and save. It then goes back to review.</p>
        </details>
        <details>
          <summary>How do I change my password?</summary>
          <p>Open Settings and use the Change password form. Other devices where you were signed in are signed out.</p>
        </details>
      </section>
      <form className="form panel" onSubmit={submit}>
        <h2>Message our team</h2>
        <div className="two">
          <label>Name<input value={form.name} onChange={set("name")} /></label>
          <label>Email *<input type="email" value={form.email} onChange={set("email")} required /></label>
        </div>
        <label>Message *<textarea rows="4" value={form.message} onChange={set("message")} required /></label>
        {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
        <button className="btn" disabled={busy}>{busy ? "Sending..." : "Send message"}</button>
      </form>
    </div>
  );
}
