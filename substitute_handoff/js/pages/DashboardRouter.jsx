import SignedIn from "../components/SignedIn.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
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
      {(user) => {
        const Dashboard = DASHBOARDS[user.role];
        return <Dashboard user={user} />;
      }}
    </SignedIn>
  );
}
