import { useState } from "react";
import { Building2, Check, Clock3, Search, XCircle } from "lucide-react";

import { apiRequest, useApiData } from "../api.js";
import { EmptyState, LoadingRows, Notice } from "../components/Feedback.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { formatDateTime } from "../dates.js";

const MESSAGE_MAX = 500;

// A teacher without an approved school: request access, then wait.
// States: no request yet, pending, rejected (with the reason and a way to
// ask again).  Approval gives the teacher a school, which replaces this page
// with the normal dashboard.
export default function SchoolOnboarding({ user, onUserChange }) {
  const requestsApi = useApiData("/api/v1/school-requests");
  const requests = requestsApi.data ?? [];
  const latest = requests[0];
  const [asking, setAsking] = useState(false);
  const [check, setCheck] = useState({ busy: false, note: null });

  // Fetch the request and the account again.  A decision changes the page
  // on its own (approval swaps in the dashboard); otherwise say so, since an
  // unchanged page would look like the button did nothing.
  async function checkStatus() {
    setCheck({ busy: true, note: null });
    try {
      const [fresh, me] = await Promise.all([
        apiRequest("/api/v1/school-requests"),
        apiRequest("/api/v1/accounts/sessions/me"),
      ]);
      requestsApi.setData(fresh);
      onUserChange(me);
      const time = new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
      setCheck({
        busy: false,
        note: {
          tone: "info",
          text: `Still waiting for a decision. Checked at ${time}.`,
        },
      });
    } catch (err) {
      setCheck({ busy: false, note: { tone: "error", text: err.message } });
    }
  }

  let content;
  if (requestsApi.data === null) {
    content = <LoadingRows rows={3} />;
  } else if (latest?.status === "pending") {
    content = (
      <PendingRequest request={latest} onCheck={checkStatus} check={check} />
    );
  } else if (latest?.status === "rejected" && !asking) {
    content = (
      <RejectedRequest request={latest} onAskAgain={() => setAsking(true)} />
    );
  } else {
    content = (
      <RequestForm
        onSent={() => {
          setAsking(false);
          requestsApi.reload();
        }}
      />
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Teacher account"
        title={`Welcome, ${user.fullname.split(" ")[0]}`}
        description="Join your school to create classes and share them with substitutes. A school administrator confirms each teacher."
      />
      <ol className="onboarding-steps" aria-label="Getting started">
        <OnboardingStep state="done" label="Account created" />
        <OnboardingStep
          state={latest?.status === "pending" ? "done" : "current"}
          label="Request school access"
        />
        <OnboardingStep
          state={latest?.status === "pending" ? "current" : "upcoming"}
          label="School approves you"
        />
        <OnboardingStep state="upcoming" label="Create your classes" />
      </ol>
      {requestsApi.error && <Notice tone="error">{requestsApi.error}</Notice>}
      <div className="onboarding">{content}</div>
    </>
  );
}

function OnboardingStep({ state, label }) {
  return (
    <li
      className={`step step--${state}`}
      aria-current={state === "current" ? "step" : undefined}
    >
      <span className="step-number">
        {state === "done" ? <Check size={12} /> : null}
      </span>
      <span className="step-label">{label}</span>
    </li>
  );
}

function PendingRequest({ request, onCheck, check }) {
  return (
    <section className="request-status" data-cy="request-pending">
      <span className="request-status-mark request-status-mark--pending">
        <Clock3 size={20} aria-hidden="true" />
      </span>
      <div className="request-status-body">
        <span className="status status--scheduled">Pending approval</span>
        <h2 className="request-status-title">
          Your request to join {request.school.name} was sent
        </h2>
        <p className="muted">
          Sent {formatDateTime(request.created_at)}. The school&apos;s
          administrators have been notified, and we&apos;ll email you when they
          decide. Until then you can explore your settings, but you can&apos;t
          create classes yet.
        </p>
        {request.message && (
          <blockquote className="request-message">{request.message}</blockquote>
        )}
        <div className="button-row">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onCheck}
            disabled={check.busy}
            data-cy="check-status"
          >
            {check.busy ? "Checking…" : "Check status"}
          </button>
        </div>
        <div aria-live="polite" data-cy="check-status-result">
          {check.note && (
            <Notice tone={check.note.tone}>{check.note.text}</Notice>
          )}
        </div>
      </div>
    </section>
  );
}

function RejectedRequest({ request, onAskAgain }) {
  return (
    <section className="request-status" data-cy="request-rejected">
      <span className="request-status-mark request-status-mark--rejected">
        <XCircle size={20} aria-hidden="true" />
      </span>
      <div className="request-status-body">
        <span className="status status--revoked">Not approved</span>
        <h2 className="request-status-title">
          {request.school.name} didn&apos;t approve your request
        </h2>
        <p className="muted">Decided {formatDateTime(request.decided_at)}.</p>
        {request.decision_reason ? (
          <blockquote className="request-message">
            {request.decision_reason}
          </blockquote>
        ) : (
          <p className="muted">No reason was given.</p>
        )}
        <div className="button-row">
          <button
            type="button"
            className="btn btn--primary"
            onClick={onAskAgain}
            data-cy="ask-again"
          >
            Send a new request
          </button>
        </div>
      </div>
    </section>
  );
}

function RequestForm({ onSent }) {
  const schoolsApi = useApiData("/api/v1/schools");
  const [query, setQuery] = useState("");
  const [schoolId, setSchoolId] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const schools = schoolsApi.data ?? [];
  const search = query.trim().toLowerCase();
  const shown = schools.filter((school) =>
    `${school.name} ${school.city ?? ""}`.toLowerCase().includes(search),
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/v1/school-requests", {
        method: "POST",
        body: message.trim()
          ? { school_id: schoolId, message }
          : { school_id: schoolId },
      });
      onSent();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="form request-form" onSubmit={handleSubmit}>
      <div className="field">
        <label className="field-label" htmlFor="school-search">
          Find your school
        </label>
        <div className="input-with-icon">
          <Search size={15} aria-hidden="true" />
          <input
            id="school-search"
            className="input"
            type="search"
            placeholder="Search by school name or city"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      {schoolsApi.data === null && <LoadingRows rows={2} />}
      {schoolsApi.data !== null && shown.length === 0 && (
        <EmptyState icon={Building2} title="No matching schools">
          Check the spelling, or ask your school to join Substitute Handoff.
        </EmptyState>
      )}
      {shown.length > 0 && (
        <fieldset className="choice-group">
          <legend>School</legend>
          {shown.map((school) => (
            <label
              className="choice"
              key={school.school_id}
              aria-label={school.name}
            >
              <input
                type="radio"
                name="school"
                checked={schoolId === school.school_id}
                onChange={() => setSchoolId(school.school_id)}
                data-cy="school-option"
              />
              <span className="choice-text">
                <span className="choice-title">{school.name}</span>
                <span className="choice-description">
                  {[school.city, school.state].filter(Boolean).join(", ")}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="field">
        <label className="field-label" htmlFor="request-message">
          Message for the administrators
          <span className="field-optional">Optional</span>
        </label>
        <textarea
          id="request-message"
          className="textarea"
          rows={3}
          maxLength={MESSAGE_MAX}
          placeholder="e.g., I teach 7th grade math in Room 114 starting in January."
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <p className="field-hint">
          Helps them recognize you. {MESSAGE_MAX - message.length} characters
          left.
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button
          type="submit"
          className="btn btn--primary btn--lg"
          disabled={busy || schoolId === null}
          data-cy="send-request"
        >
          {busy ? "Sending…" : "Request access"}
        </button>
      </div>
    </form>
  );
}
