import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, apiUrl } from "../api.js";
import Icon from "../components/Icons.jsx";
import Pager from "../components/Pager.jsx";
import { useFavorites } from "../lib/useFavorites.js";

export const MODE_LABEL = { online: "Online", offline: "Offline", both: "Online & offline" };
const KEYS = ["q", "subject", "city", "mode", "maxRate"];
const PAGE_SIZE = 12;

export function TutorCard({ t }) {
  const { isFavorite, toggle } = useFavorites();
  const fav = isFavorite(t.id);
  const handleFav = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggle(t.id);
  };

  return (
    <Link to={`/tutors/${t.id}`} className="tutor-card">
      <div className="tutor-card-head">
        <div className="tutor-top">
          {t.avatarUrl
            ? <img className="avatar avatar-img" src={apiUrl(t.avatarUrl)} alt={`${t.fullName} profile`} loading="lazy" />
            : <span className="avatar">{t.fullName?.[0]?.toUpperCase()}</span>}
          <div>
            <h3>{t.fullName}</h3>
            <small>{t.qualification || "Teacher"}{t.experience ? ` · ${t.experience} yr${t.experience === 1 ? "" : "s"} experience` : ""}</small>
          </div>
        </div>
        <button
          type="button"
          className={`fav-btn ${fav ? "on" : ""}`}
          onClick={handleFav}
          aria-label={fav ? `Remove ${t.fullName} from saved` : `Save ${t.fullName}`}
          aria-pressed={fav}
          title={fav ? "Saved" : "Save tutor"}
        >
          <Icon name="heart" size={16} />
        </button>
      </div>
      <div className="row" style={{ gap: ".4rem" }}>
        {t.verified && <span className="verified-badge"><Icon name="check" size={13} /> Verified</span>}
        {t.rate != null && <span className="tutor-price">NPR {t.rate}/hr</span>}
      </div>
      {t.bio && <p className="tutor-bio">{t.bio}</p>}
      <div className="tag-list">
        {t.courses.slice(0, 4).map((c) => <span className="tag static" key={c}>{c}</span>)}
        {t.courses.length > 4 && <span className="tag static">+{t.courses.length - 4}</span>}
      </div>
      <ul className="meta">
        <li><Icon name={t.mode === "offline" ? "pin" : "video"} size={16} /> {MODE_LABEL[t.mode]}</li>
        {t.city && <li><Icon name="pin" size={16} /> {t.city}</li>}
        {t.rate == null && <li><Icon name="rupee" size={16} /> Rate not set</li>}
      </ul>
      {t.availability.length > 0 && (
        <div className="mini-days" aria-label="Available days">
          {t.availability.map((d) => <span key={d}>{d}</span>)}
        </div>
      )}
      <span className="card-link">View profile and book</span>
    </Link>
  );
}

export default function Tutors() {
  const [params, setParams] = useSearchParams();
  const f = Object.fromEntries(KEYS.map((k) => [k, params.get(k) || ""]));
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const [state, setState] = useState({ loading: true, error: "", data: { items: [], total: 0, totalPages: 1 } });
  const [savedOnly, setSavedOnly] = useState(false);
  const { isFavorite } = useFavorites();

  // changing a filter goes back to page 1
  const setF = (k, v) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    p.delete("page");
    setParams(p, { replace: true });
  };
  const setPage = useCallback((n) => {
    const p = new URLSearchParams(params);
    if (n > 1) p.set("page", String(n)); else p.delete("page");
    setParams(p);
  }, [params, setParams]);
  const hasFilters = KEYS.some((k) => f[k]);

  const query = new URLSearchParams([...KEYS.filter((k) => f[k]).map((k) => [k, f[k]]), ["page", String(page)], ["limit", String(PAGE_SIZE)]]).toString();
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: "" }));
    const timer = setTimeout(() => {
      api(`/teachers?${query}`)
        .then((data) => { if (!cancelled) setState({ loading: false, error: "", data }); })
        .catch((err) => !cancelled && setState({ loading: false, error: err.message, data: { items: [], total: 0, totalPages: 1 } }));
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  // a page number that no longer exists (for example after filters changed elsewhere) falls back to the last page
  const data = state.data || { items: [], total: 0, totalPages: 1 };
  const items = Array.isArray(data.items) ? data.items : [];
  useEffect(() => {
    if (!state.loading && !state.error && items.length === 0 && data.total > 0 && page > data.totalPages) setPage(data.totalPages);
  }, [state.loading, state.error, items.length, data.total, data.totalPages, page, setPage]);

  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1>Find a tutor</h1>
          <p className="lead">Search approved teachers by subject, city, mode and price.</p>
        </div>
      </section>

      <div className="container section tight tutors-layout">
        <aside className="panel filters-sidebar" aria-label="Tutor filters">
          <h2>Filters</h2>
          <div className="form">
            <label>Subject<input value={f.subject} onChange={(e) => setF("subject", e.target.value)} placeholder="e.g. Mathematics" /></label>
            <label>City<input value={f.city} onChange={(e) => setF("city", e.target.value)} placeholder="e.g. Birtamode" /></label>
            <label>Mode
              <select value={f.mode} onChange={(e) => setF("mode", e.target.value)}>
                <option value="">Any</option>
                <option value="online">Online (incl. both)</option>
                <option value="offline">Offline (incl. both)</option>
                <option value="both">Both only</option>
              </select>
            </label>
            <label>Max rate (NPR/hr)<input type="number" min="0" value={f.maxRate} onChange={(e) => setF("maxRate", e.target.value)} placeholder="e.g. 600" /></label>
            {hasFilters && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
          </div>
        </aside>

        <div className="tutors-main">
          <div className="search-top-field">
            <label htmlFor="tutors-search">Search</label>
            <div className="searchbar" style={{ maxWidth: "100%" }}>
              <Icon name="search" size={18} />
              <input id="tutors-search" type="search" value={f.q} onChange={(e) => setF("q", e.target.value)}
                placeholder="Name, subject or keyword" aria-label="Search tutors" />
            </div>
          </div>

        {state.error && <p className="alert error">{state.error}</p>}
        {!state.error && !state.loading && (
          <div className="row" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
            <p className="muted result-count" style={{ margin: 0 }}>{state.data.total} tutor{state.data.total === 1 ? "" : "s"} found</p>
            <button type="button" className={`tab ${savedOnly ? "on" : ""}`} onClick={() => setSavedOnly((v) => !v)}>
              {savedOnly ? "Showing saved" : "Saved only"}
            </button>
          </div>
        )}
        {state.loading && !state.error && (
          <div className="skeleton-grid" aria-busy="true" aria-label="Searching tutors">
            {[1, 2, 3].map((n) => (
              <div className="skeleton-card" key={n}>
                <div className="skeleton-line w-60" />
                <div className="skeleton-line w-40" />
                <div className="skeleton-line w-90" />
                <div className="skeleton-line w-60" />
              </div>
            ))}
          </div>
        )}

        {!state.loading && !state.error && state.data.total === 0 && (
          <div className="panel center-panel">
            <h2>No tutors match yet</h2>
            <p className="muted">Try removing a filter, or check back soon. New teachers join once an admin approves them.</p>
            {hasFilters && <button className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
          </div>
        )}
        <div className="tutor-grid">
          {(savedOnly ? state.data.items.filter((t) => isFavorite(t.id)) : state.data.items).map((t) => <TutorCard key={t.id} t={t} />)}
        </div>
        <Pager page={state.data.page || page} totalPages={state.data.totalPages} onPage={setPage} />
        </div>
      </div>
    </>
  );
}
