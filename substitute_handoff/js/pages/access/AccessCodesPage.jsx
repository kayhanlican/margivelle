import { useState } from "react";
import { Navigate } from "react-router-dom";
import { History, KeyRound, Mail, Plus, X } from "lucide-react";

import { apiRequest, useApiData } from "../../api.js";
import { sharedLabels } from "../../categories.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import CopyButton from "../../components/CopyButton.jsx";
import DashboardLayout, {
  DashboardSection,
} from "../../components/DashboardLayout.jsx";
import { formatDateTime } from "../../dates.js";
import { TEACHER_NAV } from "../teacherNav.js";
import AccessCodeCard from "./AccessCodeCard.jsx";
import { isCurrent } from "./accessCodes.js";
import GenerateCodeDialog from "./GenerateCodeDialog.jsx";
import ShareCodeDialog from "./ShareCodeDialog.jsx";

// The teacher's access-code page: generate codes, and review current and
// past codes.  Only teachers can open it.
export default function AccessCodesPage() {
  const { data: user, error } = useApiData("/api/v1/accounts/sessions/me");

  if (error) return <p className="dashboard-error">{error}</p>;
  if (!user) return <p>Loading...</p>;
  if (user.role !== "teacher") return <Navigate to="/dashboard" replace />;
  return <AccessCodes user={user} />;
}

function AccessCodes({ user }) {
  const classesApi = useApiData("/api/v1/classes");
  const codesApi = useApiData("/api/v1/access-codes");
  const [view, setView] = useState("current");
  const [notice, setNotice] = useState("");
  const [newCode, setNewCode] = useState(null);
  // Open dialog: "generate", {share: code}, or {revoke: code}.
  const [dialog, setDialog] = useState(null);

  const codes = codesApi.data ?? [];
  const currentCodes = codes.filter(isCurrent);
  const pastCodes = codes.filter((code) => !isCurrent(code));
  const shownCodes = view === "current" ? currentCodes : pastCodes;

  function handleGenerated(code) {
    setDialog(null);
    setNewCode(code);
    setNotice("");
    setView("current");
    codesApi.reload();
  }

  function handleShared(email) {
    setDialog(null);
    setNotice(`Code sent to ${email}.`);
    codesApi.reload();
  }

  async function revoke() {
    const code = dialog.revoke;
    await apiRequest(`/api/v1/access-codes/${code.access_code_id}/revoke`, {
      method: "POST",
    });
    setDialog(null);
    if (newCode?.access_code_id === code.access_code_id) setNewCode(null);
    setNotice(`${code.code} was revoked and moved to Past.`);
    codesApi.reload();
  }

  const tabs = [
    {
      id: "current",
      label: "Current",
      icon: KeyRound,
      count: currentCodes.length,
    },
    { id: "past", label: "Past", icon: History, count: pastCodes.length },
  ];

  return (
    <DashboardLayout
      user={user}
      roleLabel="Teacher"
      eyebrow="TEACHER WORKSPACE"
      title="Substitute Access"
      subtitle="Generate access codes and control what substitutes can see."
      navItems={TEACHER_NAV}
      activeHref="/access-codes"
    >
      {(classesApi.error || codesApi.error) && (
        <p className="dashboard-error" role="alert">
          {classesApi.error || codesApi.error}
        </p>
      )}

      <DashboardSection
        title="Access Codes"
        description="Current codes can still give access. Past codes have expired or were revoked."
        actions={
          <button
            type="button"
            className="dashboard-primary-button"
            onClick={() => setDialog("generate")}
            disabled={classesApi.data === null}
            data-cy="open-access-form"
          >
            <Plus size={18} />
            Generate Access Code
          </button>
        }
      >
        {notice && (
          <div className="access-notice" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="classroom-icon-button"
              onClick={() => setNotice("")}
              aria-label="Dismiss"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {newCode && (
          <div className="access-new-code">
            <div className="access-new-code-top">
              <span className="access-new-code-label">New access code</span>
              <button
                type="button"
                className="classroom-icon-button"
                onClick={() => setNewCode(null)}
                aria-label="Dismiss"
              >
                <X size={16} />
              </button>
            </div>
            <strong className="access-new-code-value" data-cy="generated-code">
              {newCode.code}
            </strong>
            <p>
              {newCode.classes.map((classroom) => classroom.name).join(", ")} ·{" "}
              {sharedLabels(newCode.shared)} ·{" "}
              {formatDateTime(newCode.starts_at)} to{" "}
              {formatDateTime(newCode.ends_at)}
            </p>
            <div className="access-card-actions">
              <CopyButton text={newCode.code} />
              <button
                type="button"
                className="dashboard-small-button"
                onClick={() => setDialog({ share: newCode })}
              >
                <Mail size={15} /> Share by Email
              </button>
            </div>
          </div>
        )}

        <nav className="classroom-tabs access-tabs" aria-label="Access codes">
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              className={
                view === id
                  ? "classroom-tab classroom-tab-active"
                  : "classroom-tab"
              }
              onClick={() => setView(id)}
              aria-current={view === id ? "page" : undefined}
              data-cy={`codes-tab-${id}`}
            >
              <Icon size={18} /> {label}
              <span className="access-tab-count">{count}</span>
            </button>
          ))}
        </nav>

        {codesApi.data === null && <p>Loading access codes...</p>}
        {codesApi.data !== null && shownCodes.length === 0 && (
          <div className="access-empty">
            <h3>
              {view === "current" ? "No current access codes" : "No past codes"}
            </h3>
            <p>
              {view === "current"
                ? "Generate a code to give a substitute access to your classes."
                : "Expired and revoked codes appear here."}
            </p>
          </div>
        )}
        <div className="access-list" data-cy={`codes-${view}`}>
          {shownCodes.map((code) => (
            <AccessCodeCard
              key={code.access_code_id}
              code={code}
              onShare={(item) => setDialog({ share: item })}
              onRevoke={(item) => setDialog({ revoke: item })}
            />
          ))}
        </div>
      </DashboardSection>

      {dialog === "generate" && (
        <GenerateCodeDialog
          classes={classesApi.data}
          onClose={() => setDialog(null)}
          onGenerated={handleGenerated}
        />
      )}
      {dialog?.share && (
        <ShareCodeDialog
          code={dialog.share}
          onClose={() => setDialog(null)}
          onShared={handleShared}
        />
      )}
      {dialog?.revoke && (
        <ConfirmDialog
          title="Revoke access code?"
          message={`${dialog.revoke.code} will stop working immediately. A substitute who used it loses access on their next page load. The code stays in your Past list.`}
          confirmLabel="Revoke Code"
          onCancel={() => setDialog(null)}
          onConfirm={revoke}
        />
      )}
    </DashboardLayout>
  );
}
