import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, ChevronRight, KeyRound, School } from "lucide-react";

import { apiRequest, useApiData } from "../api.js";
import { SHARE_CATEGORIES } from "../categories.js";
import { EmptyState, LoadingRows, Notice } from "../components/Feedback.jsx";
import PageHeader from "../components/PageHeader.jsx";
import {
  formatDateTime,
  formatToday,
  formatUntil,
  formatWindow,
  greeting,
} from "../dates.js";
import { Status, classNames } from "./access/accessCodes.js";

// Only windows that give access now or later: active first (ending soonest
// first), then upcoming by start time.  Expired and revoked codes are never
// shown here; the server enforces access either way.
export function accessWindows(codes) {
  const active = codes
    .filter((code) => code.status === "active")
    .sort((a, b) => a.ends_at.localeCompare(b.ends_at));
  const upcoming = codes
    .filter((code) => code.status === "scheduled")
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return [...active, ...upcoming];
}

function SharedTags({ shared }) {
  return (
    <span className="tag-list">
      {SHARE_CATEGORIES.filter(({ key }) => shared[key]).map(
        ({ key, label }) => (
          <span className="tag" key={key}>
            {label}
          </span>
        ),
      )}
    </span>
  );
}

function periods(code) {
  const list = code.classes
    .map((classroom) => classroom.period)
    .filter((period) => period != null);
  if (list.length === 0) return "";
  return ` · ${list.length === 1 ? "Period" : "Periods"} ${list.join(", ")}`;
}

export default function SubstituteDashboard({ user }) {
  const classesApi = useApiData("/api/v1/classes");
  const codesApi = useApiData("/api/v1/access-codes");

  const classes = classesApi.data ?? [];
  const windows = accessWindows(codesApi.data ?? []);
  const upcomingCount = windows.filter(
    (code) => code.status === "scheduled",
  ).length;

  function reload() {
    classesApi.reload();
    codesApi.reload();
  }

  return (
    <>
      <PageHeader
        eyebrow={formatToday()}
        title={`${greeting()}, ${user.fullname.split(" ")[0]}`}
        description="Redeem the code a teacher gave you, then open the classrooms they shared."
      />

      {(classesApi.error || codesApi.error) && (
        <Notice tone="error">{classesApi.error || codesApi.error}</Notice>
      )}

      <RedeemForm onRedeemed={reload} />

      <section className="section" id="classrooms">
        <div className="section-header">
          <div>
            <h2 className="section-title">Classrooms open to you</h2>
            <p className="section-description">
              You can see only what each teacher chose to share.
            </p>
          </div>
        </div>
        {classesApi.data === null && <LoadingRows />}
        {classesApi.data !== null && classes.length === 0 && (
          <EmptyState icon={School} title="No classrooms open right now">
            {upcomingCount > 0
              ? "Your upcoming access appears here when its window begins."
              : "Redeem an access code above to open a teacher's classroom."}
          </EmptyState>
        )}
        {classes.length > 0 && (
          <ul className="ledger register">
            {classes.map((classroom) => (
              <li key={classroom.class_uuid}>
                <Link
                  className="ledger-link register-row register-row--substitute"
                  to={`/classes/${classroom.class_uuid}`}
                  data-cy="class-card"
                >
                  <span className="register-period">
                    <span className="register-period-label">Period</span>
                    {classroom.period ?? "—"}
                  </span>
                  <span className="register-main">
                    <span className="register-name">{classroom.name}</span>
                    <span className="register-sub">
                      {classroom.teacher_name} · {classroom.room || "No room"}
                    </span>
                    <SharedTags shared={classroom.shared} />
                  </span>
                  <span className="register-until">
                    {formatUntil(classroom.access_ends_at)}
                  </span>
                  <ChevronRight className="ledger-chevron" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" id="access-windows">
        <div className="section-header">
          <div>
            <h2 className="section-title">Access windows</h2>
            <p className="section-description">
              Active access first, then upcoming access by start time.
            </p>
          </div>
        </div>
        {codesApi.data === null && <LoadingRows rows={2} />}
        {codesApi.data !== null && windows.length === 0 && (
          <EmptyState icon={CalendarClock} title="No active or upcoming access">
            When you redeem a code, its access window appears here until it
            ends.
          </EmptyState>
        )}
        {windows.length > 0 && (
          <ul className="ledger" data-cy="access-windows">
            {windows.map((code) => (
              <li
                key={code.access_code_id}
                className="window-row"
                data-cy="access-window"
              >
                <Status
                  status={code.status}
                  label={code.status === "scheduled" ? "Upcoming" : "Active"}
                />
                <div className="window-main">
                  <span className="window-classes">{classNames(code)}</span>
                  <span className="muted">
                    {code.teacher_name}
                    {periods(code)}
                  </span>
                </div>
                <div className="window-when">
                  {formatWindow(code.starts_at, code.ends_at)}
                </div>
                <SharedTags shared={code.shared} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function RedeemForm({ onRedeemed }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const redeemed = await apiRequest("/api/v1/access-codes/redeem", {
        method: "POST",
        body: { code },
      });
      setCode("");
      setSuccess(
        redeemed.status === "active"
          ? `You now have access to ${classNames(redeemed)}.`
          : `Code accepted. Access to ${classNames(redeemed)} opens ${formatDateTime(redeemed.starts_at)}.`,
      );
      onRedeemed();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="redeem" aria-labelledby="redeem-title">
      <div className="redeem-text">
        <span className="redeem-mark" aria-hidden="true">
          <KeyRound size={18} />
        </span>
        <div>
          <h2 className="redeem-title" id="redeem-title">
            Redeem an access code
          </h2>
          <p className="muted">
            Ten characters, like K7QMX-3HTRP. Each code works once.
          </p>
        </div>
      </div>
      <form className="redeem-form" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor="redeem-code">
          Access code
        </label>
        <input
          id="redeem-code"
          className="input input--code"
          placeholder="XXXXX-XXXXX"
          autoComplete="off"
          spellCheck="false"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          disabled={busy}
          required
          data-cy="redeem-input"
        />
        <button
          type="submit"
          className="btn btn--primary btn--lg"
          disabled={busy || !code.trim()}
          data-cy="redeem-submit"
        >
          {busy ? "Checking…" : "Redeem"}
        </button>
      </form>
      {(error || success) && (
        <div className="redeem-feedback">
          <Notice tone={error ? "error" : "success"}>{error || success}</Notice>
        </div>
      )}
    </section>
  );
}
