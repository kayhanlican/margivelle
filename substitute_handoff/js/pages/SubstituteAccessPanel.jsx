import { useState } from "react";
import { KeyRound, Plus, ShieldCheck, Users } from "lucide-react";

import { apiRequest } from "../api.js";
import { SHARE_CATEGORIES, sharedLabels } from "../categories.js";
import CopyButton from "../components/CopyButton.jsx";
import { formatDateTime, toApiDateTime, toLocalInputValue } from "../dates.js";
import AccessCodeRow, { ShareForm } from "./AccessCodeRow.jsx";

const HOUR_MS = 60 * 60 * 1000;
const DEFAULT_WINDOW_HOURS = 8;

// Teacher panel: generate a code, copy or email it, and review or revoke
// existing codes.  onChange() reloads the code list from the server.
export default function SubstituteAccessPanel({ classes, codes, onChange }) {
  const [showForm, setShowForm] = useState(false);
  const [newCode, setNewCode] = useState(null);

  function handleGenerated(code) {
    setNewCode(code);
    setShowForm(false);
    onChange();
  }

  return (
    <div className="teacher-access-card">
      <div className="teacher-access-content">
        <div className="teacher-access-icon">
          <KeyRound size={26} />
        </div>
        <div>
          <h3>Share Your Classroom</h3>
          <p>
            Choose classes and what to share, set the access window, then copy
            the code or email it to the substitute.
          </p>
          <button
            type="button"
            className="dashboard-primary-button"
            onClick={() => setShowForm(!showForm)}
            data-cy="open-access-form"
          >
            <Plus size={18} />
            {showForm ? "Close Access Form" : "Generate Access Code"}
          </button>
        </div>
      </div>

      {showForm && (
        <GenerateCodeForm classes={classes} onGenerated={handleGenerated} />
      )}

      {newCode && (
        <div className="teacher-generated-code">
          <span>New Access Code</span>
          <strong data-cy="generated-code">{newCode.code}</strong>
          <p>
            {sharedLabels(newCode.shared)} · {formatDateTime(newCode.starts_at)}{" "}
            – {formatDateTime(newCode.ends_at)}
          </p>
          <div className="access-code-actions">
            <CopyButton text={newCode.code} />
          </div>
          <ShareForm code={newCode} onShared={onChange} />
        </div>
      )}

      <h3 className="access-code-list-title">Your Access Codes</h3>
      {codes.length === 0 ? (
        <div className="teacher-access-empty">
          <Users size={24} aria-hidden="true" />
          <div>
            <strong>No access codes yet.</strong>
            <p>Codes you generate appear here with their status.</p>
          </div>
        </div>
      ) : (
        <div className="teacher-access-grants">
          {codes.map((code) => (
            <AccessCodeRow
              key={code.access_code_id}
              code={code}
              onChange={onChange}
            />
          ))}
        </div>
      )}

      <div className="teacher-access-footer">
        <ShieldCheck size={18} />
        <span>
          A substitute sees only the shared categories of the selected classes,
          and only during the access window.
        </span>
      </div>
    </div>
  );
}

function GenerateCodeForm({ classes, onGenerated }) {
  const [classUuids, setClassUuids] = useState(() =>
    classes.map((classroom) => classroom.class_uuid),
  );
  const [shared, setShared] = useState({
    lesson_plans: true,
    notes: true,
    roster: true,
    seating_chart: true,
  });
  const [startsAt, setStartsAt] = useState(() => toLocalInputValue(new Date()));
  const [endsAt, setEndsAt] = useState(() =>
    toLocalInputValue(new Date(Date.now() + DEFAULT_WINDOW_HOURS * HOUR_MS)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function toggleClass(classUuid) {
    setClassUuids((previous) =>
      previous.includes(classUuid)
        ? previous.filter((uuid) => uuid !== classUuid)
        : [...previous, classUuid],
    );
  }

  function toggleCategory(key) {
    setShared((previous) => {
      const next = { ...previous, [key]: !previous[key] };
      // The seating chart shows student names, so it needs the roster.
      if (!next.roster) next.seating_chart = false;
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const code = await apiRequest("/api/v1/access-codes", {
        method: "POST",
        body: {
          class_uuids: classUuids,
          starts_at: toApiDateTime(startsAt),
          ends_at: toApiDateTime(endsAt),
          shared,
        },
      });
      onGenerated(code);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="teacher-access-form" onSubmit={handleSubmit}>
      <h3>Generate Access Code</h3>

      <fieldset className="teacher-form-field">
        <legend>Classes to Share</legend>
        {classes.length === 0 && <p>Create a class first.</p>}
        {classes.map((classroom) => (
          <label className="teacher-class-checkbox" key={classroom.class_uuid}>
            <input
              type="checkbox"
              checked={classUuids.includes(classroom.class_uuid)}
              onChange={() => toggleClass(classroom.class_uuid)}
              data-cy="code-class-checkbox"
              data-class-name={classroom.name}
            />
            <span>
              {classroom.name}
              {classroom.period != null ? ` — Period ${classroom.period}` : ""}
              {classroom.room ? ` — ${classroom.room}` : ""}
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className="teacher-form-field">
        <legend>Information to Share</legend>
        {SHARE_CATEGORIES.map(({ key, label }) => (
          <label className="teacher-class-checkbox" key={key}>
            <input
              type="checkbox"
              checked={shared[key]}
              disabled={key === "seating_chart" && !shared.roster}
              onChange={() => toggleCategory(key)}
              data-cy={`share-${key}`}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <div className="teacher-access-date-grid">
        <div className="teacher-form-field">
          <label htmlFor="access-start">Access Starts</label>
          <input
            id="access-start"
            type="datetime-local"
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
            required
          />
        </div>
        <div className="teacher-form-field">
          <label htmlFor="access-end">Access Ends</label>
          <input
            id="access-end"
            type="datetime-local"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
            required
          />
        </div>
      </div>

      {error && (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="dashboard-primary-button"
        disabled={
          busy ||
          classUuids.length === 0 ||
          !Object.values(shared).some(Boolean)
        }
        data-cy="generate-code"
      >
        <KeyRound size={18} />
        {busy ? "Generating..." : "Generate Code"}
      </button>
    </form>
  );
}
