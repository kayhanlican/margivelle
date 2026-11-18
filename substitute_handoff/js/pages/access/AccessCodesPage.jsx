import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { History, KeyRound, Plus } from "lucide-react";

import { apiRequest, useApiData } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Dialog from "../../components/Dialog.jsx";
import { EmptyState, LoadingRows, Notice } from "../../components/Feedback.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import SignedIn from "../../components/SignedIn.jsx";
import AccessCodeRow from "./AccessCodeRow.jsx";
import { isCurrent } from "./accessCodes.js";
import GenerateCodeDialog from "./GenerateCodeDialog.jsx";
import ShareForm from "./ShareForm.jsx";

// The teacher's access-code page.  /access-codes?new=1 opens the generator.
export default function AccessCodesPage() {
  return (
    <SignedIn roles={["teacher"]} requireSchool>
      {() => <AccessCodes />}
    </SignedIn>
  );
}

function AccessCodes() {
  const classesApi = useApiData("/api/v1/classes");
  const codesApi = useApiData("/api/v1/access-codes");
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState("current");
  const [notice, setNotice] = useState("");
  // Open dialog: {share: code} or {revoke: code}.  The generator is open
  // while the URL has ?new=1, so the dashboard can link straight to it.
  const [dialog, setDialog] = useState(null);
  const generating =
    searchParams.get("new") === "1" && classesApi.data !== null;

  const codes = codesApi.data ?? [];
  const current = codes.filter(isCurrent);
  const past = codes.filter((code) => !isCurrent(code));
  const shown = view === "current" ? current : past;

  function openGenerator() {
    setNotice("");
    setSearchParams({ new: "1" });
  }

  function closeGenerator() {
    setSearchParams({});
  }

  function finishGenerating() {
    closeGenerator();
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
    setNotice(`${code.code} was revoked and moved to Past.`);
    codesApi.reload();
  }

  const tabs = [
    { id: "current", label: "Current", icon: KeyRound, count: current.length },
    { id: "past", label: "Past", icon: History, count: past.length },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Substitute access"
        title="Access codes"
        description="A code gives one substitute the information you choose, for the classes you choose, during a window you set."
        actions={
          <button
            type="button"
            className="btn btn--primary"
            onClick={openGenerator}
            disabled={classesApi.data === null}
            data-cy="open-access-form"
          >
            <Plus size={16} /> New access code
          </button>
        }
      />

      {(classesApi.error || codesApi.error) && (
        <Notice tone="error">{classesApi.error || codesApi.error}</Notice>
      )}
      {notice && (
        <div className="page-notice">
          <Notice tone="success" onDismiss={() => setNotice("")}>
            {notice}
          </Notice>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Access codes">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            role="tab"
            className="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            data-cy={`codes-tab-${id}`}
          >
            <Icon size={15} /> {label}
            <span className="tab-count">{count}</span>
          </button>
        ))}
      </div>

      {codesApi.data === null && <LoadingRows rows={4} />}
      {codesApi.data !== null && shown.length === 0 && (
        <EmptyState
          icon={view === "current" ? KeyRound : History}
          title={view === "current" ? "No current codes" : "No past codes"}
          action={
            view === "current" && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={openGenerator}
              >
                <Plus size={16} /> New access code
              </button>
            )
          }
        >
          {view === "current"
            ? "Create a code when a substitute will cover your classes."
            : "Codes that expired or that you revoked are kept here."}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <ul className="ledger code-list" data-cy={`codes-${view}`}>
          {shown.map((code) => (
            <AccessCodeRow
              key={code.access_code_id}
              code={code}
              onShare={(item) => setDialog({ share: item })}
              onRevoke={(item) => setDialog({ revoke: item })}
            />
          ))}
        </ul>
      )}

      {generating && (
        <GenerateCodeDialog
          classes={classesApi.data}
          onClose={closeGenerator}
          onFinished={finishGenerating}
        />
      )}
      {dialog?.share && (
        <Dialog
          title={`Email ${dialog.share.code}`}
          description="We'll send the code with instructions for redeeming it."
          onClose={() => setDialog(null)}
        >
          <ShareForm code={dialog.share} onShared={handleShared} focusFirst />
        </Dialog>
      )}
      {dialog?.revoke && (
        <ConfirmDialog
          title="Revoke this code?"
          message={`${dialog.revoke.code} stops working immediately. A substitute using it loses access on their next page load. It stays in your Past list.`}
          confirmLabel="Revoke code"
          onCancel={() => setDialog(null)}
          onConfirm={revoke}
        />
      )}
    </>
  );
}
