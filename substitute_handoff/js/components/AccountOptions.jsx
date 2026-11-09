import { Link } from "react-router-dom";

export default function AccountOptions({ page = "login" }) {
  return (
    <div className="account-options">
      {page !== "login" && (
        <p className="account-options-login">
          Already have an account? <Link to="/login">Log In</Link>
        </p>
      )}

      <div className="account-options-divider">
        <span>
          {page === "login"
            ? "Don't have an account?"
            : page === "signup"
              ? "Not a substitute teacher?"
              : "Not a teacher?"}
        </span>
      </div>

      <div className="account-options-links">
        {page !== "signup" && (
          <p className="account-options-row">
            Substitute teacher? <Link to="/signup">Sign Up</Link>
          </p>
        )}

        {page !== "request" && (
          <p className="account-options-row">
            Teacher? <Link to="/request-account">Request Access</Link>
          </p>
        )}

        <p className="account-options-row">
          Representing a school? <Link to="/contact">Contact Our Team</Link> to
          discuss pricing and onboarding.
        </p>
      </div>
    </div>
  );
}
