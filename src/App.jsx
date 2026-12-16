import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';

import HomePage from './pages/HomePage';
import TeachersPage from './pages/TeachersPage';
import TeacherDetailPage from './pages/TeacherDetailPage';
import BecomeTeacherPage from './pages/BecomeTeacherPage';
import StudentDashboard from './pages/StudentDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import AdminDashboard from './pages/AdminDashboard';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';

import { Server } from 'lucide-react';

export default function App() {
  const [authConfig, setAuthConfig] = useState({
    isOpen: false,
    mode: 'login',
    defaultRole: 'student',
    title: '',
    subtitle: '',
    onSuccess: null
  });
  const [backendStatus, setBackendStatus] = useState('checking');
  const [showConfigNotice, setShowConfigNotice] = useState(true);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? setBackendStatus('connected') : setBackendStatus('offline')))
      .catch(() => setBackendStatus('offline'));
  }, []);

  function openAuth(options = 'login') {
    if (typeof options === 'string') {
      setAuthConfig({
        isOpen: true,
        mode: options,
        defaultRole: 'student',
        title: '',
        subtitle: '',
        onSuccess: null
      });
    } else if (typeof options === 'object' && options !== null) {
      setAuthConfig({
        isOpen: true,
        mode: options.mode || 'login',
        defaultRole: options.defaultRole || 'student',
        title: options.title || '',
        subtitle: options.subtitle || '',
        onSuccess: options.onSuccess || null
      });
    }
  }

  function closeAuth() {
    setAuthConfig(prev => ({ ...prev, isOpen: false }));
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      
      {/* Backend Status Top Bar */}
      {showConfigNotice && (
        <div
          className={`${
            backendStatus === 'offline'
              ? 'bg-gradient-to-r from-red-600 to-rose-600'
              : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-brand-700'
          } text-white text-xs px-4 py-2 flex items-center justify-between shadow-sm`}
        >
          <div className="max-w-7xl mx-auto flex items-center gap-2 font-medium">
            <Server className="w-4 h-4 flex-shrink-0 text-amber-300" />
            {backendStatus === 'offline' ? (
              <span>
                <strong>Express Backend Offline:</strong> Start the server with{' '}
                <code className="bg-white/20 px-1 py-0.5 rounded font-mono">npm run dev</code> or{' '}
                <code className="bg-white/20 px-1 py-0.5 rounded font-mono">npm run server</code>.
              </span>
            ) : (
              <span>
                <strong>Full-Stack Active:</strong> Connected to <strong>Node.js + Express.js</strong> REST API &amp; persistent storage (<code className="bg-white/20 px-1 py-0.5 rounded font-mono">server/data/db.json</code>).
              </span>
            )}
          </div>
          <button
            onClick={() => setShowConfigNotice(false)}
            className="text-white/80 hover:text-white text-xs ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Navigation Bar */}
      <Navbar onOpenAuth={openAuth} />

      {/* Main Content Router */}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage onOpenAuth={openAuth} />} />
          <Route path="/teachers" element={<TeachersPage onOpenAuth={openAuth} />} />
          <Route path="/teachers/:id" element={<TeacherDetailPage onOpenAuth={openAuth} />} />
          <Route path="/become-a-teacher" element={<BecomeTeacherPage onOpenAuth={openAuth} />} />
          <Route path="/dashboard" element={<StudentDashboard onOpenAuth={openAuth} />} />
          <Route path="/teacher-dashboard" element={<TeacherDashboard onOpenAuth={openAuth} />} />
          <Route path="/admin" element={<AdminDashboard onOpenAuth={openAuth} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Routes>
      </main>

      {/* Footer */}
      <Footer />

      {/* Authentication Modal */}
      <AuthModal
        isOpen={authConfig.isOpen}
        onClose={closeAuth}
        initialMode={authConfig.mode}
        defaultRole={authConfig.defaultRole}
        title={authConfig.title}
        subtitle={authConfig.subtitle}
        onSuccess={authConfig.onSuccess}
      />
    </div>
  );
}
