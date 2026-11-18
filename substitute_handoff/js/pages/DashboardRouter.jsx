import SignedIn from "../components/SignedIn.jsx";
import AdminDashboard from "./admin/AdminDashboard.jsx";
import SchoolOnboarding from "./SchoolOnboarding.jsx";
import SubstituteDashboard from "./SubstituteDashboard.jsx";
import TeacherDashboard from "./TeacherDashboard.jsx";

const DASHBOARDS = {
  teacher: TeacherDashboard,
  substitute: SubstituteDashboard,
  admin: AdminDashboard,
};

// /dashboard shows the home page for the logged-in user's role.
export default function DashboardRouter() {
  return (
    <SignedIn>
      {(user, onUserChange) => {
        if (user.role === "teacher" && user.school === null) {
          return <SchoolOnboarding user={user} onUserChange={onUserChange} />;
        }
        const Dashboard = DASHBOARDS[user.role];
        return <Dashboard user={user} />;
      }}
    </SignedIn>
  );
}
