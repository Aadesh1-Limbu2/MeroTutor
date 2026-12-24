import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import { useAuth } from "./AuthContext.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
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
  return (
    <>
      <ScrollToTop />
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
      <footer className="footer figma-footer">
        <div className="container figma-footer-grid">
          <div>
            <strong>MeroTutor · Learn • Teach • Grow</strong>
            <p>Kathmandu, Nepal · Support 7 days a week</p>
          </div>
          <nav aria-label="Footer navigation" className="figma-footer-links">
            <Link to="/">Home</Link>
            <span>·</span>
            <Link to="/tutors">Find Tutors</Link>
            <span>·</span>
            <Link to="/profile">Dashboard</Link>
            <span>·</span>
            <Link to="/help">Help</Link>
          </nav>
          <div className="figma-footer-links">
            <Link to="/tutors?subject=Mathematics">Math</Link>
            <span>·</span>
            <Link to="/tutors?subject=Science">Science</Link>
            <span>·</span>
            <Link to="/tutors?subject=Web%20development">Web dev</Link>
            <span>·</span>
            <Link to="/tutors?subject=IELTS">IELTS</Link>
            <span>·</span>
            <Link to="/tutors?subject=Nepali">Nepali</Link>
          </div>
          <div className="figma-footer-links">
            <Link to="/help">Trust &amp; Safety</Link>
            <span>·</span>
            <Link to="/help">FAQ</Link>
            <span>·</span>
            <Link to="/settings">Privacy</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
