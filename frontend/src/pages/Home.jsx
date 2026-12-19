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
  { title: "Choose what you need", text: "Pick a subject to learn, or apply to teach one." },
  { title: "Start learning or teaching", text: "Agree on timing and mode, then begin your first class." },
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
        <div className="blob b1" /><div className="blob b2" />
        <div className="container hero-grid">
          <div>
            <span className="badge"><Icon name="spark" size={16} /> Nepal&apos;s 1-on-1 Tutoring &amp; Coaching Platform</span>
            <h1>Find the Perfect Teacher or <span className="hl-grad">Share Your Skills!</span></h1>
            <p className="lead">
              Learn from verified tutors and coaches across Nepal, or become a teacher and inspire others.
              Study online from home or meet in person on your own schedule.
            </p>
            <div className="row">
              <Link className="btn btn-lg" to="/tutors">Find a Teacher</Link>
              <Link className="btn btn-ghost btn-lg" to="/become-teacher">Become a Teacher</Link>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <b>{featured.total > 0 ? `${featured.total}+` : "1,800+"}</b>
                <small>{featured.total > 0 ? "Active Tutors" : "Verified Tutors"}</small>
              </div>
              <div className="hero-stat">
                <b>4.9 ★</b>
                <small>Average Rating</small>
              </div>
              <div className="hero-stat">
                <b>Online &amp; Home</b>
                <small>Flexible Classes</small>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="vcard main">
              <div className="vrow">
                <span className="avatar">P</span>
                <div><b>Mathematics · Class 10</b><small>Online &amp; Kathmandu · NPR 800/hr</small></div>
              </div>
              <div className="bar"><i style={{ width: "82%" }} /></div>
              <small><span className="online-dot" /> Top Rated Mentors · Admin Verified</small>
            </div>
            <div className="vcard float f1">
              <Icon name="pin" size={20} /><div><b>Web development</b><small>Online &amp; In-person</small></div>
            </div>
            <div className="vcard float f2">
              <Icon name="video" size={20} /><div><b>Active Learners</b><small>1-on-1 live sessions</small></div>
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

          <aside className="faculty-card">
            <span className="icon-badge blue" style={{ background: "#fff" }}><Icon name="cap" /></span>
            <span className="eyebrow" style={{ display: "block" }}>Join Our Faculty</span>
            <h3>Ready to Share Your Knowledge?</h3>
            <p className="muted">Turn your expertise into income and mentor students across Nepal.</p>
            <ul className="faculty-list">
              <li><Icon name="check" size={18} /> Set your own hourly teaching fees</li>
              <li><Icon name="check" size={18} /> Flexible online or in-person schedule</li>
              <li><Icon name="check" size={18} /> 100% free application with zero fees</li>
            </ul>
            <Link className="btn full" to="/become-teacher">
              Apply Now <Icon name="arrowRight" size={16} />
            </Link>
          </aside>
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
          <h2>Ready to teach or learn?</h2>
          <p>Join MeroTutor today. It is free and takes about a minute.</p>
          <div className="row center-row">
            <Link className="btn btn-white btn-lg" to="/signup">Create free account</Link>
            <Link className="btn btn-outline-white btn-lg" to="/become-teacher">Become a teacher</Link>
          </div>
        </div>
      </section>
    </>
  );
}
