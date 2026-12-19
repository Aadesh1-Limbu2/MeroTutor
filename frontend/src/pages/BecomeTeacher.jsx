import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api } from "../api.js";
import Icon from "../components/Icons.jsx";
import RequireAuth from "../components/RequireAuth.jsx";
import TeacherForm from "../components/TeacherForm.jsx";

function Content() {
  const { token, user } = useAuth();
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
    <>
      <section className="page-head">
        <div className="container narrow">
          <h1>Become a teacher</h1>
          <p className="lead">Share what you know and earn on your own schedule. Fill in the form below. It takes about five minutes.</p>
          <ul className="perks">
            <li><Icon name="check" size={18} /> Choose your own courses</li>
            <li><Icon name="check" size={18} /> Set your own rate</li>
            <li><Icon name="check" size={18} /> Teach online or in person</li>
          </ul>
        </div>
      </section>
      <div className="container narrow section tight">
        <TeacherForm
          initial={{ fullName: user.name, email: user.email, phone: user.phone, city: user.city }}
          onSubmit={async (payload) => { await api("/teachers/apply", { method: "POST", token, body: payload }); setDone(true); }}
        />
      </div>
    </>
  );
}

export default function BecomeTeacher() {
  return (
    <RequireAuth from="/become-teacher" title="Become a teacher" message="Sign in first so we can save your application.">
      <Content />
    </RequireAuth>
  );
}
