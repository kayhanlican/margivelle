import { useApiData } from "../api.js";
import AdminDashboard from "./AdminDashboard.jsx";
import SubstituteDashboard from "./SubstituteDashboard.jsx";
import TeacherDashboard from "./TeacherDashboard.jsx";

// Loads the logged-in user once and shows the dashboard for their role.
// apiRequest() sends a logged-out visitor to /login.
export default function DashboardRouter() {
  const { data: user, error } = useApiData("/api/v1/accounts/sessions/me");

  if (error) return <p className="dashboard-error">{error}</p>;
  if (!user) return <p>Loading...</p>;
  if (user.role === "teacher") return <TeacherDashboard user={user} />;
  if (user.role === "substitute") return <SubstituteDashboard user={user} />;
  return <AdminDashboard user={user} />;
}
