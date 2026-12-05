import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { Compass } from "lucide-react";

import { PageState } from "./components/Feedback.jsx";
import PublicLayout from "./components/PublicLayout.jsx";
import AccessCodesPage from "./pages/access/AccessCodesPage.jsx";
import AccessRequestsPage from "./pages/admin/AccessRequestsPage.jsx";
import ClassroomPage from "./pages/classroom/ClassroomPage.jsx";
import DashboardRouter from "./pages/DashboardRouter.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RequestAccessPage from "./pages/RequestAccessPage.jsx";
import SettingsPage from "./pages/settings/SettingsPage.jsx";
import SignupVerifyPage from "./pages/SignupVerifyPage.jsx";
import SubstituteSignup from "./pages/SubstituteSignup.jsx";
import SupportPage from "./pages/SupportPage.jsx";

function NotFound() {
  return (
    <PublicLayout>
      <PageState
        icon={Compass}
        title="Page not found"
        action={
          <Link className="btn btn--secondary" to="/">
            Go home
          </Link>
        }
      >
        The page you&apos;re looking for doesn&apos;t exist.
      </PageState>
    </PublicLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SubstituteSignup />} />
        <Route path="/signup/verify" element={<SignupVerifyPage />} />
        <Route path="/request-account" element={<RequestAccessPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/dashboard" element={<DashboardRouter />} />
        <Route path="/access-codes" element={<AccessCodesPage />} />
        <Route path="/requests" element={<AccessRequestsPage />} />
        <Route
          path="/settings"
          element={<Navigate to="/settings/profile" replace />}
        />
        <Route path="/settings/:section" element={<SettingsPage />} />
        <Route path="/classes/:classUuid" element={<ClassroomPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
