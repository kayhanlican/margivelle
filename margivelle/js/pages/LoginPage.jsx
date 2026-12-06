import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";

import { apiRequest, safeNextPath } from "../api.js";
import { AuthLayout } from "../components/PublicLayout.jsx";

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/v1/accounts/sessions", {
        method: "POST",
        body: { email, password },
      });
      // Back to the page that needed a login, if there was one.
      const next = safeNextPath(searchParams.get("next"));
      navigate(next || "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Margivelle"
      statement="The classroom, ready for whoever walks in."
      points={[
        "Teachers keep lesson plans, notes, rosters, and seating in one place.",
        "Substitutes see only what they were given, only while they need it.",
      ]}
    >
      <div className="auth-card">
        <h1 className="auth-title">Log in</h1>
        <p className="auth-subtitle">
          Welcome back. Use your school or personal email.
        </p>
        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <label className="field-label" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@school.edu"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="login-password">
              Password
            </label>
            <div className="input-with-button">
              <input
                id="login-password"
                className="input"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn--ghost btn--icon btn--sm"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="btn btn--primary btn--lg btn--block"
            disabled={busy}
          >
            {busy ? "Logging in…" : "Log in"}
          </button>
        </form>
        <p className="auth-alt">
          Substitute or teacher? <Link to="/signup">Create an account</Link>
          <br />
          School administrator? <Link to="/support">Contact us</Link>
          <br />
          Need help? <Link to="/support">Contact support</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
