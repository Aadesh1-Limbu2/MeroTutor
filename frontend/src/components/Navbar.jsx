import { useEffect, useRef, useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { apiUrl } from "../api.js";
import Icon from "./Icons.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const menuRef = useRef(null);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const close = () => { setOpen(false); setMenuOpen(false); };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { setOpen(false); setMenuOpen(false); }
    };
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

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
          <NavLink to="/help" onClick={close}>Help &amp; Contact</NavLink>
          {user && <NavLink to="/profile" onClick={close}>Dashboard</NavLink>}
          {user?.role === "admin" && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
          <div className="nav-cta">
            {user ? (
              <div className="user-menu" ref={menuRef}>
                <button
                  type="button"
                  className="avatar-link"
                  style={{ cursor: "pointer", font: "inherit" }}
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={`Account menu for ${user.name}`}
                >
                  {user.avatarUrl
                    ? <img className="avatar sm avatar-img" src={apiUrl(user.avatarUrl)} alt={`${user.name} profile`} />
                    : <span className="avatar sm">{user.name?.[0]?.toUpperCase()}</span>}
                  <span>{user.name.split(" ")[0]}</span>
                  {user.role && <span className="role-pill">{user.role}</span>}
                </button>
                {menuOpen && (
                  <div className="user-dropdown" role="menu">
                    <div className="user-dropdown-head">
                      <b>{user.name}</b>
                      <small>{user.email}</small>
                    </div>
                    <Link to="/profile" role="menuitem" onClick={close}><Icon name="user" size={16} /> Dashboard &amp; Profile</Link>
                    <Link to="/settings" role="menuitem" onClick={close}><Icon name="shield" size={16} /> Settings</Link>
                    {user.role === "admin" && (
                      <Link to="/admin" role="menuitem" onClick={close}><Icon name="users" size={16} /> Admin Panel</Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      className="danger-item"
                      onClick={() => { close(); setConfirmOut(true); }}
                    >
                      <Icon name="logout" size={16} /> Sign out
                    </button>
                  </div>
                )}
              </div>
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
