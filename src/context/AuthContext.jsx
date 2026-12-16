import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext(null);
const USER_STORAGE_KEY = 'merotutor_auth_user_v2';

export const DEMO_USERS = {
  student: {
    id: 'usr-student-1',
    email: 'student@merotutor.com',
    fullName: 'Aayush Maharjan',
    role: 'student',
    avatar: null,
    phone: '+977 9841234567',
    address: 'Kathmandu, Nepal'
  },
  parent: {
    id: 'usr-parent-1',
    email: 'parent@merotutor.com',
    fullName: 'Ramesh Sharma',
    role: 'parent',
    avatar: null,
    phone: '+977 9851098765',
    address: 'Lalitpur, Nepal'
  },
  teacher: {
    id: 't-1',
    email: 'pooja.math@merotutor.com',
    fullName: 'Pooja Sharma',
    role: 'teacher',
    avatar: null,
    phone: '+977 9812345678',
    address: 'Kathmandu, Nepal'
  },
  admin: {
    id: 'usr-admin-1',
    email: 'admin@merotutor.com',
    fullName: 'Platform Admin',
    role: 'admin',
    avatar: null,
    phone: '+977 9801122334',
    address: 'Tinkune, Kathmandu, Nepal'
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      localStorage.removeItem('merotutor_auth_user');
      const saved = localStorage.getItem(USER_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);

  // Verify saved JWT session against the Express backend on startup
  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    apiRequest('/api/auth/me')
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
        }
      })
      .catch(() => {
        // Token expired or invalid
        setAuthToken(null);
        localStorage.removeItem(USER_STORAGE_KEY);
        setUser(null);
      });
  }, []);

  function persistSession(userData, token) {
    if (token) setAuthToken(token);
    setUser(userData);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
  }

  // Email / Password Login
  async function login(email, password) {
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password }
      });
      persistSession(data.user, data.token);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }

  // Registration with Role
  async function register(email, password, fullName, role = 'student') {
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { email, password, fullName, role }
      });
      persistSession(data.user, data.token);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }

  // Google Sign-In with Custom Username
  async function loginWithGoogle({ email, username, preferredRole = 'student' } = {}) {
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/google', {
        method: 'POST',
        body: { email, username, preferredRole }
      });
      persistSession(data.user, data.token);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }

  // Logout
  async function logout() {
    setAuthToken(null);
    setUser(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem('merotutor_auth_user');
  }

  // Role Switcher for Testing
  async function switchDemoRole(role) {
    try {
      const data = await apiRequest('/api/auth/demo-switch', {
        method: 'POST',
        body: { role }
      });
      persistSession(data.user, data.token);
    } catch (err) {
      console.error('Failed to switch demo role:', err);
    }
  }

  const value = {
    user,
    loading,
    login,
    register,
    loginWithGoogle,
    logout,
    switchDemoRole,
    isAuthenticated: Boolean(user),
    isStudent: user?.role === 'student' || user?.role === 'parent',
    isParent: user?.role === 'parent',
    isTeacher: user?.role === 'teacher',
    isAdmin: user?.role === 'admin'
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
