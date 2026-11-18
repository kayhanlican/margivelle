import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { TriangleAlert } from "lucide-react";

import { useApiData } from "../api.js";
import { applyPreferences } from "../preferences.js";
import AppShell from "./AppShell.jsx";
import { LoadingRows, PageState } from "./Feedback.jsx";

// Loads the logged-in user and renders children(user, onUserChange) inside
// the app shell.  The account's saved appearance settings are applied once
// it loads.  roles limits who may open the page; requireSchool also needs an
// approved school.  Others go to their dashboard.  apiRequest() already
// sends logged-out visitors to /login.
export default function SignedIn({ roles, requireSchool = false, children }) {
  const {
    data: user,
    error,
    reload,
    setData,
  } = useApiData("/api/v1/accounts/sessions/me");

  useEffect(() => {
    if (user) applyPreferences(user.preferences);
  }, [user]);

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
  if (
    (roles && !roles.includes(user.role)) ||
    (requireSchool && user.school === null)
  ) {
    return <Navigate to="/dashboard" replace />;
  }
  return (
    <AppShell user={user} onUserChange={setData}>
      {children(user, setData)}
    </AppShell>
  );
}
