import { useState } from "react";
import SiteHeader from "../components/SiteHeader.jsx";
import AccountOptions from "../components/AccountOptions.jsx";
import {
  ArrowRight,
  UserRound,
  KeyRound,
  ClipboardList,
  Eye,
  EyeOff,
} from "lucide-react";

export default function SubstituteSignup() {
  const [form, setForm] = useState({
    fullname: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/v1/accounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullname: form.fullname,
          email: form.email,
          password: form.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      // Flask creates the session and sets the cookie.
      window.location.href = "/dashboard";
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="signup-page">
      {/* Shared Header */}
      <SiteHeader variant="auth" />

      <main className="signup-layout">
        {/* Left: Information and Illustration */}
        <section className="signup-info">
          <div className="signup-info-content">
            <span className="signup-eyebrow">FOR SUBSTITUTE TEACHERS</span>

            <h1>Your next classroom starts here.</h1>

            <p className="signup-info-description">
              Create your account and walk into every classroom prepared,
              confident, and ready to teach.
            </p>

            <div className="signup-benefits">
              <div className="signup-benefit">
                <div className="signup-benefit-icon">
                  <UserRound size={21} strokeWidth={2} />
                </div>

                <div>
                  <strong>One account, every classroom</strong>
                  <span>Keep your account wherever you teach.</span>
                </div>
              </div>

              <div className="signup-benefit">
                <div className="signup-benefit-icon">
                  <KeyRound size={21} strokeWidth={2} />
                </div>

                <div>
                  <strong>Easy classroom access</strong>
                  <span>Join a classroom with an access key.</span>
                </div>
              </div>

              <div className="signup-benefit">
                <div className="signup-benefit-icon">
                  <ClipboardList size={21} strokeWidth={2} />
                </div>

                <div>
                  <strong>Everything in one place</strong>
                  <span>Lesson plans, rosters, and classroom notes.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Signup Form */}
        <section className="signup-form-section">
          <div className="signup-form-content">
            <span className="signup-form-eyebrow">GET STARTED</span>

            <h2>Create your account</h2>

            <p className="signup-form-subtitle">
              Sign up as a substitute teacher. No school approval required.
            </p>

            <form onSubmit={handleSubmit}>
              {/* Full Name */}
              <div className="signup-field">
                <label htmlFor="signup-name">Full Name</label>

                <input
                  id="signup-name"
                  type="text"
                  name="fullname"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  value={form.fullname}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Email */}
              <div className="signup-field">
                <label htmlFor="signup-email">Email Address</label>

                <input
                  id="signup-email"
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Password */}
              <div className="signup-field">
                <label htmlFor="signup-password">Password</label>

                <div className="signup-password-wrapper">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Create a password"
                    autoComplete="new-password"
                    minLength={8}
                    value={form.password}
                    onChange={handleChange}
                    required
                  />

                  <button
                    type="button"
                    className="signup-password-toggle"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>

                <span className="signup-hint">
                  Must be at least 8 characters.
                </span>
              </div>

              {/* Confirm Password */}
              <div className="signup-field">
                <label htmlFor="signup-confirm">Confirm Password</label>

                <div className="signup-password-wrapper">
                  <input
                    id="signup-confirm"
                    type={showConfirm ? "text" : "password"}
                    name="confirmPassword"
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    required
                  />

                  <button
                    type="button"
                    className="signup-password-toggle"
                    onClick={() => setShowConfirm((previous) => !previous)}
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                    aria-pressed={showConfirm}
                  >
                    {showConfirm ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {/* Validation Message */}
              {error && (
                <p className="signup-error" role="alert">
                  {error}
                </p>
              )}

              {/* Submit */}
              <button
                type="submit"
                className="signup-submit"
                disabled={loading}
              >
                {loading ? "Creating Account..." : "Create Account"}
                <ArrowRight size={18} />
              </button>
            </form>

            {/* Shared Account Navigation */}
            <AccountOptions page="signup" />
          </div>
        </section>
      </main>
    </div>
  );
}
