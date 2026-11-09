import { Link } from "react-router-dom";
import { BookOpen, ArrowLeft, UserRound, UserRoundPlus } from "lucide-react";

export default function SiteHeader({ variant = "auth" }) {
  return (
    <header className="unified-header">
      <Link to="/" className="unified-brand">
        <BookOpen size={32} />
        <span>Substitute Handoff</span>
      </Link>

      {variant === "landing" ? (
        <nav className="unified-nav" aria-label="Main navigation">
          <a href="#features" className="header-nav-link">
            Features
          </a>

          <a href="#faq" className="header-nav-link">
            Help
          </a>

          <Link to="/login" className="header-login-button">
            <UserRound size={19} />
            Log In
          </Link>

          <Link to="/signup" className="header-signup-button">
            <UserRoundPlus size={19} />
            Sign Up
          </Link>

          <Link to="/request-account" className="header-request-button">
            Request Access
          </Link>
        </nav>
      ) : (
        <Link to="/" className="auth-back">
          <ArrowLeft size={19} />
          Back to Home
        </Link>
      )}
    </header>
  );
}
