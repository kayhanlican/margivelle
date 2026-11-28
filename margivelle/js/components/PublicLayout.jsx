import { useState } from "react";
import { Link } from "react-router-dom";

import { applyPreferences, readStoredPreferences } from "../preferences.js";
import { Segmented } from "./Controls.jsx";
import { THEME_OPTIONS as GUEST_THEME_OPTIONS } from "./UserMenu.jsx";

import Brand from "./Logo.jsx";

// Header and footer for pages a visitor sees before logging in.
export default function PublicLayout({ children, nav = true }) {
  return (
    <div className="public">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="public-header">
        <div className="public-header-inner">
          <Brand to="/" />
          {nav && (
            <nav className="public-nav" aria-label="Main">
              <a className="nav-link public-nav-anchor" href="/#how-it-works">
                How it works
              </a>
              <a className="nav-link public-nav-anchor" href="/#questions">
                Questions
              </a>
              <a
                className="nav-link public-nav-anchor"
                href="/#help"
                data-cy="nav-help"
              >
                Help
              </a>
              <Link className="btn btn--ghost" to="/login">
                Log in
              </Link>
              <Link className="btn btn--primary" to="/signup">
                Sign up
              </Link>
            </nav>
          )}
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="public-footer">
        <div className="public-footer-inner">
          <Brand to="/" />
          <p className="muted">
            Built for EECS 497 at the University of Michigan. All student data
            is fictional.{" "}
            <Link to="/support" data-cy="footer-support">
              Need help? Contact support
            </Link>
          </p>
          <GuestThemeSwitch />
        </div>
      </footer>
    </div>
  );
}

// Before signing in, the theme is remembered in this browser only.  After
// signing in, the account's saved theme takes over.
function GuestThemeSwitch() {
  const [theme, setTheme] = useState(() => readStoredPreferences().theme);
  return (
    <Segmented
      label="Theme"
      size="sm"
      value={theme}
      options={GUEST_THEME_OPTIONS}
      onChange={(value) => {
        setTheme(value);
        applyPreferences({ ...readStoredPreferences(), theme: value });
      }}
    />
  );
}

// Two-column layout for login, signup, and access requests: a quiet
// statement on the left, the form on the right.
export function AuthLayout({ eyebrow, statement, points, children }) {
  return (
    <PublicLayout nav={false}>
      <div className="auth">
        <section className="auth-aside" aria-label="About Margivelle">
          <span className="eyebrow">{eyebrow}</span>
          <p className="auth-statement">{statement}</p>
          <ul className="auth-points">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <section className="auth-main">{children}</section>
      </div>
    </PublicLayout>
  );
}
