import { lazy, Suspense, useState } from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import { useAuth } from "./AuthContext.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
import Icon from "./components/Icons.jsx";
import Home from "./pages/Home.jsx";
import Help from "./pages/Help.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Tutors from "./pages/Tutors.jsx";

const BecomeTeacher = lazy(() => import("./pages/BecomeTeacher.jsx"));
const Profile = lazy(() => import("./pages/Profile.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));
const TutorDetail = lazy(() => import("./pages/TutorDetail.jsx"));
const Admin = lazy(() => import("./pages/Admin.jsx"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword.jsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.jsx"));

export default function App() {
  const { authError, retry } = useAuth();
  const [showStrip, setShowStrip] = useState(true);
  return (
    <>
      <ScrollToTop />
      {showStrip && (
        <div className="top-strip">
          <span>Learn 1-on-1 online or in person across Nepal · <Link to="/tutors">Browse verified tutors</Link></span>
          <button type="button" className="top-strip-close" onClick={() => setShowStrip(false)} aria-label="Dismiss announcement">×</button>
        </div>
      )}
      <Navbar />
      {authError && (
        <div className="banner" role="alert">
          <span>{authError} You are still signed in.</span>
          <button className="btn btn-sm" onClick={retry}>Retry</button>
        </div>
      )}
      <main>
        <Suspense fallback={<div className="container section"><p className="muted">Loading page...</p></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tutors" element={<Tutors />} />
            <Route path="/tutors/:id" element={<TutorDetail />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/become-teacher" element={<BecomeTeacher />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/help" element={<Help />} />
            <Route path="/signin" element={<AuthPage mode="signin" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </Suspense>
      </main>
      <footer className="footer">
        <div className="container footer-cols">
          <div className="footer-col">
            <div className="brand">
              <span className="logo"><Icon name="cap" size={18} /></span>
              <span className="brand-text">
                <span>Mero<em>Tutor</em></span>
                <span className="brand-sub">Learn • Teach • Grow</span>
              </span>
            </div>
            <p className="muted" style={{ marginTop: ".8rem" }}>
              Connecting students across Nepal with verified 1-on-1 tutors and coaches for online and home classes.
            </p>
          </div>
          <div className="footer-col">
            <h4>Quick Links</h4>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/tutors">Find a Teacher</Link></li>
              <li><Link to="/become-teacher">Become a Teacher</Link></li>
              <li><Link to="/profile">Profile</Link></li>
              <li><Link to="/help">Help &amp; Support</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Top Subjects</h4>
            <ul>
              <li><Link to="/tutors?subject=Mathematics">Mathematics</Link></li>
              <li><Link to="/tutors?subject=Science">Science &amp; Physics</Link></li>
              <li><Link to="/tutors?subject=Web%20development">Coding &amp; Web Dev</Link></li>
              <li><Link to="/tutors?subject=English">English &amp; IELTS</Link></li>
              <li><Link to="/tutors?subject=Nepali">Nepali</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Contact &amp; Support</h4>
            <ul>
              <li>Kathmandu, Nepal</li>
              <li><Link to="/help">Message Support Team</Link></li>
              <li><Link to="/settings">Account Settings</Link></li>
            </ul>
            <span className="support-pill"><span className="online-dot" /> Support Available 7 Days/Wk</span>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} MeroTutor – Learn • Teach • Grow. All rights reserved.</span>
          <div className="legal-links">
            <Link to="/help">Trust &amp; Safety</Link>
            <Link to="/help">FAQ</Link>
            <Link to="/settings">Privacy &amp; Account</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
