import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Only these answers mean "not signed in". Network errors and 5xx must keep the retry prompt.
const TOKEN_REJECTED = [401, 403, 404];
const LEGACY_KEY = "mt_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isNewSignup, setIsNewSignup] = useState(() => {
    try { return sessionStorage.getItem("mt_new_signup") === "1"; } catch { return false; }
  });
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const skipNextMe = useRef(false);

  useEffect(() => {
    try { localStorage.removeItem(LEGACY_KEY); } catch { /* ignore storage errors */ }
  }, []);

  useEffect(() => {
    if (skipNextMe.current) { skipNextMe.current = false; setLoading(false); return undefined; }
    let cancelled = false;
    setLoading(true); setAuthError("");
    api("/me")
      .then((u) => { if (!cancelled) setUser(u); })
      .catch((err) => {
        if (cancelled) return;
        if (TOKEN_REJECTED.includes(err.status)) {
          setUser(null);
        } else {
          setAuthError(err.message);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  const startSession = (data, newSignup = false) => {
    skipNextMe.current = true;
    setUser(data.user);
    setIsNewSignup(newSignup);
    try {
      if (newSignup) sessionStorage.setItem("mt_new_signup", "1");
      else sessionStorage.removeItem("mt_new_signup");
    } catch { /* ignore storage errors */ }
    setAuthError("");
    setLoading(false);
  };
  const signIn = async (email, password) => startSession(await api("/auth/signin", { method: "POST", body: { email, password } }), false);
  const signUp = async (name, email, password) => startSession(await api("/auth/signup", { method: "POST", body: { name, email, password } }), true);
  const signOut = () => {
    setUser(null);
    setIsNewSignup(false);
    try { sessionStorage.removeItem("mt_new_signup"); } catch { /* ignore storage errors */ }
    setAuthError("");
    api("/auth/signout", { method: "POST" }).catch(() => {});
  };
  // Backend sets fresh HttpOnly + CSRF cookies on password change; no client token storage needed.
  const replaceToken = () => {};
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const token = user ? "cookie" : null;

  return (
    <AuthContext.Provider value={{ token, user, isNewSignup, setUser, loading, authError, retry, signIn, signUp, signOut, replaceToken }}>
      {children}
    </AuthContext.Provider>
  );
}
