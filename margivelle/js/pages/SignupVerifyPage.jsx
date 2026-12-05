import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiRequest } from "../api.js";
import { readStoredPreferences } from "../preferences.js";
import { LoadingRows } from "../components/Feedback.jsx";
import PublicLayout from "../components/PublicLayout.jsx";
import { CodeCheck } from "../components/VerifyEmail.jsx";

const VERIFY_PATH = "/signup/verify";
// Set in this tab when the signup form is sent.  sessionStorage survives a
// reload but not closing the tab, so a closed tab counts as quitting.
const STARTED_KEY = "margivelle.signupStarted";

export function markSignupStarted() {
  window.sessionStorage.setItem(STARTED_KEY, "1");
}

function cancelSignup() {
  window.sessionStorage.removeItem(STARTED_KEY);
  return apiRequest("/api/v1/accounts/signup", { method: "DELETE" }).catch(
    () => {},
  );
}

// Step two of signing up.  The account does not exist yet: the server keeps
// the signup pending until the emailed code is entered here, then creates
// the account and logs it in (see signup.py).  Leaving this page, or closing
// the tab, cancels the signup, as if it never happened.  There is no profile
// or app navigation here, because there is no account to show.
export default function SignupVerifyPage() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const verified = useRef(false);

  useEffect(() => {
    let ignore = false;
    if (!window.sessionStorage.getItem(STARTED_KEY)) {
      // Not started in this tab (it was closed, or the link was opened
      // directly): forget any old signup and begin again.
      cancelSignup().then(() => navigate("/signup", { replace: true }));
      return undefined;
    }
    apiRequest("/api/v1/accounts/signup")
      .then((result) => {
        if (!ignore) setPending(result);
      })
      .catch(() => {
        if (!ignore) navigate("/signup", { replace: true });
      });
    return () => {
      ignore = true;
      // Wait a tick: React may remount at once (development), which is not
      // leaving.  Moving to any other page is.
      setTimeout(() => {
        if (!verified.current && window.location.pathname !== VERIFY_PATH) {
          cancelSignup();
        }
      }, 0);
    };
  }, [navigate]);

  async function verify(code) {
    await apiRequest("/api/v1/accounts/signup/verify", {
      method: "POST",
      body: { code },
    });
    verified.current = true;
    window.sessionStorage.removeItem(STARTED_KEY);
    // Appearance chosen before signing up becomes the account's own.
    await apiRequest("/api/v1/accounts/me/settings", {
      method: "PATCH",
      body: readStoredPreferences(),
    }).catch(() => {});
    navigate("/dashboard", { replace: true });
  }

  function startOver() {
    navigate(pending?.role === "teacher" ? "/signup?role=teacher" : "/signup", {
      replace: true,
    });
  }

  return (
    <PublicLayout nav={false}>
      {pending ? (
        <CodeCheck
          email={pending.email}
          intro="One last step"
          onVerify={verify}
          onResend={() =>
            apiRequest("/api/v1/accounts/signup/resend", { method: "POST" })
          }
          onDifferentEmail={startOver}
        />
      ) : (
        <div className="verify-page">
          <LoadingRows rows={3} />
        </div>
      )}
    </PublicLayout>
  );
}
