import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api, apiUrl } from "../api.js";
import Icon from "../components/Icons.jsx";
import Pager from "../components/Pager.jsx";
import { StarDisplay } from "../components/StarRating.jsx";
import { DAYS } from "../components/TeacherForm.jsx";
import { MODE_LABEL } from "./Tutors.jsx";

const TIME_SLOTS = [
  "6:00 AM - 7:00 AM",
  "7:00 AM - 8:00 AM",
  "8:00 AM - 9:00 AM",
  "9:00 AM - 10:00 AM",
  "10:00 AM - 11:00 AM",
  "11:00 AM - 12:00 PM",
  "12:00 PM - 1:00 PM",
  "1:00 PM - 2:00 PM",
  "2:00 PM - 3:00 PM",
  "3:00 PM - 4:00 PM",
  "4:00 PM - 5:00 PM",
  "5:00 PM - 6:00 PM",
  "6:00 PM - 7:00 PM",
  "7:00 PM - 8:00 PM",
  "8:00 PM - 9:00 PM",
  "9:00 PM - 10:00 PM",
];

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
  const [revPage, setRevPage] = useState(1);
  const [reviews, setReviews] = useState({ loading: true, error: "", data: null });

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

  useEffect(() => {
    let cancelled = false;
    setReviews((r) => ({ ...r, loading: true, error: "" }));
    api(`/reviews/teacher/${id}?page=${revPage}&limit=5`)
      .then((d) => { if (!cancelled) setReviews({ loading: false, error: "", data: d }); })
      .catch((e) => { if (!cancelled) setReviews({ loading: false, error: e.message, data: null }); });
    return () => { cancelled = true; };
  }, [id, revPage]);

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

          <div className="panel">
            <h2>Student reviews</h2>
            {reviews.loading && <p className="muted">Loading reviews...</p>}
            {reviews.error && <p className="alert error">{reviews.error}</p>}
            {!reviews.loading && !reviews.error && reviews.data && (
              <>
                {reviews.data.summary.totalReviews === 0 ? (
                  <p className="muted">No reviews yet. Students can leave a review after completing a booking with {t.fullName.split(" ")[0]}.</p>
                ) : (
                  <>
                    <div className="review-summary">
                      <div className="review-avg">
                        <b>{reviews.data.summary.averageRating.toFixed(1)}</b>
                        <StarDisplay rating={reviews.data.summary.averageRating} size={18} />
                        <small className="muted" style={{ display: "block", marginTop: ".2rem" }}>
                          {reviews.data.summary.totalReviews} review{reviews.data.summary.totalReviews === 1 ? "" : "s"}
                        </small>
                      </div>
                      <div className="rating-bars">
                        {[5, 4, 3, 2, 1].map((star) => {
                          const count = reviews.data.summary.distribution[star] || 0;
                          const pct = reviews.data.summary.totalReviews ? (count / reviews.data.summary.totalReviews) * 100 : 0;
                          return (
                            <div className="rating-bar-row" key={star}>
                              <span>{star} ★</span>
                              <div className="rating-bar-track"><div className="rating-bar-fill" style={{ width: `${pct}%` }} /></div>
                              <span>{count}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    {reviews.data.items.map((rv) => (
                      <article className="review-card" key={rv.id}>
                        <div className="app-head">
                          <div>
                            <strong>{rv.title || rv.studentName}</strong>
                            <small style={{ display: "block" }}>{rv.studentName} · {new Date(rv.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</small>
                          </div>
                          <StarDisplay rating={rv.rating} size={15} />
                        </div>
                        <p style={{ marginBottom: 0 }}>{rv.comment}</p>
                      </article>
                    ))}
                    <Pager page={revPage} totalPages={reviews.data.totalPages} onPage={setRevPage} />
                  </>
                )}
              </>
            )}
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
              <label>Preferred time
                <select value={form.preferredTime} onChange={set("preferredTime")}>
                  <option value="">Select a time slot (optional)</option>
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </label>
              <label>Message<textarea rows="4" value={form.message} onChange={set("message")} maxLength={1000} placeholder="Tell the tutor what you want to learn." /></label>
              {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
              <button className="btn btn-accent full" disabled={busy}>{busy ? "Sending..." : "Send request"}</button>
              {msg.type === "ok" && <Link to="/profile" className="muted">View my requests</Link>}
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
