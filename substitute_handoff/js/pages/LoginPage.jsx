import { useState } from "react";
import { useNavigate } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import AccountOptions from "../components/AccountOptions.jsx";
import {
  BookOpen,
  UsersRound,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
} from "lucide-react";

export default function LoginPage() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/v1/accounts/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Invalid email or password.");
        return;
      }

      navigate("/dashboard", { replace: true });
    } catch {
      setMessage("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      {/* Shared Header */}
      <SiteHeader variant="auth" />

      <main className="login-layout">
        {/* Left: Information and Illustration */}
        <section className="login-info">
          <div className="login-info-content">
            <h1>Everything you need for a smoother school day.</h1>

            <p className="login-info-description">
              Lesson plans, classroom information, and substitute assignments in
              one secure place.
            </p>

            <div className="login-benefits">
              <div className="login-benefit">
                <span className="login-benefit-icon">
                  <BookOpen size={27} />
                </span>
                <span>Classroom materials</span>
              </div>

              <div className="login-benefit">
                <span className="login-benefit-icon">
                  <UsersRound size={27} />
                </span>
                <span>Role-based access</span>
              </div>

              <div className="login-benefit">
                <span className="login-benefit-icon">
                  <ShieldCheck size={27} />
                </span>
                <span>Connected school teams</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Login Form */}
        <section className="login-form-section">
          <div className="login-form-content">
            <h2>Welcome back</h2>

            <p className="login-subtitle">Sign in to access your dashboard.</p>

            <form onSubmit={handleSubmit}>
              {/* Email */}
              <div className="login-field">
                <label htmlFor="login-email">Email Address</label>

                <div className="login-input-wrapper">
                  <Mail size={21} />

                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    placeholder="Enter your email address"
                    autoComplete="username"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div className="login-field">
                <div className="login-label-row">
                  <label htmlFor="login-password">Password</label>

                  <button
                    type="button"
                    className="forgot-password"
                    onClick={() =>
                      setMessage(
                        "Password reset is not available yet. Please contact your school administrator.",
                      )
                    }
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="login-input-wrapper">
                  <LockKeyhole size={21} />

                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={form.password}
                    onChange={handleChange}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
                  </button>
                </div>
              </div>

              {/* Authentication Message */}
              {message && (
                <p className="login-message" role="status">
                  {message}
                </p>
              )}

              {/* Submit */}
              <button type="submit" className="login-submit" disabled={loading}>
                <LogIn size={22} />
                {loading ? "Logging In..." : "Log In"}
              </button>
            </form>

            {/* Shared Account Navigation */}
            <AccountOptions page="login" />
          </div>
        </section>
      </main>
    </div>
  );
}
