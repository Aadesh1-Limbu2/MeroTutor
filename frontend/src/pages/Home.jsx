import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import Icon from "../components/Icons.jsx";
import { TutorCard } from "./Tutors.jsx";

const categories = [
  { label: "All Subjects", subject: "" },
  { label: "Mathematics", subject: "Mathematics" },
  { label: "Science", subject: "Science" },
  { label: "English", subject: "English" },
  { label: "Nepali", subject: "Nepali" },
  { label: "Web development", subject: "Web development" },
  { label: "IELTS", subject: "IELTS" },
  { label: "Music", subject: "Music" },
];

const features = [
  {
    icon: "shield", color: "blue", title: "Trusted Platform", sub: "Verified Teachers & Coaches",
    text: "Every teacher profile is reviewed by our admin team before appearing in public search.",
  },
  {
    icon: "clock", color: "mint", title: "Easy & Fast", sub: "Find or Apply in Minutes",
    text: "Browse subjects, compare hourly rates, check available days, and send a booking request in clicks.",
  },
  {
    icon: "book", color: "sun", title: "Wide Range", sub: "Academics, Coding & Arts",
    text: "From school Mathematics and Science to IELTS prep, Web development, Music, and Art.",
  },
  {
    icon: "users", color: "violet", title: "Supportive Community", sub: "Learn & Grow Together",
    text: "Study online from home or meet in person across Nepal with flexible schedules.",
  },
];

const steps = [
  { title: "Create an account", text: "Sign up with your email in under a minute." },
  { title: "Find the right tutor", text: "Filter approved tutors by subject, city, mode, and hourly rate." },
  { title: "Start learning", text: "Send a booking request, agree on timing, and begin your class." },
];

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [featured, setFeatured] = useState({ loading: true, items: [], total: 0 });

  useEffect(() => {
    let cancelled = false;
    api("/teachers?limit=4&page=1")
      .then((data) => {
        if (!cancelled) setFeatured({ loading: false, items: data.items || [], total: data.total || 0 });
      })
      .catch(() => {
        if (!cancelled) setFeatured({ loading: false, items: [], total: 0 });
      });
    return () => { cancelled = true; };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/tutors?q=${encodeURIComponent(trimmed)}` : "/tutors");
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="badge"><Icon name="spark" size={16} /> Nepal&apos;s 1-on-1 Tutoring &amp; Coaching Platform</span>
            <h1>Find the Right Tutor for <span className="hl-grad">Every Subject</span></h1>
            <p className="lead">
              Connect with admin-reviewed tutors and coaches across Nepal.
              Learn online from home or in person on a schedule that works for you.
            </p>
            <div className="row">
              <Link className="btn btn-lg" to="/tutors">Find Tutors</Link>
              <Link className="btn btn-ghost btn-lg" to="/signup">Create Account</Link>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <b>{featured.loading ? "—" : featured.total}</b>
                <small>Approved Tutors</small>
              </div>
              <div className="hero-stat">
                <b>Online &amp; Home</b>
                <small>Flexible Classes</small>
              </div>
              <div className="hero-stat">
                <b>Admin Reviewed</b>
                <small>Verified Profiles</small>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="vcard main">
              <div className="vrow">
                <span className="avatar">M</span>
                <div><b>1-on-1 Personalized Classes</b><small>Online or in-person across Nepal</small></div>
              </div>
              <div className="bar"><i style={{ width: "84%" }} /></div>
              <small><span className="online-dot" /> Direct Booking &amp; Verified Reviews</small>
            </div>
            <div className="vcard float f1">
              <Icon name="shield" size={20} /><div><b>Verified Profiles</b><small>Admin-reviewed certificates</small></div>
            </div>
            <div className="vcard float f2">
              <Icon name="video" size={20} /><div><b>Flexible Schedules</b><small>Choose your days &amp; time</small></div>
            </div>
          </div>
        </div>
      </section>

      <section className="container search-panel-wrap">
        <div className="search-panel">
          <div className="search-panel-head">
            <h2>Find Your Ideal Instructor</h2>
            <Link to="/tutors" className="muted" style={{ fontWeight: 700, textDecoration: "none", fontSize: ".9rem" }}>
              Advanced filters →
            </Link>
          </div>
          <form className="search-form-row" onSubmit={handleSearch}>
            <div className="search-input-box">
              <Icon name="search" size={18} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for a teacher or subject (e.g. Math, Web development, English)..."
                aria-label="Search for a teacher or subject"
              />
            </div>
            <button type="submit" className="btn btn-lg">Search</button>
          </form>
          <div className="cat-pills">
            <span className="cat-label">Popular Categories:</span>
            {categories.map((c) => (
              <Link
                key={c.label}
                className={`cat-pill ${!c.subject ? "active" : ""}`}
                to={c.subject ? `/tutors?subject=${encodeURIComponent(c.subject)}` : "/tutors"}
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="center" style={{ maxWidth: 640 }}>
          <span className="eyebrow">Why Choose MeroTutor</span>
          <h2>Designed for Exceptional Learning</h2>
          <p className="muted">Everything students, parents, and teachers need in one clean workspace.</p>
        </div>
        <div className="feature-grid-4">
          {features.map((f) => (
            <article className={`feature-pastel ${f.color}`} key={f.title}>
              <span className={`icon-badge ${f.color}`} style={{ background: "#fff" }}><Icon name={f.icon} /></span>
              <h3>{f.title}</h3>
              <span className="feature-sub">{f.sub}</span>
              <p className="muted" style={{ margin: 0 }}>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container section tight">
        <div className="section-head-row">
          <div>
            <span className="eyebrow">Verified Mentors</span>
            <h2>Featured Teachers</h2>
          </div>
          <Link className="btn btn-ghost btn-sm" to="/tutors">
            View All Teachers <Icon name="arrowRight" size={16} />
          </Link>
        </div>

        <div className="featured-layout">
          <div>
            {featured.items.length > 0 ? (
              <div className="featured-tutors-grid">
                {featured.items.map((t) => <TutorCard key={t.id} t={t} />)}
              </div>
            ) : (
              <div className="panel center-panel">
                <h3>{featured.loading ? "Loading featured tutors..." : "Tutors are ready to help"}</h3>
                <p className="muted" style={{ marginBottom: "1rem" }}>
                  {featured.loading
                    ? "Fetching approved teachers from the directory."
                    : "Explore all approved tutors by subject, city, and hourly rate."}
                </p>
                <Link className="btn" to="/tutors">Browse All Tutors</Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="container section">
          <h2 className="center">How it works</h2>
          <ol className="steps">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="step-n">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container section">
        <div className="cta-banner" style={{ marginBottom: 0 }}>
          <h2>Ready to start learning?</h2>
          <p>Create a free student account and book your first session in minutes.</p>
          <div className="row center-row">
            <Link className="btn btn-white btn-lg" to="/signup">Create free account</Link>
            <Link className="btn btn-outline-white btn-lg" to="/tutors">Browse tutors</Link>
          </div>
        </div>
      </section>
    </>
  );
}
