import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";

import SubstituteDashboard from "./SubstituteDashboard";
import TeacherDashboard from "./TeacherDashboard";
import AdminDashboard from "./AdminDashboard";

export default function DashboardRouter() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/accounts/sessions/me")
      .then((response) => {
        if (!response.ok) {
          return null;
        }
        return response.json();
      })
      .then((data) => {
        setUser(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <p>Loading...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === "substitute") {
    return <SubstituteDashboard user={user} />;
  }

  if (user.role === "teacher") {
    return <TeacherDashboard user={user} />;
  }

  if (user.role === "admin") {
    return <AdminDashboard user={user} />;
  }

  return <p>Unknown user role.</p>;
}
