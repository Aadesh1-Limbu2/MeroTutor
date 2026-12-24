import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api, apiUpload, apiUrl } from "../api.js";
import RequireAuth from "../components/RequireAuth.jsx";
import TeacherForm from "../components/TeacherForm.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { StarDisplay, StarInput } from "../components/StarRating.jsx";
import { MODE_LABEL } from "./Tutors.jsx";

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const STATUS_LABEL = { pending: "Pending", accepted: "Accepted", completed: "Completed", declined: "Declined", cancelled: "Cancelled" };
const HISTORY_TABS = ["all", "pending", "accepted", "completed", "declined", "cancelled"];

function BookingCard({ b, who, contact, children }) {
  return (
    <article className="booking">
      <div className="app-head">
        <div>
          <h3>{who}</h3>
          <small>{b.subject} · {MODE_LABEL[b.mode]} · {when(b.createdAt)}</small>
        </div>
        <span className={`pill ${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
      </div>
      {(b.preferredDays.length > 0 || b.preferredTime) && (
        <p className="muted small">
          Schedule: {b.preferredDays.length ? b.preferredDays.join(", ") : "Flexible days"}
          {b.preferredTime ? ` · ${b.preferredTime}` : ""}
        </p>
      )}
      {b.message && <p className="quote">{b.message}</p>}
      {contact}
      {children && <div className="row">{children}</div>}
    </article>
  );
}

function Content() {
  const { token, user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone, city: user.city, bio: user.bio });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const [teacher, setTeacher] = useState(null);
  const [teacherState, setTeacherState] = useState("loading"); // loading | ready | error
  const [teacherError, setTeacherError] = useState("");
  const [teacherNote, setTeacherNote] = useState({ type: "", text: "" });
  const [editing, setEditing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null); // { file, previewUrl }
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState({ type: "", text: "" });
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [reviewDraft, setReviewDraft] = useState(null); // { bookingId, reviewId, rating, title, comment }
  const [reviewBusy, setReviewBusy] = useState(false);

  const [bookings, setBookings] = useState(null);
  const [bMsg, setBMsg] = useState({ type: "", text: "" });
  const [busyId, setBusyId] = useState(null);
  const [historyTab, setHistoryTab] = useState("all");
  const [confirmAction, setConfirmAction] = useState(null); // { id, action, label }

  const loadTeacher = useCallback(() => {
    setTeacherState("loading"); setTeacherError("");
    api("/teachers/mine", { token })
      .then((a) => { setTeacher(a); setTeacherState("ready"); })
      .catch((e) => { setTeacherError(e.message); setTeacherState("error"); });
  }, [token]);
  const loadBookings = useCallback(() => {
    api("/bookings/mine", { token })
      .then((d) => { setBookings(d); })
      .catch((e) => setBMsg({ type: "error", text: e.message }));
  }, [token]);
  useEffect(() => { loadTeacher(); loadBookings(); }, [loadTeacher, loadBookings]);

  useEffect(() => {
    return () => {
      if (selectedPhoto?.previewUrl) URL.revokeObjectURL(selectedPhoto.previewUrl);
    };
  }, [selectedPhoto]);

  const onSelectPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoMsg({ type: "", text: "" });
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return setPhotoMsg({ type: "error", text: "Profile photo must be JPG, JPEG, PNG, or WebP." });
    }
    if (file.size > 5 * 1024 * 1024) {
      return setPhotoMsg({ type: "error", text: "Profile photo must be 5 MB or smaller." });
    }
    if (selectedPhoto?.previewUrl) URL.revokeObjectURL(selectedPhoto.previewUrl);
    setSelectedPhoto({ file, previewUrl: URL.createObjectURL(file) });
  };

  const cancelPhotoPreview = () => {
    if (selectedPhoto?.previewUrl) URL.revokeObjectURL(selectedPhoto.previewUrl);
    setSelectedPhoto(null);
    setPhotoMsg({ type: "", text: "" });
  };

  const confirmUploadPhoto = async () => {
    if (!selectedPhoto || photoBusy) return;
    setPhotoBusy(true); setPhotoMsg({ type: "", text: "" });
    try {
      const res = await apiUpload("/me/avatar", selectedPhoto.file, { token });
      if (res?.user) setUser(res.user);
      if (selectedPhoto.previewUrl) URL.revokeObjectURL(selectedPhoto.previewUrl);
      setSelectedPhoto(null);
      setPhotoMsg({ type: "ok", text: "Profile photo updated." });
    } catch (err) {
      setPhotoMsg({ type: "error", text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setConfirmRemovePhoto(false);
    setPhotoBusy(true); setPhotoMsg({ type: "", text: "" });
    try {
      const res = await api("/me/avatar", { method: "DELETE", token });
      if (res?.user) setUser(res.user);
      setPhotoMsg({ type: "ok", text: "Profile photo removed." });
    } catch (err) {
      setPhotoMsg({ type: "error", text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true); setMsg({ type: "", text: "" });
    try {
      setUser(await api("/me", { method: "PUT", token, body: form }));
      setMsg({ type: "ok", text: "Profile saved." });
    } catch (err) { setMsg({ type: "error", text: err.message }); }
    finally { setSaving(false); }
  };

  const act = async (id, action) => {
    setBusyId(id); setBMsg({ type: "", text: "" }); setConfirmAction(null);
    try {
      const res = await api(`/bookings/${id}`, { method: "PATCH", token, body: { action } });
      setBMsg({ type: "ok", text: res?.message || `Request ${{ accept: "accepted", decline: "declined", cancel: "cancelled", complete: "completed" }[action]}.` });
    } catch (err) { setBMsg({ type: "error", text: err.message }); }
    finally { setBusyId(null); loadBookings(); }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewDraft || reviewBusy) return;
    if (reviewDraft.comment.trim().length < 10) {
      return setBMsg({ type: "error", text: "Review must be at least 10 characters." });
    }
    setReviewBusy(true); setBMsg({ type: "", text: "" });
    try {
      if (reviewDraft.reviewId) {
        const res = await api(`/reviews/${reviewDraft.reviewId}`, {
          method: "PUT", token,
          body: { rating: reviewDraft.rating, title: reviewDraft.title, comment: reviewDraft.comment },
        });
        setBMsg({ type: "ok", text: res?.message || "Review updated." });
      } else {
        const res = await api("/reviews", {
          method: "POST", token,
          body: { bookingId: reviewDraft.bookingId, rating: reviewDraft.rating, title: reviewDraft.title, comment: reviewDraft.comment },
        });
        setBMsg({ type: "ok", text: res?.message || "Thank you! Your review has been published." });
      }
      setReviewDraft(null);
      loadBookings();
    } catch (err) {
      setBMsg({ type: "error", text: err.message });
    } finally {
      setReviewBusy(false);
    }
  };

  const saveTeacher = async (payload) => {
    const { requiresReview, ...updated } = await api("/teachers/mine", { method: "PUT", token, body: payload });
    delete updated.changedFields;
    setTeacher(updated); setEditing(false);
    setTeacherNote(requiresReview
      ? { type: "info", text: "Saved. Because you changed your name, qualification, experience, courses or bio, an admin will review your profile again. It is hidden from Find Tutors until approved." }
      : updated.status === "pending"
        ? { type: "info", text: "Saved and sent for review again." }
        : { type: "ok", text: "Changes saved." });
  };

  const uploadAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return setTeacherNote({ type: "error", text: "Profile picture must be JPG, JPEG, PNG, or WebP." });
    }
    if (file.size > 2 * 1024 * 1024) {
      return setTeacherNote({ type: "error", text: "Profile picture must be 2 MB or smaller." });
    }
    setUploadingAvatar(true); setTeacherNote({ type: "", text: "" });
    try {
      const res = await apiUpload("/teachers/mine/avatar", file, { token });
      setTeacher((t) => (t ? { ...t, avatarUrl: res.avatarUrl } : t));
      setTeacherNote({ type: "ok", text: "Profile picture updated." });
    } catch (err) { setTeacherNote({ type: "error", text: err.message }); }
    finally { setUploadingAvatar(false); }
  };

  const uploadCertificate = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return setTeacherNote({ type: "error", text: "Certificate must be PDF, JPG, JPEG, PNG, or WebP." });
    }
    if (file.size > 5 * 1024 * 1024) {
      return setTeacherNote({ type: "error", text: "Certificate must be 5 MB or smaller." });
    }
    setUploadingCert(true); setTeacherNote({ type: "", text: "" });
    try {
      const updated = await apiUpload("/teachers/mine/certificate", file, { token });
      setTeacher(updated);
      setTeacherNote({ type: "info", text: "Certificate submitted. Verification status is now pending admin review." });
    } catch (err) { setTeacherNote({ type: "error", text: err.message }); }
    finally { setUploadingCert(false); }
  };

  return (
    <div className="container section tight">
      <div className="profile-head">
        {selectedPhoto?.previewUrl
          ? <img className="avatar lg avatar-img" src={selectedPhoto.previewUrl} alt="Preview of new profile photo" />
          : (user.avatarUrl || teacher?.avatarUrl)
            ? <img className="avatar lg avatar-img" src={apiUrl(user.avatarUrl || teacher.avatarUrl)} alt={`${user.name} profile`} />
            : <span className="avatar lg">{user.name?.[0]?.toUpperCase()}</span>}
        <div>
          <h1>{user.name}</h1>
          <p className="muted">{user.email}{user.role !== "student" && <> · <span className="pill approved">{user.role}</span></>}</p>
          <div className="row" style={{ gap: ".5rem", marginTop: ".5rem" }}>
            <label className="btn btn-ghost btn-sm" style={{ margin: 0 }}>
              {user.avatarUrl ? "Change photo" : "Upload photo"}
              <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden disabled={photoBusy} onChange={onSelectPhoto} />
            </label>
            {selectedPhoto && (
              <>
                <button type="button" className="btn btn-sm" disabled={photoBusy} onClick={confirmUploadPhoto}>
                  {photoBusy ? "Uploading..." : "Save photo"}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={photoBusy} onClick={cancelPhotoPreview}>
                  Cancel
                </button>
              </>
            )}
            {!selectedPhoto && user.avatarUrl && (
              <button type="button" className="btn btn-ghost btn-sm danger" disabled={photoBusy} onClick={() => setConfirmRemovePhoto(true)}>
                {photoBusy ? "Removing..." : "Remove photo"}
              </button>
            )}
          </div>
          <small className="muted" style={{ display: "block", marginTop: ".3rem" }}>JPG, JPEG, PNG, or WebP · Max 5 MB</small>
          {photoMsg.text && <p className={`alert ${photoMsg.type}`} style={{ marginTop: ".5rem", marginBottom: 0 }}>{photoMsg.text}</p>}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemovePhoto}
        title="Remove profile photo?"
        message="Your profile will return to the default initial avatar."
        confirmLabel="Yes, remove photo"
        cancelLabel="Keep photo"
        busy={photoBusy}
        onCancel={() => setConfirmRemovePhoto(false)}
        onConfirm={removePhoto}
      />

      <div className="dashboard-grid">
        <div className="dashboard-side">
          <form className="form panel" onSubmit={save}>
            <h2>My profile</h2>
            <label>Full name<input value={form.name} onChange={set("name")} required /></label>
            <label>Phone<input value={form.phone} onChange={set("phone")} /></label>
            <label>City<input value={form.city} onChange={set("city")} /></label>
            <label>About me<textarea rows="3" value={form.bio} onChange={set("bio")} /></label>
            {msg.text && <p className={`alert ${msg.type}`}>{msg.text}</p>}
            <div><button className="btn" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></div>
          </form>

          {/* ---------- teacher application (shown for existing teachers / applicants) ---------- */}
          {editing && teacher ? (
            <>
              <h2>Edit teacher application</h2>
              <TeacherForm initial={teacher} submitLabel="Save changes" reviewNotice={teacher.status === "approved"}
                onSubmit={saveTeacher} onCancel={() => setEditing(false)} />
            </>
          ) : (teacher || teacherState === "error") ? (
            <div className="panel">
          <div className="app-head">
            <h2>Teacher application</h2>
            {teacher && <span className={`pill ${teacher.status}`}>{teacher.status}</span>}
          </div>
          {teacherState === "loading" && <p className="muted">Loading...</p>}
          {teacherState === "error" && (
            <>
              <p className="alert error">Could not load your application. {teacherError}</p>
              <button className="btn btn-ghost" onClick={loadTeacher}>Try again</button>
            </>
          )}
          {teacherNote.text && <p className={`alert ${teacherNote.type}`}>{teacherNote.text}</p>}
          {teacherState === "ready" && teacher && (
            <>
              {teacher.status === "pending" && <p className="muted">Waiting for admin approval. You will appear in Find Tutors once approved.</p>}
              {teacher.status === "rejected" && (
                <p className="alert error">
                  This application was rejected.{teacher.rejectionReason ? <> <b>Reason:</b> {teacher.rejectionReason}</> : null}{" "}
                  Edit it and save to send it for review again.
                </p>
              )}
              {teacher.status === "approved" && <p className="muted">You are listed publicly. <Link to={`/tutors/${teacher.id}`}>View public profile</Link></p>}
              <dl className="facts">
                <div><dt>Courses</dt><dd>{teacher.courses.join(", ")}</dd></div>
                <div><dt>Mode</dt><dd>{MODE_LABEL[teacher.mode]}{teacher.city ? ` · ${teacher.city}` : ""}</dd></div>
                <div><dt>Qualification</dt><dd>{teacher.qualification || "-"}{teacher.experience !== "" ? ` · ${teacher.experience} yrs experience` : ""}</dd></div>
                {(teacher.institution || teacher.fieldOfStudy || teacher.graduationYear) && (
                  <div><dt>Education</dt><dd>{[teacher.institution, teacher.fieldOfStudy, teacher.graduationYear].filter(Boolean).join(" · ")}</dd></div>
                )}
                <div><dt>Rate</dt><dd>{teacher.rate !== "" ? `NPR ${teacher.rate} per hour` : "-"}</dd></div>
                <div><dt>Available days</dt><dd>{teacher.availability.join(", ") || "-"}</dd></div>
                <div><dt>Languages</dt><dd>{teacher.languages || "-"}</dd></div>
                <div><dt>Contact</dt><dd>{teacher.email}{teacher.phone ? ` · ${teacher.phone}` : ""}</dd></div>
              </dl>
              {teacher.bio && <p className="muted">{teacher.bio}</p>}
              {teacher.methodology && <p className="muted"><b>Methodology:</b> {teacher.methodology}</p>}

              <div className="row" style={{ marginBottom: "1rem", alignItems: "center" }}>
                <label className="btn btn-ghost btn-sm" style={{ margin: 0 }}>
                  {uploadingAvatar ? "Uploading photo..." : teacher.avatarUrl ? "Replace profile picture" : "Upload profile picture"}
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden disabled={uploadingAvatar} onChange={uploadAvatar} />
                </label>
                <button className="btn btn-ghost btn-sm" onClick={() => { setTeacherNote({ type: "", text: "" }); setEditing(true); }}>Edit application</button>
              </div>

              <div className="panel" style={{ marginBottom: 0 }}>
                <div className="app-head">
                  <h3>Educational certificate verification</h3>
                  <span className={`pill ${teacher.verificationStatus || "unsubmitted"}`}>{teacher.verificationStatus || "unsubmitted"}</span>
                </div>
                {teacher.verificationStatus === "unsubmitted" && (
                  <p className="muted small">Upload your degree or teaching certificate (PDF, JPG, PNG, WebP up to 5 MB) to earn a Verified badge after admin review.</p>
                )}
                {teacher.verificationStatus === "pending" && (
                  <p className="muted small">Your certificate ({teacher.certificateName || "uploaded"}) is pending admin verification.</p>
                )}
                {teacher.verificationStatus === "verified" && (
                  <p className="alert ok">Your educational certificate is verified. A Verified badge is displayed on your public profile.</p>
                )}
                {teacher.verificationStatus === "rejected" && (
                  <p className="alert error">
                    Certificate verification was rejected.{teacher.verificationReason ? <> <b>Reason:</b> {teacher.verificationReason}</> : null} Upload a clearer document to resubmit.
                  </p>
                )}
                <div className="row">
                  <label className="btn btn-accent btn-sm" style={{ margin: 0 }}>
                    {uploadingCert ? "Uploading..." : teacher.hasCertificate ? "Resubmit certificate" : "Upload certificate"}
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" hidden disabled={uploadingCert} onChange={uploadCertificate} />
                  </label>
                  {teacher.hasCertificate && (
                    <a className="btn btn-ghost btn-sm" href={apiUrl("/teachers/mine/certificate")} target="_blank" rel="noreferrer">View submitted certificate</a>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
        </div>

        <div className="dashboard-main">
          {/* ---------- bookings ---------- */}
      <div className="panel">
        <h2>My bookings / requests</h2>
        {bMsg.text && <p className={`alert ${bMsg.type}`}>{bMsg.text}</p>}
        {!bookings && !bMsg.text && (
          <div className="skeleton-grid" aria-busy="true" aria-label="Loading bookings">
            {[1, 2].map((n) => (
              <div className="skeleton-card" key={n}>
                <div className="skeleton-line w-60" />
                <div className="skeleton-line w-40" />
                <div className="skeleton-line w-90" />
              </div>
            ))}
          </div>
        )}
        {!bookings && bMsg.type === "error" && <button className="btn btn-ghost" onClick={loadBookings}>Try again</button>}

        {bookings && (
          <>
            <div className="stats-grid" aria-label="Booking summary">
              <div className="stat-card"><b>{bookings.sent.length}</b><small>Sent Requests</small></div>
              <div className="stat-card"><b>{bookings.sent.filter((b) => b.status === "pending").length}</b><small>Pending</small></div>
              <div className="stat-card"><b>{bookings.sent.filter((b) => b.status === "accepted").length}</b><small>Accepted</small></div>
              {bookings.isTeacher && (
                <div className="stat-card"><b>{bookings.received.filter((b) => b.status === "pending").length}</b><small>To Review (Tutor)</small></div>
              )}
            </div>

            {bookings.sent.some((b) => b.status === "accepted" || b.status === "declined") && (
              <div className="alert info" role="status">
                <strong>Booking updates: </strong>
                {bookings.sent
                  .filter((b) => b.status === "accepted" || b.status === "declined")
                  .slice(0, 3)
                  .map((b) => `${b.subject} with ${b.teacher.fullName} was ${b.status}`)
                  .join(" · ")}
              </div>
            )}

            <ConfirmDialog
              open={!!confirmAction}
              title={confirmAction?.action === "cancel" ? "Cancel booking request?" : "Decline booking request?"}
              message={confirmAction ? `Are you sure you want to ${confirmAction.action} ${confirmAction.label}?` : ""}
              confirmLabel={confirmAction?.action === "cancel" ? "Yes, cancel request" : "Yes, decline request"}
              cancelLabel="Keep request"
              busy={!!confirmAction && busyId === confirmAction.id}
              onCancel={() => setConfirmAction(null)}
              onConfirm={() => act(confirmAction.id, confirmAction.action)}
            />

            <div className="row" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: ".5rem" }}>
              <h3 className="sub" style={{ margin: 0 }}>Requests I sent</h3>
              {bookings.sent.length > 0 && (
                <div className="row" role="tablist" aria-label="Filter booking history" style={{ gap: ".35rem", flexWrap: "wrap" }}>
                  {HISTORY_TABS.map((tab) => {
                    const count = tab === "all" ? bookings.sent.length : bookings.sent.filter((b) => b.status === tab).length;
                    return (
                      <button key={tab} type="button" role="tab" aria-selected={historyTab === tab}
                        className={`tab ${historyTab === tab ? "on" : ""}`}
                        onClick={() => setHistoryTab(tab)}>
                        {tab === "all" ? "All" : STATUS_LABEL[tab]} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {bookings.sent.length === 0 && (
              <p className="muted">No requests yet. <Link to="/tutors">Find a tutor</Link> to send one.</p>
            )}
            {bookings.sent.length > 0 && bookings.sent.filter((b) => historyTab === "all" || b.status === historyTab).length === 0 && (
              <p className="muted">No {historyTab} requests in your history.</p>
            )}
            {bookings.sent
              .filter((b) => historyTab === "all" || b.status === historyTab)
              .map((b) => (
              <BookingCard key={b.id} b={b}
                who={b.teacher.listed ? <Link to={`/tutors/${b.teacher.id}`}>{b.teacher.fullName}</Link> : b.teacher.fullName}
                contact={
                  <>
                    {b.status === "accepted" && (
                      <p className="alert ok">Accepted. Contact your tutor: {b.teacher.email}{b.teacher.phone ? ` · ${b.teacher.phone}` : ""}</p>
                    )}
                    {b.status === "completed" && b.review && reviewDraft?.bookingId !== b.id && (
                      <div className="muted small" style={{ marginBottom: ".5rem" }}>
                        <StarDisplay rating={b.review.rating} size={14} /> {b.review.title && <strong>{b.review.title} — </strong>}{b.review.comment}
                      </div>
                    )}
                    {b.status === "completed" && reviewDraft?.bookingId === b.id && (
                      <form className="form" style={{ marginTop: ".5rem" }} onSubmit={submitReview}>
                        <label>Your rating<StarInput value={reviewDraft.rating} onChange={(r) => setReviewDraft({ ...reviewDraft, rating: r })} /></label>
                        <label>Title (optional)<input maxLength={120} value={reviewDraft.title} onChange={(e) => setReviewDraft({ ...reviewDraft, title: e.target.value })} placeholder="e.g. Clear and patient tutor" /></label>
                        <label>Review<textarea rows="3" minLength={10} maxLength={1500} required value={reviewDraft.comment} onChange={(e) => setReviewDraft({ ...reviewDraft, comment: e.target.value })} placeholder="Share your learning experience (min 10 characters)." /></label>
                        <div className="row">
                          <button type="submit" className="btn btn-sm" disabled={reviewBusy}>{reviewBusy ? "Saving..." : reviewDraft.reviewId ? "Update review" : "Submit review"}</button>
                          <button type="button" className="btn btn-ghost btn-sm" disabled={reviewBusy} onClick={() => setReviewDraft(null)}>Cancel</button>
                        </div>
                      </form>
                    )}
                    {b.status === "declined" && (
                      <p className="muted small">This request was declined by the tutor. You can send a new request or choose another tutor.</p>
                    )}
                  </>
                }>
                {b.status === "pending" && (
                  <button type="button" className="btn btn-ghost btn-sm danger" disabled={busyId === b.id}
                    onClick={() => setConfirmAction({ id: b.id, action: "cancel", label: `${b.subject} with ${b.teacher.fullName}` })}>
                    Cancel request
                  </button>
                )}
                {b.status === "completed" && reviewDraft?.bookingId !== b.id && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReviewDraft({
                    bookingId: b.id,
                    reviewId: b.review?.id || null,
                    rating: b.review?.rating || 5,
                    title: b.review?.title || "",
                    comment: b.review?.comment || "",
                  })}>
                    {b.review ? "Edit review" : "Write a review"}
                  </button>
                )}
              </BookingCard>
            ))}

            {bookings.isTeacher && (
              <>
                <h3 className="sub">Requests I received</h3>
                {bookings.received.length === 0 && <p className="muted">No student requests yet.</p>}
                {bookings.received.map((b) => (
                  <BookingCard key={b.id} b={b} who={b.student.name}
                    contact={b.student.email && (
                      <p className="muted small">Student contact: {b.student.email}{b.student.phone ? ` · ${b.student.phone}` : ""}</p>
                    )}>
                    {b.status === "pending" && (
                      <>
                        <button type="button" className="btn btn-sm" disabled={busyId === b.id} onClick={() => act(b.id, "accept")}>Accept</button>
                        <button type="button" className="btn btn-ghost btn-sm danger" disabled={busyId === b.id}
                          onClick={() => setConfirmAction({ id: b.id, action: "decline", label: `${b.subject} from ${b.student.name}` })}>
                          Decline
                        </button>
                      </>
                    )}
                    {b.status === "accepted" && (
                      <button type="button" className="btn btn-sm" disabled={busyId === b.id} onClick={() => act(b.id, "complete")}>Mark completed</button>
                    )}
                  </BookingCard>
                ))}
              </>
            )}
          </>
        )}
      </div>
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  return (
    <RequireAuth from="/profile" title="Your profile" message="Sign in to see and edit your profile.">
      <Content />
    </RequireAuth>
  );
}
