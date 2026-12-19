import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

// Wraps pages that need a signed-in user. Shows the right thing for every state:
// loading, "server unreachable" (token kept, retry), or "please sign in".
export default function RequireAuth({ from, title, message, children }) {
  const { user, token, loading, authError, retry } = useAuth();
  if (loading) return <div className="container section">Loading...</div>;
  if (!user && token && authError)
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <h1>{title}</h1>
          <p className="alert error">{authError}</p>
          <button className="btn" onClick={retry}>Try again</button>
        </div>
      </div>
    );
  if (!user)
    return (
      <div className="container narrow section">
        <div className="panel center-panel">
          <h1>{title}</h1>
          <p className="muted">{message}</p>
          <div className="row center-row">
            <Link className="btn" to="/signin" state={{ from }}>Sign in</Link>
            <Link className="btn btn-ghost" to="/signup" state={{ from }}>Create account</Link>
          </div>
        </div>
      </div>
    );
  return children;
}
