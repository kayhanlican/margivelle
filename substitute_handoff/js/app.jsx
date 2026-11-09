import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RequestAccessPage from "./pages/RequestAccessPage";
import SubstituteSignup from "./pages/SubstituteSignup";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SubstituteSignup />} />
        <Route path="/request-account" element={<RequestAccessPage />} />
      </Routes>
    </BrowserRouter>
  );
}
