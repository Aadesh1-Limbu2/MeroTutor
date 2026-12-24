import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api } from "../api.js";
import Icon from "../components/Icons.jsx";
import RequireAuth from "../components/RequireAuth.jsx";
import TeacherForm from "../components/TeacherForm.jsx";

function Content() {
  const { token, user } = useAuth();
  const nav = useNavigate();
  const [existing, setExisting] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const load = useCallback(() => {
    setState("loading"); setError("");
    api("/teachers/mine", { token })
      .then((a) => { setExisting(a); setState("ready"); })
      .catch((e) => { setError(e.message); setState("error"); });
  }, [token]);
  useEffect(() => { load(); }, [load]);

  if (state === "loading") return <div className="container section">Loading...</div>;
  if (state === "error")
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <h1>Become a teacher</h1>
          <p className="alert error">{error}</p>
          <button className="btn" onClick={load}>Try again</button>
        </div>
      </div>
    );

  if (existing || done)
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <span className="icon-badge mint big"><Icon name="check" size={30} /></span>
          <h1>{done ? "Application sent" : "You already applied"}</h1>
          <p className="muted">An admin will review it. You will appear in Find Tutors once it is approved. You can track and edit it on your profile.</p>
          <Link className="btn" to="/profile">View status on profile</Link>
        </div>
      </div>
    );

  return (
    <div className="container section teach-page">
      <section className="teach-hero">
        <span className="teach-hero-pill">Teach on MeroTutor</span>
        <h1>Share what you know.<br />Earn on your schedule.</h1>
        <p>About five minutes · Choose your courses · Set your rate · Online or in person</p>
      </section>

      <div className="teach-layout">
        <aside className="teach-sidebar">
          <div className="panel teach-steps-card">
            <h3>Your application</h3>
            <ol className="teach-steps-list">
              <li className="active">1 About you</li>
              <li>2 What you will teach</li>
              <li>3 How you will teach</li>
              <li>4 Available days</li>
            </ol>
          </div>

          <div className="teach-next-card">
            <h3>What happens next</h3>
            <ol>
              <li>Submit your application</li>
              <li>An admin reviews it</li>
              <li>Approved: you appear in Find Tutors</li>
            </ol>
            <p>Track or edit it from your Dashboard. Upload a certificate there to earn a Verified badge.</p>
          </div>
        </aside>

        <div className="teach-main">
          <TeacherForm
            initial={{ fullName: user.name, email: user.email, phone: user.phone, city: user.city }}
            onCancel={() => nav(-1)}
            onSubmit={async (payload) => { await api("/teachers/apply", { method: "POST", token, body: payload }); setDone(true); }}
          />
        </div>
      </div>
    </div>
  );
}

export default function BecomeTeacher() {
  return (
    <RequireAuth from="/become-teacher" title="Become a teacher" message="Sign in first so we can save your application.">
      <Content />
    </RequireAuth>
  );
}
