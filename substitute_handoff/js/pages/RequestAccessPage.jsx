import { Navigate } from "react-router-dom";

// Teachers now sign up and then request access to their school from their
// dashboard.  Old links to /request-account land on teacher signup.
export default function RequestAccessPage() {
  return <Navigate to="/signup?role=teacher" replace />;
}
