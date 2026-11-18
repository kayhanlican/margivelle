import { useState } from "react";
import { Check, History, Inbox, Search, X } from "lucide-react";

import { apiRequest, useApiData } from "../../api.js";
import Avatar from "../../components/Avatar.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import { EmptyState, LoadingRows, Notice } from "../../components/Feedback.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import SignedIn from "../../components/SignedIn.jsx";
import { formatDateTime } from "../../dates.js";
import { REQUEST_STATUS } from "./requests.js";

const REASON_MAX = 500;

// /requests: a school administrator reviews teachers asking to join.
export default function AccessRequestsPage() {
  return (
    <SignedIn roles={["admin"]}>
      {(user) => <AccessRequests school={user.school} />}
    </SignedIn>
  );
}

function AccessRequests({ school }) {
  const requestsApi = useApiData("/api/v1/school-requests");
  const [view, setView] = useState("pending");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  // {approve: request} or {reject: request}
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState("");

  const requests = requestsApi.data ?? [];
  const pending = requests.filter((request) => request.status === "pending");
  const history = requests.filter((request) => request.status !== "pending");
  const search = query.trim().toLowerCase();
  const shown = (view === "pending" ? pending : history).filter((request) =>
    `${request.teacher.fullname} ${request.teacher.email}`
      .toLowerCase()
      .includes(search),
  );

  async function decide(request, action) {
    const options = { method: "POST" };
    if (action === "reject" && reason.trim()) {
      options.body = { reason: reason.trim() };
    }
    await apiRequest(
      `/api/v1/school-requests/${request.request_id}/${action}`,
      options,
    );
    setDialog(null);
    setReason("");
    setNotice(
      action === "approve"
        ? `${request.teacher.fullname} now has access to ${school.name}. We emailed them.`
        : `${request.teacher.fullname}'s request was declined. It stays in History.`,
    );
    requestsApi.reload();
  }

  const tabs = [
    { id: "pending", label: "Pending", icon: Inbox, count: pending.length },
    { id: "history", label: "History", icon: History, count: history.length },
  ];

  return (
    <>
      <PageHeader
        eyebrow={school.name}
        title="Access requests"
        description="Teachers who asked to join your school. Approving one lets them create classes here."
      />
      {requestsApi.error && <Notice tone="error">{requestsApi.error}</Notice>}
      {notice && (
        <div className="page-notice">
          <Notice tone="success" onDismiss={() => setNotice("")}>
            {notice}
          </Notice>
        </div>
      )}

      <div className="requests-toolbar">
        <div className="tabs" role="tablist" aria-label="Requests">
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              data-cy={`requests-tab-${id}`}
            >
              <Icon size={15} /> {label}
              <span className="tab-count">{count}</span>
            </button>
          ))}
        </div>
        <div className="input-with-icon requests-search">
          <Search size={15} aria-hidden="true" />
          <label className="visually-hidden" htmlFor="request-search">
            Search requests
          </label>
          <input
            id="request-search"
            className="input"
            type="search"
            placeholder="Search by teacher name or email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      {requestsApi.data === null && <LoadingRows rows={3} />}
      {requestsApi.data !== null && shown.length === 0 && (
        <EmptyState
          icon={view === "pending" ? Inbox : History}
          title={
            search
              ? "No matching requests"
              : view === "pending"
                ? "No pending requests"
                : "No decided requests yet"
          }
        >
          {view === "pending" && !search
            ? "When a teacher asks to join your school, you'll see it here and get an email."
            : "Approved and declined requests are kept here."}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <ul className="ledger request-list" data-cy={`requests-${view}`}>
          {shown.map((request) => (
            <RequestRow
              key={request.request_id}
              request={request}
              onApprove={() => setDialog({ approve: request })}
              onReject={() => setDialog({ reject: request })}
            />
          ))}
        </ul>
      )}

      {dialog?.approve && (
        <ConfirmDialog
          tone="primary"
          title={`Approve ${dialog.approve.teacher.fullname}?`}
          message={`They'll join ${school.name} and can create classes and access codes right away. We'll email them.`}
          confirmLabel="Approve"
          onCancel={() => setDialog(null)}
          onConfirm={() => decide(dialog.approve, "approve")}
        />
      )}
      {dialog?.reject && (
        <ConfirmDialog
          title={`Decline ${dialog.reject.teacher.fullname}'s request?`}
          message="They won't get access. They'll see your reason and can send a new request."
          confirmLabel="Decline request"
          onCancel={() => {
            setDialog(null);
            setReason("");
          }}
          onConfirm={() => decide(dialog.reject, "reject")}
        >
          <div className="field confirm-field">
            <label className="field-label" htmlFor="reject-reason">
              Reason
              <span className="field-optional">
                Optional, shown to the teacher
              </span>
            </label>
            <textarea
              id="reject-reason"
              className="textarea"
              rows={3}
              maxLength={REASON_MAX}
              placeholder="e.g., Please request again using your school email address."
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}

function RequestRow({ request, onApprove, onReject }) {
  const status = REQUEST_STATUS[request.status];
  return (
    <li className="request-row" data-cy="request-row">
      <Avatar
        fullname={request.teacher.fullname}
        url={request.teacher.avatar_url}
        size="lg"
      />
      <div className="request-row-who">
        <span className="request-row-name">{request.teacher.fullname}</span>
        <a
          className="request-row-email"
          href={`mailto:${request.teacher.email}`}
        >
          {request.teacher.email}
        </a>
        {request.message && (
          <p className="request-row-message">{request.message}</p>
        )}
        {request.decision_reason && (
          <p className="request-row-reason">
            Reason given: {request.decision_reason}
          </p>
        )}
      </div>
      <div className="request-row-when">
        <span className={`status ${status.className}`}>{status.label}</span>
        <span className="muted">
          Asked {formatDateTime(request.created_at)}
        </span>
        {request.decided_at && (
          <span className="muted">
            Decided {formatDateTime(request.decided_at)}
          </span>
        )}
      </div>
      {request.status === "pending" && (
        <div className="request-row-actions">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={onReject}
            data-cy="reject-request"
          >
            <X size={14} /> Decline
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={onApprove}
            data-cy="approve-request"
          >
            <Check size={14} /> Approve
          </button>
        </div>
      )}
    </li>
  );
}
