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
    <div className="container section help-page">
      <section className="help-hero">
        <div className="help-hero-copy">
          <span className="help-eyebrow">MEROTUTOR HELP CENTER</span>
          <h1>Help and support</h1>
          <p>Common questions and messages to our team</p>
        </div>
        <div className="help-emblem" aria-hidden="true">
          <span className="help-emblem-ring help-emblem-ring-outer" />
          <span className="help-emblem-ring help-emblem-ring-inner" />
          <span className="help-emblem-dot help-emblem-dot-amber" />
          <span className="help-emblem-dot help-emblem-dot-mint" />
          <span className="help-emblem-badge">?</span>
        </div>
      </section>

      <div className="help-grid">
        <section className="help-faq-col">
          <div className="help-section-head">
            <h2>Frequently asked questions</h2>
            <p>Find answers about tutoring, applications, and your account.</p>
          </div>
          <div className="faq-card">
            <details className="faq-item">
              <summary>
                <span>How do I find and book a tutor?</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>Open <Link to="/tutors">Find Tutors</Link>, filter by subject, city, mode or rate, open a tutor profile and send a booking request.</p>
            </details>
            <details className="faq-item">
              <summary>
                <span>Can I teach both online and offline?</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>Yes. Choose Both as the teaching mode and add your city for in-person classes.</p>
            </details>
            <details className="faq-item">
              <summary>
                <span>How do I change my personal details?</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>Open your profile (click your name at the top right), edit your information and select Save changes.</p>
            </details>
            <details className="faq-item">
              <summary>
                <span>How do I edit my teacher application?</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>Open your profile and press Edit application. Rate, available days, city and contact details change right away. If you change your name, qualification, experience, courses or bio, an admin reviews your profile again and it stays hidden from Find Tutors until approved.</p>
            </details>
            <details className="faq-item">
              <summary>
                <span>My application was rejected. What now?</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>Your profile shows the reason the admin gave. Edit the application to fix it and save. It then goes back to review.</p>
            </details>
            <details className="faq-item">
              <summary>
                <span>How do I change my password?</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>Open Settings and use the Change password form. Other devices where you were signed in are signed out.</p>
            </details>
          </div>
        </section>

        <form className="form help-form-card" onSubmit={submit}>
          <div className="help-form-head">
            <h2>Message our team</h2>
            <p>Support 7 days a week</p>
          </div>
          <label>Name<input placeholder="Your name" value={form.name} onChange={set("name")} /></label>
          <label>Email *<input type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required /></label>
          <label>Message *<textarea rows="4" placeholder="How can we help?" value={form.message} onChange={set("message")} required /></label>
          {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
          <button className="btn btn-block" disabled={busy}>{busy ? "Sending..." : "Send message"}</button>
        </form>
      </div>
    </div>
  );
}
