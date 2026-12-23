import { useEffect, useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { apiUrl } from "../api.js";
import Icon from "./Icons.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand" onClick={close}>
          <span className="logo"><Icon name="cap" size={20} /></span>
          <span className="brand-text">
            <span>Mero<em>Tutor</em></span>
            <span className="brand-sub">Learn • Teach • Grow</span>
          </span>
        </Link>
        <button type="button" className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? "Close" : "Menu"}
        </button>
        <nav className={`nav-links ${open ? "open" : ""}`} aria-label="Main navigation">
          <NavLink to="/" end onClick={close}>Home</NavLink>
          <NavLink to="/tutors" onClick={close}>Find Tutors</NavLink>
          {(!user || user.role === "student") && <NavLink to="/become-teacher" onClick={close}>Teach</NavLink>}
          {user && <NavLink to="/profile" onClick={close}>Dashboard</NavLink>}
          <NavLink to="/help" onClick={close}>Help</NavLink>
          {user && <NavLink to="/settings" onClick={close}>Settings</NavLink>}
          {user?.role === "admin" && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
          <div className="nav-cta">
            {user ? (
              <>
                <Link to="/profile" className="avatar-link" onClick={close} title="Open your profile" aria-label={`Open profile of ${user.name}`}>
                  {user.avatarUrl
                    ? <img className="avatar sm avatar-img" src={apiUrl(user.avatarUrl)} alt={`${user.name} profile`} />
                    : <span className="avatar sm">{user.name?.[0]?.toUpperCase()}</span>}
                  <span>{user.name.split(" ")[0]}</span>
                  {user.role && <span className="role-pill">{user.role}</span>}
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { close(); setConfirmOut(true); }}>Sign out</button>
              </>
            ) : (
              <>
                <Link className="btn btn-ghost btn-sm" to="/signin" onClick={close}>Sign in</Link>
                <Link className="btn btn-sm" to="/signup" onClick={close}>Get started</Link>
              </>
            )}
          </div>
        </nav>
      </div>
      <ConfirmDialog
        open={confirmOut}
        title="Sign out of MeroTutor?"
        message="You will need to sign in again to manage your bookings or profile."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); signOut(); navigate("/"); }}
      />
    </header>
  );
}
