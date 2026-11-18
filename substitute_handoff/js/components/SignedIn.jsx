import { Navigate } from "react-router-dom";
import { TriangleAlert } from "lucide-react";

import { useApiData } from "../api.js";
import AppShell from "./AppShell.jsx";
import { LoadingRows, PageState } from "./Feedback.jsx";

// Loads the logged-in user and renders children(user) inside the app shell.
// roles limits who may open the page; others go to their dashboard.
// apiRequest() already sends logged-out visitors to /login.
export default function SignedIn({ roles, children }) {
  const {
    data: user,
    error,
    reload,
  } = useApiData("/api/v1/accounts/sessions/me");

  if (error) {
    return (
      <PageState
        icon={TriangleAlert}
        title="We couldn't load your account"
        action={
          <button type="button" className="btn btn--secondary" onClick={reload}>
            Try again
          </button>
        }
      >
        {error}
      </PageState>
    );
  }
  if (!user) {
    return (
      <div className="page">
        <LoadingRows rows={4} />
      </div>
    );
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AppShell user={user}>{children(user)}</AppShell>;
}
