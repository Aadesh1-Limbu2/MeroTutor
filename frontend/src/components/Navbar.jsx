import { useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import Icon from "./Icons.jsx";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const close = () => setOpen(false);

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
        <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? "Close" : "Menu"}
        </button>
        <nav className={`nav-links ${open ? "open" : ""}`}>
          <NavLink to="/" end onClick={close}>Home</NavLink>
          <NavLink to="/tutors" onClick={close}>Find Tutors</NavLink>
          <NavLink to="/help" onClick={close}>Help</NavLink>
          <NavLink to="/settings" onClick={close}>Settings</NavLink>
          {user?.role === "admin" && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
          <div className="nav-cta">
            {user ? (
              <Link to="/profile" className="avatar-link" onClick={close} title="Open your profile" aria-label={`Open profile of ${user.name}`}>
                <span className="avatar sm">{user.name?.[0]?.toUpperCase()}</span>
                <span>{user.name.split(" ")[0]}</span>
                {user.role && <span className="role-pill">{user.role}</span>}
              </Link>
            ) : (
              <>
                <Link className="btn btn-ghost btn-sm" to="/signin" onClick={close}>Sign in</Link>
                <Link className="btn btn-sm" to="/signup" onClick={close}>Get started</Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
