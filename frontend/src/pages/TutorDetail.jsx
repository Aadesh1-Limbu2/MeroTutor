import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api, apiUrl } from "../api.js";
import Icon from "../components/Icons.jsx";
import { DAYS } from "../components/TeacherForm.jsx";
import { MODE_LABEL } from "./Tutors.jsx";

export default function TutorDetail() {
  const { id } = useParams();
  const location = useLocation();
  const { token, user } = useAuth();
  const [t, setT] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ subject: "", mode: "online", preferredDays: [], preferredTime: "", message: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLoading(true); setError(""); setT(null);
    api(`/teachers/${id}`, { token })
      .then((d) => {
        setT(d);
        setForm((f) => ({ ...f, subject: d.courses[0] || "", mode: d.mode === "offline" ? "offline" : "online" }));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, token]);

  if (loading) return <div className="container section">Loading...</div>;
  if (error || !t)
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <h1>Tutor not found</h1>
          <p className="muted">{error || "This tutor is not available."}</p>
          <Link className="btn" to="/tutors">Back to Find Tutors</Link>
        </div>
      </div>
    );

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleDay = (d) =>
    setForm({ ...form, preferredDays: form.preferredDays.includes(d) ? form.preferredDays.filter((x) => x !== d) : [...form.preferredDays, d] });

  const submit = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" }); setBusy(true);
    try {
      const res = await api("/bookings", { method: "POST", token, body: { teacherId: t.id, ...form } });
      setMsg({ type: "ok", text: res?.message || `Request sent to ${t.fullName} for ${form.subject}. Track it on your profile.` });
      setForm({ ...form, message: "" });
    } catch (err) { setMsg({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };

  const modes = t.mode === "both" ? ["online", "offline"] : [t.mode];

  return (
    <div className="container section tight detail-wrap">
      <Link to="/tutors" className="back">← All tutors</Link>
      <div className="detail-grid">
        <div>
          <div className="panel">
            <div className="tutor-top big">
              {t.avatarUrl
                ? <img className="avatar lg avatar-img" src={apiUrl(t.avatarUrl)} alt={`${t.fullName} profile`} />
                : <span className="avatar lg">{t.fullName[0]?.toUpperCase()}</span>}
              <div>
                <div className="row" style={{ gap: ".5rem" }}>
                  <h1 style={{ marginBottom: 0 }}>{t.fullName}</h1>
                  {t.verified && <span className="verified-badge"><Icon name="check" size={13} /> Verified</span>}
                </div>
                <p className="muted">{t.qualification || "Teacher"}{t.experience ? ` · ${t.experience} year${t.experience === 1 ? "" : "s"} of experience` : ""}</p>
              </div>
            </div>
            <div className="tag-list">{t.courses.map((c) => <span className="tag static" key={c}>{c}</span>)}</div>
            {t.bio && <><h2 className="sub">About</h2><p>{t.bio}</p></>}
            {t.methodology && <><h2 className="sub">Teaching methodology</h2><p>{t.methodology}</p></>}
          </div>

          <div className="panel">
            <h2>Details</h2>
            <dl className="facts">
              <div><dt>Teaching mode</dt><dd>{MODE_LABEL[t.mode]}</dd></div>
              {t.city && <div><dt>City</dt><dd>{t.city}</dd></div>}
              {(t.institution || t.fieldOfStudy || t.graduationYear) && (
                <div>
                  <dt>Education</dt>
                  <dd>{[t.institution, t.fieldOfStudy, t.graduationYear].filter(Boolean).join(" · ")}</dd>
                </div>
              )}
              <div><dt>Rate</dt><dd>{t.rate != null ? `NPR ${t.rate} per hour` : "Not set"}</dd></div>
              {t.languages && <div><dt>Languages</dt><dd>{t.languages}</dd></div>}
              <div><dt>Available days</dt><dd>{t.availability.length ? <span className="mini-days">{t.availability.map((d) => <span key={d}>{d}</span>)}</span> : "Not set"}</dd></div>
            </dl>
          </div>
        </div>

        <aside className="panel book-box">
          <h2>Contact / Book tutor</h2>
          {t.isOwn ? (
            <p className="alert ok">This is your own public profile. You can edit it from your profile page.</p>
          ) : !user ? (
            <>
              <p className="muted">Sign in to send a class request to {t.fullName.split(" ")[0]}.</p>
              <div className="row">
                <Link className="btn" to="/signin" state={{ from: location.pathname }}>Sign in</Link>
                <Link className="btn btn-ghost" to="/signup" state={{ from: location.pathname }}>Create account</Link>
              </div>
            </>
          ) : (
            <form className="form" onSubmit={submit}>
              <label>Subject
                <select value={form.subject} onChange={set("subject")}>{t.courses.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <label>Class mode
                <select value={form.mode} onChange={set("mode")}>{modes.map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}</select>
              </label>
              <fieldset>
                <legend>Preferred days</legend>
                {t.availability.length > 0 && (
                  <small className="muted" style={{ display: "block", marginBottom: ".35rem" }}>
                    Tutor is available on: {t.availability.join(", ")}
                  </small>
                )}
                <div className="days">
                  {DAYS.map((d) => {
                    const available = t.availability.length === 0 || t.availability.includes(d);
                    return (
                      <button type="button" key={d} className={`day ${form.preferredDays.includes(d) ? "on" : ""}`}
                        disabled={!available}
                        title={!available ? `${t.fullName} is not available on ${d}` : undefined}
                        onClick={() => toggleDay(d)} aria-pressed={form.preferredDays.includes(d)}>{d}</button>
                    );
                  })}
                </div>
              </fieldset>
              <label>Preferred time<input value={form.preferredTime} onChange={set("preferredTime")} placeholder="e.g. 5:00 PM to 6:00 PM" maxLength={50} /></label>
              <label>Message<textarea rows="4" value={form.message} onChange={set("message")} maxLength={1000} placeholder="Tell the tutor what you want to learn." /></label>
              {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
              <button className="btn full" disabled={busy}>{busy ? "Sending..." : "Send request"}</button>
              {msg.type === "ok" && <Link to="/profile" className="muted">View my requests</Link>}
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
