import { useState } from "react";
import SiteHeader from "../components/SiteHeader.jsx";
import AccountOptions from "../components/AccountOptions.jsx";
import {
  ArrowRight,
  ClipboardList,
  ShieldCheck,
  CheckCircle2,
  UserRound,
  Mail,
  Building2,
} from "lucide-react";

export default function RequestAccessPage() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    school: "",
    message: "",
  });

  const [notice, setNotice] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setNotice("");
  }

  function handleSubmit(event) {
    event.preventDefault();

    // TODO: Connect to Flask backend.
    // All requests from this page are for the teacher role.
    // The backend must enforce role = "teacher".

    setNotice(
      "Teacher access requests are not connected yet. Please contact your school administrator.",
    );
  }

  return (
    <div className="request-page">
      {/* Shared Header */}
      <SiteHeader variant="auth" />

      <main className="request-layout">
        {/* Left: Information and Illustration */}
        <section className="request-info">
          <div className="request-info-content">
            <h1>Join your school community.</h1>

            <p className="request-info-description">
              Request access to your school&apos;s Substitute Handoff platform.
              Prepare lesson plans, organize classroom information, and make
              every substitute handoff easier.
            </p>

            <div className="request-process">
              <div className="request-process-item">
                <span className="request-process-icon">
                  <ClipboardList size={27} />
                </span>

                <div>
                  <h3>Submit your information</h3>
                  <p>Tell us about yourself and where you teach.</p>
                </div>
              </div>

              <div className="request-process-item">
                <span className="request-process-icon">
                  <ShieldCheck size={27} />
                </span>

                <div>
                  <h3>School verification</h3>
                  <p>School administrator reviews your access request.</p>
                </div>
              </div>

              <div className="request-process-item">
                <span className="request-process-icon">
                  <CheckCircle2 size={27} />
                </span>

                <div>
                  <h3>Get started</h3>
                  <p>Receive instructions to activate your account.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Request Form */}
        <section className="request-form-section">
          <div className="request-form-content">
            <h2>Request Teacher Access</h2>

            <p className="request-subtitle">
              Fill out the form below to request access through your school.
            </p>

            <form onSubmit={handleSubmit}>
              {/* Full Name */}
              <div className="login-field">
                <label htmlFor="request-name">Full Name</label>

                <div className="login-input-wrapper">
                  <UserRound size={21} />

                  <input
                    id="request-name"
                    type="text"
                    name="fullName"
                    placeholder="Enter your full name"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              {/* School Email */}
              <div className="login-field">
                <label htmlFor="request-email">School Email Address</label>

                <div className="login-input-wrapper">
                  <Mail size={21} />

                  <input
                    id="request-email"
                    type="email"
                    name="email"
                    placeholder="name@school.edu"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              {/* School Name */}
              <div className="login-field">
                <label htmlFor="request-school">School Name</label>

                <div className="login-input-wrapper">
                  <Building2 size={21} />

                  <input
                    id="request-school"
                    type="text"
                    name="school"
                    placeholder="Enter your school name"
                    autoComplete="organization"
                    value={form.school}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              {/* Additional Information */}
              <div className="login-field">
                <label htmlFor="request-message">
                  Additional Information
                  <span className="request-optional">(Optional)</span>
                </label>

                <textarea
                  id="request-message"
                  name="message"
                  className="request-textarea"
                  placeholder="Anything else your school administrator should know?"
                  rows={3}
                  value={form.message}
                  onChange={handleChange}
                />
              </div>

              {/* Notice */}
              {notice && (
                <p className="login-message" role="status">
                  {notice}
                </p>
              )}

              {/* Submit */}
              <button type="submit" className="login-submit request-submit">
                Submit Request
                <ArrowRight size={22} />
              </button>
            </form>

            {/* Shared Account Navigation */}
            <AccountOptions page="request" />
          </div>
        </section>
      </main>
    </div>
  );
}
