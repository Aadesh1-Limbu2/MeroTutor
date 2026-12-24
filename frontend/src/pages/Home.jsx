import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, apiUrl } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import Icon from "../components/Icons.jsx";
import { useFavorites } from "../lib/useFavorites.js";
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

const quickChips = categories.filter((c) => c.subject);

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

const STATUS_LABEL = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Cancelled",
  completed: "Completed",
};

function MiniTutorCard({ t }) {
  return (
    <article className="home-tutor-mini">
      <div className="home-tutor-mini-head">
        {t.avatarUrl
          ? <img className="avatar avatar-img" src={apiUrl(t.avatarUrl)} alt={`${t.fullName} profile`} loading="lazy" />
          : <span className="avatar home-avatar-solid">{t.fullName?.[0]?.toUpperCase() || "T"}</span>}
        <div className="home-tutor-mini-title">
          <h3>{t.fullName}</h3>
          <p>{(t.courses || []).slice(0, 2).join(" · ") || t.qualification || "Tutor"}</p>
        </div>
      </div>
      {t.verified && (
        <span className="verified-badge"><Icon name="check" size={13} /> Verified</span>
      )}
      <p className="home-tutor-rate">
        {t.rate != null ? `NPR ${t.rate}/hr` : "Rate on request"}
      </p>
      <Link className="btn btn-outline btn-sm home-tutor-btn" to={`/tutors/${t.id}`}>View &amp; book</Link>
    </article>
  );
}

function bookingMeta(b) {
  if (b.status === "accepted") return "Contact your tutor · view details";
  if (b.status === "completed") return "Leave a review";
  const parts = [];
  if (b.preferredDays?.length) parts.push(b.preferredDays.join(", "));
  if (b.preferredTime) parts.push(b.preferredTime);
  if (b.mode) parts.push(b.mode === "online" ? "Online" : "Offline");
  return parts.join(" · ") || "Request submitted";
}

export default function Home() {
  const { user, isNewSignup } = useAuth();
  const { favoriteIds } = useFavorites();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [featured, setFeatured] = useState({ loading: true, items: [], total: 0 });
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    let cancelled = false;
    api("/teachers?limit=12&page=1")
      .then((data) => {
        if (!cancelled) setFeatured({ loading: false, items: data.items || [], total: data.total || 0 });
      })
      .catch(() => {
        if (!cancelled) setFeatured({ loading: false, items: [], total: 0 });
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!user) { setBookings([]); return; }
    let cancelled = false;
    api("/bookings/mine")
      .then((data) => {
        if (!cancelled) setBookings(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setBookings([]);
      });
    return () => { cancelled = true; };
  }, [user]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/tutors?q=${encodeURIComponent(trimmed)}` : "/tutors");
  };

  if (user) {
    const firstName = (user.name || "there").trim().split(/\s+/)[0];
    const topTutors = featured.items.slice(0, 3);
    const savedTutors = featured.items.filter((t) => favoriteIds.includes(String(t.id))).slice(0, 2);
    const pendingCount = bookings.filter((b) => b.status === "pending").length;
    const acceptedCount = bookings.filter((b) => b.status === "accepted").length;
    const completedCount = bookings.filter((b) => b.status === "completed").length;
    const summaryParts = [];
    if (pendingCount) summaryParts.push(`${pendingCount} request${pendingCount === 1 ? "" : "s"} pending`);
    if (acceptedCount) summaryParts.push(`${acceptedCount} accepted`);
    if (completedCount) summaryParts.push(`${completedCount} class${completedCount === 1 ? "" : "es"} completed`);
    const dashboardLink = user.role === "admin" ? "/admin" : "/profile";
    const recentBookings = bookings.slice(0, 3);

    return (
      <div className="home-wrap">
        <div className="container section auth-home">
          <section className="auth-home-hero">
            {isNewSignup ? (
              <>
                <h1>Welcome to MeroTutor, {firstName} 🎉</h1>
                <p>Your account is ready. Here is how to start your first class.</p>
                <div className="row">
                  <Link className="btn btn-accent" to="/tutors">Find your first tutor</Link>
                  <Link className="btn btn-white" to="/profile">Complete profile</Link>
                </div>
              </>
            ) : (
              <>
                <h1>Welcome back, {firstName}</h1>
                <p>{summaryParts.length ? summaryParts.join(" · ") : "Ready for your next class."}</p>
                <div className="row">
                  <Link className="btn btn-accent" to="/tutors">Find a tutor</Link>
                  <Link className="btn btn-white" to={dashboardLink}>My dashboard</Link>
                </div>
              </>
            )}
          </section>

          {isNewSignup && (
            <section className="onboard-steps-grid" aria-label="Getting started">
              <article className="onboard-step-card">
                <h2>1 Complete your profile</h2>
                <p>Add phone, city and photo.</p>
                <Link className="btn btn-outline btn-sm" to="/profile">Edit profile</Link>
              </article>
              <article className="onboard-step-card">
                <h2>2 Find a tutor</h2>
                <p>Filter by subject, city, mode, rate.</p>
                <Link className="btn btn-outline btn-sm" to="/tutors">Browse tutors</Link>
              </article>
              <article className="onboard-step-card">
                <h2>3 Send a request</h2>
                <p>Pick days and time, then track it.</p>
                <Link className="btn btn-outline btn-sm" to="/tutors">Explore</Link>
              </article>
            </section>
          )}

          <section className="search-panel auth-home-search">
            <h2>What do you want to learn?</h2>
            <form className="search-form-row" onSubmit={handleSearch}>
              <div className="search-field-col">
                <label htmlFor="home-search">Search</label>
                <input
                  id="home-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Teacher or subject"
                />
              </div>
              <button type="submit" className="btn btn-accent">Search</button>
            </form>
            <div className="cat-pills">
              {quickChips.map((c) => (
                <Link
                  key={c.label}
                  className="cat-pill"
                  to={`/tutors?subject=${encodeURIComponent(c.subject)}`}
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </section>

          <div className="auth-home-grid">
            <div className="auth-home-main">
              {!isNewSignup && (
                <section className="home-requests-card">
                  <div className="home-card-head">
                    <h2>My requests</h2>
                    {bookings.length > 0 && <Link to="/profile" className="home-view-all small">View all →</Link>}
                  </div>
                  {recentBookings.length > 0 ? (
                    <div className="home-req-list">
                      {recentBookings.map((b) => (
                        <Link to="/profile" className="home-req-row" key={b.id}>
                          <div>
                            <strong>{b.subject} with {b.teacherName || b.studentName}</strong>
                            <small>{bookingMeta(b)}</small>
                          </div>
                          <span className={`pill ${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="muted" style={{ margin: 0 }}>Your requests will appear here.</p>
                  )}
                </section>
              )}

              <section>
                <h2 className="home-h2 auth-home-h2">
                  {isNewSignup ? "Featured teachers" : "Recommended tutors"}
                </h2>
                {topTutors.length > 0 ? (
                  <div className="home-tutor-mini-grid">
                    {topTutors.map((t) => <MiniTutorCard key={t.id} t={t} />)}
                  </div>
                ) : (
                  <div className="panel">
                    <p className="muted" style={{ margin: 0 }}>
                      {featured.loading ? "Loading tutors..." : "No approved tutors available right now."}
                    </p>
                  </div>
                )}
              </section>
            </div>

            <aside className="home-side-stack">
              {isNewSignup ? (
                <section className="home-side-card">
                  <h3>No requests yet</h3>
                  <p className="muted">Your requests will appear here.</p>
                </section>
              ) : (
                <>
                  <section className="home-side-card">
                    <h3>♡ Saved tutors</h3>
                    {savedTutors.length > 0 ? (
                      <ul className="home-saved-list">
                        {savedTutors.map((t) => (
                          <li key={t.id}>
                            <Link to={`/tutors/${t.id}`}>
                              {t.fullName} · {(t.courses || []).slice(0, 1).join("") || "Tutor"}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">Save tutors you like from Find Tutors.</p>
                    )}
                    <Link className="btn btn-outline btn-sm" to="/tutors">View saved</Link>
                  </section>

                  <section className="home-side-card">
                    <h3>Your profile</h3>
                    <p className="muted">
                      {user.phone && user.city ? `${user.city} · Update your details` : "Add your phone, city and photo."}
                    </p>
                    <Link className="btn btn-outline btn-sm" to="/profile">Edit profile</Link>
                  </section>
                </>
              )}

              {user.role === "student" && (
                <section className="teach-promo-card">
                  <h3>Want to teach too?</h3>
                  <p>Share your skills and set your own rate.</p>
                  <Link className="btn btn-accent" to="/become-teacher">Become a teacher</Link>
                </section>
              )}
            </aside>
          </div>
        </div>
      </div>
    );
  }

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
            {featured.items.slice(0, 4).map((t) => <TutorCard key={t.id} t={t} />)}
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
