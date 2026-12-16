import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { X, Mail, Lock, User, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = 'login',
  defaultRole = 'student',
  title = '',
  subtitle = '',
  onSuccess = null,
}) {
  const { login, register, loginWithGoogle } = useAuth();
  const { showToast } = useNotifications();

  const [mode, setMode] = useState(initialMode); // 'login' or 'register'
  const [role, setRole] = useState(defaultRole); // 'student', 'parent', 'teacher'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Google Sign-In with Username state
  const [isGoogleStep, setIsGoogleStep] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleUsername, setGoogleUsername] = useState('');

  // Lock background webpage scroll while modal is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  // Sync mode and role whenever modal opens or initialMode/defaultRole change
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRole(defaultRole);
      setErrorMsg('');
      setIsGoogleStep(false);
    }
  }, [isOpen, initialMode, defaultRole]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await login(email, password);
        if (!res.success) throw new Error(res.error || 'Invalid email or password');
        showToast('Signed in successfully! Welcome back.');
        if (onSuccess) onSuccess();
        onClose();
      } else {
        if (!fullName.trim()) throw new Error('Please enter your full name');
        const res = await register(email, password, fullName, role);
        if (!res.success) throw new Error(res.error || 'Registration failed');
        showToast(`Account created as ${role}! Welcome to MeroTutor.`);
        if (onSuccess) onSuccess();
        onClose();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Authentication error');
    } finally {
      setSubmitting(false);
    }
  }

  function handleGoogleEmailChange(val) {
    setGoogleEmail(val);
    const prefix = val.split('@')[0];
    if (prefix && (!googleUsername || googleUsername === prefix.slice(0, -1))) {
      setGoogleUsername(prefix);
    }
  }

  async function handleGoogleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const emailToUse = googleEmail.trim() || 'learner@gmail.com';
      const usernameToUse = googleUsername.trim() || emailToUse.split('@')[0];
      const res = await loginWithGoogle({
        email: emailToUse,
        username: usernameToUse,
        preferredRole: role,
      });
      if (!res.success) throw new Error(res.error || 'Google login failed');
      showToast(`Welcome, @${usernameToUse}! Signed in with Google.`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const modalTitle = isGoogleStep
    ? 'Continue with Google'
    : title || (mode === 'login' ? 'Sign In to MeroTutor' : 'Create Your Account');

  const modalSubtitle = isGoogleStep
    ? 'Enter your Gmail and choose your username for your MeroTutor profile.'
    : subtitle || (mode === 'login'
        ? 'Sign in with your email address or continue with Google'
        : 'Join thousands of learners and top educators across Nepal');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-float border border-slate-200 relative my-auto max-h-[88vh] overflow-y-auto overscroll-contain animate-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button onClick={onClose} className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center transition-colors" aria-label="Close">
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-brand-600 border border-blue-200 flex items-center justify-center mx-auto mb-3 shadow-sm font-bold text-lg">
            {isGoogleStep ? (
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.14z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
              </svg>
            ) : (
              <User className="w-6 h-6" />
            )}
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{modalTitle}</h2>
          <p className="text-slate-600 text-xs sm:text-sm mt-1.5 leading-relaxed">{modalSubtitle}</p>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {/* GOOGLE SIGN-IN USERNAME FLOW */}
        {isGoogleStep ? (
          <form onSubmit={handleGoogleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Your Gmail Address</label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={e => handleGoogleEmailChange(e.target.value)}
                  placeholder="e.g. aarav.sharma@gmail.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 font-medium"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Choose Username / Display Name</label>
                <span className="text-[11px] text-slate-400 font-semibold">like Instagram / Twitter</span>
              </div>
              <div className="relative flex items-center">
                <span className="text-slate-400 font-bold absolute left-3.5 text-sm pointer-events-none">@</span>
                <input
                  type="text"
                  required
                  value={googleUsername}
                  onChange={e => setGoogleUsername(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                  placeholder="aarav_sharma"
                  className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 font-medium"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">This will be your visible name on MeroTutor, not \"Google\".</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Join as:</label>
              <div className="grid grid-cols-3 gap-2">
                {[{ id: 'student', label: 'Student', icon: '🎒' }, { id: 'parent', label: 'Parent', icon: '👨‍👧' }, { id: 'teacher', label: 'Teacher', icon: '🎓' }].map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`p-2.5 rounded-xl border text-center transition-all ${role === r.id ? 'border-brand-600 bg-brand-50 text-brand-700 font-bold shadow-sm' : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium'}`}
                  >
                    <div className="text-base mb-0.5">{r.icon}</div>
                    <div className="text-xs">{r.label}</div>
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" disabled={submitting} className="w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 mt-2">
              {submitting ? <span>Signing in...</span> : <><span>Continue as @{googleUsername || 'username'}</span><ArrowRight className="w-4 h-4" /></>}
            </button>
            <button type="button" onClick={() => setIsGoogleStep(false)} className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors">
              ← Back to Email Sign-In
            </button>
          </form>
        ) : (
          <>
            {/* PROMINENT GOOGLE (GMAIL) BUTTON FIRST */}
            <div className="mb-5">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setIsGoogleStep(true);
                  if (!googleEmail && email) {
                    handleGoogleEmailChange(email);
                  }
                }}
                disabled={submitting}
                className="w-full py-3 px-4 rounded-2xl border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-sm flex items-center justify-center gap-3 transition-all shadow-sm"
              >
                <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.14z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                </svg>
                <span>Continue with Google (Gmail)</span>
              </button>
            </div>
            {/* Divider */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-3 text-slate-400 font-bold tracking-wider">Or with email address</span>
              </div>
            </div>
            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl mb-5 text-xs font-bold">
              <button type="button" onClick={() => { setMode('login'); setErrorMsg(''); }} className={`py-2 rounded-xl transition-all ${mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>Sign In with Email</button>
              <button type="button" onClick={() => { setMode('register'); setErrorMsg(''); }} className={`py-2 rounded-xl transition-all ${mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>Create Account</button>
            </div>
            {/* Role Selector (for Register) */}
            {mode === 'register' && (
              <div className="mb-5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">I want to join as:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[{ id: 'student', label: 'Student', icon: '🎒' }, { id: 'parent', label: 'Parent', icon: '👨‍👧' }, { id: 'teacher', label: 'Teacher', icon: '🎓' }].map(r => (
                    <button key={r.id} type="button" onClick={() => setRole(r.id)} className={`p-2.5 rounded-xl border text-center transition-all ${role === r.id ? 'border-brand-600 bg-brand-50 text-brand-700 font-bold shadow-sm' : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium'}`}> 
                      <div className="text-base mb-0.5">{r.icon}</div>
                      <div className="text-xs">{r.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/* Email & Password Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="e.g. Bipin Gurung" className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 font-medium" />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="your.email@example.com" className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 font-medium" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 font-medium" />
                </div>
              </div>
              <button type="submit" disabled={submitting} className="w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 mt-4">
                {submitting ? <span>Processing...</span> : <><span>{mode === 'login' ? 'Sign In with Email' : 'Create Account'}</span><ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
