import { useState } from "react";
import Icon from "./Icons.jsx";

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MODES = [
  { v: "online", label: "Online", hint: "Video classes from anywhere", icon: "video" },
  { v: "offline", label: "Offline", hint: "In person, near you", icon: "pin" },
  { v: "both", label: "Both", hint: "Online and in person", icon: "globe" },
];
const s = (v) => (v === null || v === undefined ? "" : String(v));

// Shared by "Become a Teacher" (create) and "Profile > Edit application" (update)
export default function TeacherForm({ initial = {}, onSubmit, submitLabel = "Submit application", onCancel, reviewNotice = false }) {
  const [form, setForm] = useState({
    fullName: s(initial.fullName), email: s(initial.email), phone: s(initial.phone), mode: initial.mode || "online",
    city: s(initial.city), experience: s(initial.experience), qualification: s(initial.qualification),
    institution: s(initial.institution), fieldOfStudy: s(initial.fieldOfStudy), graduationYear: s(initial.graduationYear),
    rate: s(initial.rate), availability: initial.availability || [], languages: s(initial.languages),
    bio: s(initial.bio), methodology: s(initial.methodology),
  });
  const [courses, setCourses] = useState(initial.courses || []);
  const [courseText, setCourseText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleDay = (d) =>
    setForm({ ...form, availability: form.availability.includes(d) ? form.availability.filter((x) => x !== d) : [...form.availability, d] });

  const addCourse = () => {
    const c = courseText.trim().replace(/,$/, "");
    if (c && !courses.some((x) => x.toLowerCase() === c.toLowerCase())) setCourses([...courses, c]);
    setCourseText("");
  };
  const onCourseKey = (e) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addCourse(); }
    if (e.key === "Backspace" && !courseText && courses.length) setCourses(courses.slice(0, -1));
  };

  const needsCity = form.mode === "offline" || form.mode === "both";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const finalCourses = [...courses];
    const pending = courseText.trim().replace(/,$/, "");
    if (pending && !finalCourses.some((x) => x.toLowerCase() === pending.toLowerCase())) finalCourses.push(pending);
    if (!finalCourses.length) return setError("Add at least one course you can teach.");
    setBusy(true);
    try { await onSubmit({ ...form, courses: finalCourses }); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form className="form" onSubmit={submit}>
      {reviewNotice && (
        <p className="alert info">
          Changing your name, qualification, experience, courses or bio sends your profile back to an admin for review,
          and it stays hidden from Find Tutors until it is approved. Other changes (rate, days, city, phone) apply right away.
        </p>
      )}
      <section className="panel">
        <h2><span className="num">1</span> About you</h2>
        <div className="two">
          <label>Full name *<input value={form.fullName} onChange={set("fullName")} required /></label>
          <label>Email *<input type="email" value={form.email} onChange={set("email")} required /></label>
        </div>
        <div className="two">
          <label>Phone<input value={form.phone} onChange={set("phone")} placeholder="98XXXXXXXX" /></label>
          <label>Languages you teach in<input value={form.languages} onChange={set("languages")} placeholder="Nepali, English" /></label>
        </div>
        <div className="two">
          <label>Highest qualification<input value={form.qualification} onChange={set("qualification")} placeholder="BCA, +2 Science..." /></label>
          <label>Years of experience<input type="number" min="0" max="80" value={form.experience} onChange={set("experience")} /></label>
        </div>
        <div className="two">
          <label>Institution name<input value={form.institution} onChange={set("institution")} placeholder="e.g. Tribhuvan University" /></label>
          <label>Field of study<input value={form.fieldOfStudy} onChange={set("fieldOfStudy")} placeholder="e.g. Computer Science" /></label>
        </div>
        <label>Graduation year<input type="number" min="1950" max="2100" value={form.graduationYear} onChange={set("graduationYear")} placeholder="e.g. 2022" /></label>
      </section>

      <section className="panel">
        <h2><span className="num">2</span> What you will teach</h2>
        <label>Courses to teach *
          <div className="tags" onClick={(e) => e.currentTarget.querySelector("input")?.focus()}>
            {courses.map((c) => (
              <span className="tag" key={c}>
                {c}
                <button type="button" aria-label={`Remove ${c}`} onClick={() => setCourses(courses.filter((x) => x !== c))}>×</button>
              </span>
            ))}
            <input value={courseText} onChange={(e) => setCourseText(e.target.value)} onKeyDown={onCourseKey}
              onBlur={addCourse} placeholder={courses.length ? "Add another..." : "Type a course and press Enter"} />
          </div>
          <small>Example: Mathematics, Physics, Web development.</small>
        </label>
        <label>About you
          <textarea rows="4" value={form.bio} onChange={set("bio")} placeholder="How do you teach? What can students expect from your classes?" />
        </label>
        <label>Teaching methodology
          <textarea rows="3" value={form.methodology} onChange={set("methodology")} placeholder="Describe your lesson structure, practice exercises, or exam prep approach." />
        </label>
      </section>

      <section className="panel">
        <h2><span className="num">3</span> How you will teach</h2>
        <div className="mode-grid" role="radiogroup" aria-label="Teaching mode">
          {MODES.map((m) => (
            <label key={m.v} className={`mode ${form.mode === m.v ? "selected" : ""}`}>
              <input type="radio" name="mode" value={m.v} checked={form.mode === m.v} onChange={set("mode")} />
              <Icon name={m.icon} size={26} />
              <b>{m.label}</b>
              <small>{m.hint}</small>
            </label>
          ))}
        </div>
        {needsCity && (
          <label>City or area for offline classes *
            <input value={form.city} onChange={set("city")} placeholder="Birtamode, Jhapa" />
          </label>
        )}
        <label>Rate per hour (NPR)
          <input type="number" min="0" value={form.rate} onChange={set("rate")} placeholder="500" />
        </label>
      </section>

      <section className="panel">
        <h2><span className="num">4</span> Days you are available</h2>
        <div className="days">
          {DAYS.map((d) => (
            <button type="button" key={d} className={`day ${form.availability.includes(d) ? "on" : ""}`}
              onClick={() => toggleDay(d)} aria-pressed={form.availability.includes(d)}>{d}</button>
          ))}
        </div>
      </section>

      {error && <p className="alert error">{error}</p>}
      <div className="row">
        <button className="btn btn-lg" disabled={busy}>{busy ? "Saving..." : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost btn-lg" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
