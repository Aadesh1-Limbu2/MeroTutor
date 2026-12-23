import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../AuthContext.jsx";
import { api, apiUrl } from "../api.js";
import Pager from "../components/Pager.jsx";
import RequireAuth from "../components/RequireAuth.jsx";
import { StarDisplay } from "../components/StarRating.jsx";
import { MODE_LABEL } from "./Tutors.jsx";

const STATUS_TABS = [["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"], ["", "All"]];
const PAGE_SIZE = 10;
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

function Applications({ token }) {
  const [tab, setTab] = useState("pending");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null); // application id with the reason box open
  const [reason, setReason] = useState("");
  const [verifyingReject, setVerifyingReject] = useState(null);
  const [verifyReason, setVerifyReason] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(() => {
    setFetching(true);
    api(`/admin/teachers?page=${page}&limit=${PAGE_SIZE}${tab ? `&status=${tab}` : ""}`, { token })
      .then((d) => {
        if (d.items.length === 0 && d.total > 0 && page > d.totalPages) setPage(d.totalPages); // e.g. the last item on a page was just handled
        else setData(d);
      })
      .catch((e) => setMsg({ type: "error", text: e.message }))
      .finally(() => setFetching(false));
  }, [tab, page, token]);
  useEffect(() => { load(); }, [load]);

  const changeTab = (v) => { setTab(v); setPage(1); setRejecting(null); setMsg({ type: "", text: "" }); };

  const setStatus = async (id, status, why) => {
    setBusy(id);
    try {
      await api(`/admin/teachers/${id}/status`, { method: "PATCH", token, body: { status, reason: why } });
      setMsg({ type: "ok", text: `Application ${status}.` });
      setRejecting(null); setReason("");
      load();
    } catch (e) { setMsg({ type: "error", text: e.message }); }
    finally { setBusy(null); }
  };

  const setVerification = async (id, status, why) => {
    setBusy(id);
    try {
      await api(`/admin/teachers/${id}/verification`, { method: "PATCH", token, body: { status, reason: why } });
      setMsg({ type: "ok", text: `Certificate ${status}.` });
      setVerifyingReject(null); setVerifyReason("");
      load();
    } catch (e) { setMsg({ type: "error", text: e.message }); }
    finally { setBusy(null); }
  };

  return (
    <>
      <p className="muted">Approve applications to make teachers visible in Find Tutors.</p>
      <div className="stats-grid" aria-label="Applications summary">
        <div className="stat-card"><b>{data.total}</b><small>{tab ? `${tab[0].toUpperCase()}${tab.slice(1)} Applications` : "Total Applications"}</small></div>
        <div className="stat-card"><b>{data.items.length}</b><small>Shown on Page {page}</small></div>
      </div>
      <div className="tabs" role="tablist">
        {STATUS_TABS.map(([v, l]) => (
          <button key={l} role="tab" aria-selected={tab === v} className={`tab ${tab === v ? "on" : ""}`} onClick={() => changeTab(v)}>{l}</button>
        ))}
      </div>
      {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
      {msg.type === "error" && <p><button type="button" className="btn btn-ghost btn-sm" onClick={load}>Try again</button></p>}
      {fetching && (
        <div className="skeleton-grid" aria-busy="true" aria-label="Loading applications">
          {[1, 2].map((n) => (
            <div className="skeleton-card" key={n}>
              <div className="skeleton-line w-60" />
              <div className="skeleton-line w-40" />
              <div className="skeleton-line w-90" />
            </div>
          ))}
        </div>
      )}
      {!fetching && data.items.length === 0 && <div className="panel center-panel"><p className="muted">No applications here.</p></div>}
      {data.items.map((a) => (
        <article className="panel app-card" key={a.id}>
          <div className="app-head">
            <div>
              <h3>{a.fullName}</h3>
              <small>Account: {a.accountName} · {a.accountEmail}</small>
            </div>
            <span className={`pill ${a.status}`}>{a.status}</span>
          </div>
          <dl className="facts">
            <div><dt>Courses</dt><dd>{a.courses.join(", ")}</dd></div>
            <div><dt>Mode</dt><dd>{MODE_LABEL[a.mode]}{a.city ? ` · ${a.city}` : ""}</dd></div>
            <div><dt>Qualification</dt><dd>{a.qualification || "-"}{a.experience !== "" ? ` · ${a.experience} yrs` : ""}</dd></div>
            {(a.institution || a.fieldOfStudy || a.graduationYear) && (
              <div><dt>Education</dt><dd>{[a.institution, a.fieldOfStudy, a.graduationYear].filter(Boolean).join(" · ")}</dd></div>
            )}
            <div><dt>Rate</dt><dd>{a.rate !== "" ? `NPR ${a.rate}/hr` : "-"}</dd></div>
            <div><dt>Days</dt><dd>{a.availability.join(", ") || "-"}</dd></div>
            <div><dt>Contact</dt><dd>{a.email}{a.phone ? ` · ${a.phone}` : ""}</dd></div>
            <div><dt>Certificate</dt><dd><span className={`pill ${a.verificationStatus || "unsubmitted"}`}>{a.verificationStatus || "unsubmitted"}</span>{a.certificateName ? ` · ${a.certificateName}` : ""}</dd></div>
          </dl>
          {a.bio && <p className="muted">{a.bio}</p>}
          {a.methodology && <p className="muted"><b>Methodology:</b> {a.methodology}</p>}
          {a.status === "rejected" && a.rejectionReason && <p className="alert error"><b>Reason given:</b> {a.rejectionReason}</p>}
          {a.verificationStatus === "rejected" && a.verificationReason && <p className="alert error"><b>Certificate rejection:</b> {a.verificationReason}</p>}

          {a.hasCertificate && (
            <div className="row" style={{ marginBottom: ".75rem" }}>
              <a className="btn btn-ghost btn-sm" href={apiUrl(`/admin/teachers/${a.id}/certificate`)} target="_blank" rel="noreferrer">View certificate</a>
              <button className="btn btn-sm" disabled={busy === a.id || a.verificationStatus === "verified"} onClick={() => setVerification(a.id, "verified")}>Verify certificate</button>
              <button className="btn btn-ghost btn-sm danger" disabled={busy === a.id || a.verificationStatus === "rejected"} onClick={() => { setVerifyingReject(a.id); setVerifyReason(""); }}>Reject certificate</button>
            </div>
          )}

          {verifyingReject === a.id && (
            <div className="form reason-box" style={{ marginBottom: ".75rem" }}>
              <label>Certificate rejection reason (optional)
                <textarea rows="2" maxLength={500} value={verifyReason} onChange={(e) => setVerifyReason(e.target.value)} placeholder="e.g. Certificate image is blurry." />
              </label>
              <div className="row">
                <button className="btn btn-sm danger-fill" disabled={busy === a.id} onClick={() => setVerification(a.id, "rejected", verifyReason)}>Confirm reject certificate</button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setVerifyingReject(null); setVerifyReason(""); }}>Cancel</button>
              </div>
            </div>
          )}

          {rejecting === a.id ? (
            <div className="form reason-box">
              <label>Reason for rejecting (optional, the teacher will see it)
                <textarea rows="3" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Please add your qualification and teaching experience." />
              </label>
              <div className="row">
                <button className="btn btn-sm danger-fill" disabled={busy === a.id} onClick={() => setStatus(a.id, "rejected", reason)}>Confirm reject</button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setRejecting(null); setReason(""); }}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button className="btn btn-sm" disabled={busy === a.id || a.status === "approved"} onClick={() => setStatus(a.id, "approved")}>Approve</button>
              <button className="btn btn-ghost btn-sm danger" disabled={busy === a.id || a.status === "rejected"} onClick={() => { setRejecting(a.id); setReason(""); }}>Reject</button>
            </div>
          )}
        </article>
      ))}
      <Pager page={page} totalPages={data.totalPages} onPage={setPage} />
      {data.total > 0 && <p className="muted small center">{data.total} application{data.total === 1 ? "" : "s"}</p>}
    </>
  );
}

function SupportInbox({ token }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setFetching(true); setError("");
    api(`/admin/support?page=${page}&limit=${PAGE_SIZE}`, { token })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setFetching(false));
  }, [page, token]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <p className="muted">Messages sent from the Help page, newest first.</p>
      {error && <p className="alert error">{error}</p>}
      {fetching && <p className="muted">Loading...</p>}
      {!fetching && !error && data.items.length === 0 && <div className="panel center-panel"><p className="muted">No messages yet.</p></div>}
      {data.items.map((m) => (
        <article className="panel app-card" key={m.id}>
          <div className="app-head">
            <div>
              <h3>{m.name || "(no name)"}</h3>
              <small>{m.email} · {when(m.createdAt)}</small>
            </div>
            <a className="btn btn-ghost btn-sm" href={`mailto:${m.email}?subject=${encodeURIComponent("Merotutor support")}`}>Reply by email</a>
          </div>
          <p className="quote">{m.message}</p>
        </article>
      ))}
      <Pager page={page} totalPages={data.totalPages} onPage={setPage} />
      {data.total > 0 && <p className="muted small center">{data.total} message{data.total === 1 ? "" : "s"}</p>}
    </>
  );
}

function ReviewModeration({ token }) {
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [fetching, setFetching] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(() => {
    setFetching(true);
    api(`/admin/reviews?page=${page}&limit=${PAGE_SIZE}${statusFilter ? `&status=${statusFilter}` : ""}`, { token })
      .then(setData)
      .catch((e) => setMsg({ type: "error", text: e.message }))
      .finally(() => setFetching(false));
  }, [page, statusFilter, token]);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    setBusyId(id); setMsg({ type: "", text: "" });
    try {
      await api(`/admin/reviews/${id}/status`, { method: "PATCH", token, body: { status } });
      setMsg({ type: "ok", text: `Review ${status === "hidden" ? "hidden" : "restored"}.` });
      load();
    } catch (e) { setMsg({ type: "error", text: e.message }); }
    finally { setBusyId(null); }
  };

  return (
    <>
      <p className="muted">Moderate student reviews. Hidden reviews are excluded from public teacher ratings.</p>
      <div className="tabs" role="tablist">
        {[["", "All"], ["published", "Published"], ["hidden", "Hidden"]].map(([v, l]) => (
          <button key={l} role="tab" aria-selected={statusFilter === v} className={`tab ${statusFilter === v ? "on" : ""}`}
            onClick={() => { setStatusFilter(v); setPage(1); }}>{l}</button>
        ))}
      </div>
      {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
      {fetching && <p className="muted">Loading reviews...</p>}
      {!fetching && data.items.length === 0 && <div className="panel center-panel"><p className="muted">No reviews found.</p></div>}
      {data.items.map((rv) => (
        <article className="panel app-card" key={rv.id}>
          <div className="app-head">
            <div>
              <h3>{rv.title || `${rv.rating}-star review`}</h3>
              <small>{rv.studentName} → {rv.teacherName} · {when(rv.createdAt)}</small>
            </div>
            <div className="row" style={{ gap: ".5rem" }}>
              <StarDisplay rating={rv.rating} size={14} />
              <span className={`pill ${rv.status}`}>{rv.status}</span>
            </div>
          </div>
          <p className="quote">{rv.comment}</p>
          {rv.moderatorName && (
            <p className="muted small">Moderated by {rv.moderatorName}{rv.moderatedAt ? ` · ${when(rv.moderatedAt)}` : ""}</p>
          )}
          <div className="row">
            {rv.status === "published" ? (
              <button className="btn btn-ghost btn-sm danger" disabled={busyId === rv.id} onClick={() => setStatus(rv.id, "hidden")}>Hide review</button>
            ) : (
              <button className="btn btn-sm" disabled={busyId === rv.id} onClick={() => setStatus(rv.id, "published")}>Restore review</button>
            )}
          </div>
        </article>
      ))}
      <Pager page={page} totalPages={data.totalPages} onPage={setPage} />
    </>
  );
}

function Content() {
  const { token, user } = useAuth();
  const [view, setView] = useState("applications");
  if (user.role !== "admin")
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <h1>Admins only</h1>
          <p className="muted">Your account does not have admin access.</p>
        </div>
      </div>
    );
  return (
    <div className="container section tight">
      <h1>Admin</h1>
      <div className="tabs view-tabs" role="tablist">
        <button role="tab" aria-selected={view === "applications"} className={`tab ${view === "applications" ? "on" : ""}`} onClick={() => setView("applications")}>Teacher applications</button>
        <button role="tab" aria-selected={view === "reviews"} className={`tab ${view === "reviews" ? "on" : ""}`} onClick={() => setView("reviews")}>Reviews</button>
        <button role="tab" aria-selected={view === "support"} className={`tab ${view === "support" ? "on" : ""}`} onClick={() => setView("support")}>Support inbox</button>
      </div>
      {view === "applications" && <Applications token={token} />}
      {view === "reviews" && <ReviewModeration token={token} />}
      {view === "support" && <SupportInbox token={token} />}
    </div>
  );
}

export default function Admin() {
  return (
    <RequireAuth from="/admin" title="Admins only" message="Sign in with an admin account to continue.">
      <Content />
    </RequireAuth>
  );
}
