import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Only these answers mean "this token is no good". Network errors and 5xx must NOT sign the user out.
const TOKEN_REJECTED = [401, 403, 404];
const KEY = "mt_token";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => !!localStorage.getItem(KEY));
  const [authError, setAuthError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const loadedFor = useRef(null); // the token whose user is already in state (skips a pointless /me call)

  useEffect(() => {
    if (!token) { loadedFor.current = null; setUser(null); setAuthError(""); setLoading(false); return undefined; }
    if (loadedFor.current === token) { setLoading(false); return undefined; }
    let cancelled = false;
    setLoading(true); setAuthError("");
    api("/me", { token })
      .then((u) => { if (!cancelled) { loadedFor.current = token; setUser(u); } })
      .catch((err) => {
        if (cancelled) return;
        if (TOKEN_REJECTED.includes(err.status)) {
          localStorage.removeItem(KEY); loadedFor.current = null; setToken(null); setUser(null);
        } else {
          setAuthError(err.message); // keep the token; the user can retry
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, attempt]);

  const startSession = (data) => {
    localStorage.setItem(KEY, data.token);
    loadedFor.current = data.token; // the response already contains the user, no /me needed
    setUser(data.user); setAuthError(""); setToken(data.token);
  };
  const signIn = async (email, password) => startSession(await api("/auth/signin", { method: "POST", body: { email, password } }));
  const signUp = async (name, email, password) => startSession(await api("/auth/signup", { method: "POST", body: { name, email, password } }));
  const signOut = () => { localStorage.removeItem(KEY); loadedFor.current = null; setToken(null); setUser(null); };
  // after a password change the server issues a fresh token; keep the current device signed in
  const replaceToken = (next) => { localStorage.setItem(KEY, next); loadedFor.current = next; setToken(next); };
  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  return (
    <AuthContext.Provider value={{ token, user, setUser, loading, authError, retry, signIn, signUp, signOut, replaceToken }}>
      {children}
    </AuthContext.Provider>
  );
}
