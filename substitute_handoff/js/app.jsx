import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RequestAccessPage from "./pages/RequestAccessPage";
import SubstituteSignup from "./pages/SubstituteSignup";
import DashboardRouter from "./pages/DashboardRouter";
import AccessCodesPage from "./pages/access/AccessCodesPage.jsx";
import ClassroomPage from "./pages/classroom/ClassroomPage.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SubstituteSignup />} />
        <Route path="/request-account" element={<RequestAccessPage />} />
        <Route path="/dashboard" element={<DashboardRouter />} />
        <Route path="/access-codes" element={<AccessCodesPage />} />
        <Route path="/classes/:classUuid" element={<ClassroomPage />} />
      </Routes>
    </BrowserRouter>
  );
}
