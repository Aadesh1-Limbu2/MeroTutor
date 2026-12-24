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
  { title: "Trusted Platform", text: "Every teacher profile is reviewed by an admin." },
  { title: "Easy & Fast", text: "Compare rates and days, book in a few clicks." },
  { title: "Wide Range", text: "School subjects, coding, IELTS, music and art." },
  { title: "Supportive Community", text: "Learn online or in person across Nepal." },
];

const steps = [
  { title: "Create an account", text: "Sign up with your email." },
  { title: "Find the right tutor", text: "Filter by subject, city, mode, rate." },
  { title: "Start learning", text: "Send a request and agree timing." },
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
    <div className="home-wrap">
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="badge">Nepal&apos;s 1-on-1 tutoring platform</span>
            <h1>Find the right tutor for every subject</h1>
            <p className="lead">Admin-reviewed tutors, online from home or in person.</p>
            <div className="row">
              <Link className="btn btn-lg" to="/tutors">Find Tutors</Link>
              <Link className="btn btn-ghost btn-lg" to="/signup">Create Account</Link>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <b>{featured.loading ? "—" : featured.total}</b>
                <small>Approved tutors</small>
              </div>
              <div className="hero-stat">
                <b>Online &amp; Home</b>
                <small>Flexible classes</small>
              </div>
              <div className="hero-stat">
                <b>Admin Reviewed</b>
                <small>Verified profiles</small>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-summary-card">
              <h3>1-on-1 personalised classes</h3>
              <p className="muted small" style={{ marginBottom: "1rem" }}>Direct booking &amp; verified reviews</p>
              <div className="row" style={{ flexDirection: "column", alignItems: "flex-start", gap: ".6rem" }}>
                <span className="verified-badge"><Icon name="check" size={14} /> Admin-reviewed certificates</span>
                <span className="verified-badge">Choose your days &amp; time</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container home-section">
        <div className="search-panel">
          <h2>Find your ideal instructor</h2>
          <form className="search-form-row" onSubmit={handleSearch}>
            <div className="search-field-col">
              <label htmlFor="home-search">Teacher or subject</label>
              <input
                id="home-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Math, Web development, English"
              />
            </div>
            <button type="submit" className="btn btn-accent">Search</button>
          </form>
          <div className="cat-pills">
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
          <Link to="/tutors" className="adv-link">Advanced filters →</Link>
        </div>
      </section>

      <section className="container home-section">
        <h2 className="home-h2">Why choose MeroTutor</h2>
        <div className="feature-grid-4">
          {features.map((f) => (
            <article className="feature-card-figma" key={f.title}>
              <h3>{f.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container home-section">
        <div className="section-head-row">
          <h2 className="home-h2">
            Featured teachers · <Link to="/tutors" className="home-view-all">View all →</Link>
          </h2>
        </div>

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
      </section>

      <section className="container home-section">
        <h2 className="home-h2">How it works</h2>
        <ol className="steps-figma">
          {steps.map((s, i) => (
            <li className="step-card-figma" key={s.title}>
              <h3>{i + 1}&nbsp;&nbsp;{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container home-section">
        <div className="cta-banner-figma">
          <h2>Ready to start learning?</h2>
          <p>Create a free student account and book your first session.</p>
          <div className="row">
            <Link className="btn btn-accent" to="/signup">Create free account</Link>
            <Link className="btn btn-ghost" to="/tutors">Browse tutors</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
