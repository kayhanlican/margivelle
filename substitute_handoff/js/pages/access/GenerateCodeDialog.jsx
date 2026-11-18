import { useState } from "react";

import { apiRequest } from "../../api.js";
import { SHARE_CATEGORIES } from "../../categories.js";
import Modal from "../../components/Modal.jsx";
import { toApiDateTime, toLocalInputValue } from "../../dates.js";

const HOUR_MS = 60 * 60 * 1000;
const DEFAULT_WINDOW_HOURS = 8;

// Choose classes, categories, and a time window, then generate a code.
// onGenerated(code) receives the new code.
export default function GenerateCodeDialog({ classes, onClose, onGenerated }) {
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
    <Modal title="Generate Access Code" onClose={onClose} busy={busy}>
      <form className="classroom-editor-form" onSubmit={handleSubmit}>
        <fieldset className="access-fieldset">
          <legend>Classes</legend>
          {classes.length === 0 && <p>Create a class first.</p>}
          {classes.map((classroom) => (
            <label className="access-checkbox" key={classroom.class_uuid}>
              <input
                type="checkbox"
                checked={classUuids.includes(classroom.class_uuid)}
                onChange={() => toggleClass(classroom.class_uuid)}
                data-cy="code-class-checkbox"
                data-class-name={classroom.name}
              />
              <span>
                {classroom.name}
                {classroom.period != null
                  ? ` — Period ${classroom.period}`
                  : ""}
                {classroom.room ? ` — ${classroom.room}` : ""}
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="access-fieldset">
          <legend>Information to Share</legend>
          {SHARE_CATEGORIES.map(({ key, label }) => {
            const disabled = key === "seating_chart" && !shared.roster;
            return (
              <label
                className={
                  disabled
                    ? "access-checkbox access-checkbox-disabled"
                    : "access-checkbox"
                }
                key={key}
              >
                <input
                  type="checkbox"
                  checked={shared[key]}
                  disabled={disabled}
                  onChange={() => toggleCategory(key)}
                  data-cy={`share-${key}`}
                />
                <span>
                  {label}
                  {key === "seating_chart" && " (requires the roster)"}
                </span>
              </label>
            );
          })}
        </fieldset>

        <div className="classroom-form-columns">
          <label>
            Access Starts
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              required
              disabled={busy}
            />
          </label>
          <label>
            Access Ends
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
              required
              disabled={busy}
            />
          </label>
        </div>

        {error && (
          <p className="classroom-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="classroom-modal-actions">
          <button
            type="button"
            className="classroom-secondary-button"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="classroom-primary-button"
            disabled={
              busy ||
              classUuids.length === 0 ||
              !Object.values(shared).some(Boolean)
            }
            data-cy="generate-code"
          >
            {busy ? "Generating..." : "Generate Code"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
