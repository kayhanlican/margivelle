import { useState } from "react";
import { Link } from "react-router-dom";

import { Notice } from "../components/Feedback.jsx";
import { AuthLayout } from "../components/PublicLayout.jsx";

// Teacher accounts are created by the school for now; this page explains
// that and collects nothing.
export default function RequestAccessPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <AuthLayout
      eyebrow="For teachers"
      statement="Your classroom logbook, ready to hand over."
      points={[
        "Keep lesson plans, notes, roster, and seating together.",
        "Create a code when you need a substitute.",
        "Choose exactly what they see, and for how long.",
      ]}
    >
      <div className="auth-card">
        <h1 className="auth-title">Request teacher access</h1>
        <p className="auth-subtitle">
          Teacher accounts are set up through your school.
        </p>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
          }}
        >
          <div className="field">
            <label className="field-label" htmlFor="request-name">
              Full name
            </label>
            <input
              id="request-name"
              className="input"
              autoComplete="name"
              placeholder="e.g., Jordan Lee"
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="request-email">
              School email
            </label>
            <input
              id="request-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@school.edu"
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="request-school">
              School
            </label>
            <input
              id="request-school"
              className="input"
              autoComplete="organization"
              placeholder="e.g., Arbor Creek Middle School"
              required
            />
          </div>
          {submitted && (
            <Notice tone="info">
              Online requests aren&apos;t available yet. Please ask your school
              administrator to set up your account.
            </Notice>
          )}
          <button type="submit" className="btn btn--primary btn--lg btn--block">
            Send request
          </button>
        </form>
        <p className="auth-alt">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
