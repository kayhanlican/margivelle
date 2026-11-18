import { useState } from "react";
import { Check } from "lucide-react";

import { apiRequest } from "../../api.js";
import { SHARE_CATEGORIES, sharedLabels } from "../../categories.js";
import CopyButton from "../../components/CopyButton.jsx";
import Dialog from "../../components/Dialog.jsx";
import { Notice } from "../../components/Feedback.jsx";
import { formatWindow, toApiDateTime, toLocalInputValue } from "../../dates.js";
import ShareForm from "./ShareForm.jsx";

const STEPS = ["Classes", "What to share", "When", "Review"];

const SHARE_DESCRIPTIONS = {
  lesson_plans: "Every lesson plan in the selected classes.",
  notes: "Routines, expectations, and where things are.",
  roster: "Student names for each class.",
  seating_chart: "Who sits where. Requires the roster.",
};

const SCHOOL_DAY_START = 7;
const SCHOOL_DAY_END = 17;
const FRIDAY = 5;

function at(date, hour) {
  const copy = new Date(date);
  copy.setHours(hour, 0, 0, 0);
  return copy;
}

// Quick choices for the access window, in local time.
function windowPresets(now = new Date()) {
  const presets = [];
  const todayEnd = at(now, SCHOOL_DAY_END);
  if (now < todayEnd) {
    presets.push({ label: "Rest of today", start: now, end: todayEnd });
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  presets.push({
    label: "Tomorrow",
    start: at(tomorrow, SCHOOL_DAY_START),
    end: at(tomorrow, SCHOOL_DAY_END),
  });
  const day = now.getDay();
  if (day >= 1 && day < FRIDAY) {
    const friday = new Date(now);
    friday.setDate(now.getDate() + (FRIDAY - day));
    presets.push({
      label: "Through Friday",
      start: now,
      end: at(friday, SCHOOL_DAY_END),
    });
  }
  return presets.map((preset) => ({
    label: preset.label,
    start: toLocalInputValue(preset.start),
    end: toLocalInputValue(preset.end),
  }));
}

function StepIndicator({ step }) {
  return (
    <ol className="steps" aria-label="Progress">
      {STEPS.map((label, index) => {
        let state = "upcoming";
        if (index < step) state = "done";
        if (index === step) state = "current";
        return (
          <li
            key={label}
            className={`step step--${state}`}
            aria-current={index === step ? "step" : undefined}
          >
            <span className="step-number">
              {index < step ? <Check size={12} /> : index + 1}
            </span>
            <span className="step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Four short steps, then the new code with Copy and Email.
// onFinished() runs when the dialog closes after a code was generated.
export default function GenerateCodeDialog({ classes, onClose, onFinished }) {
  const presets = windowPresets();
  const [step, setStep] = useState(0);
  const [classUuids, setClassUuids] = useState(() =>
    classes.length === 1 ? [classes[0].class_uuid] : [],
  );
  const [shared, setShared] = useState({
    lesson_plans: true,
    notes: true,
    roster: false,
    seating_chart: false,
  });
  const [startsAt, setStartsAt] = useState(presets[0].start);
  const [endsAt, setEndsAt] = useState(presets[0].end);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState(null);
  const [sentTo, setSentTo] = useState("");

  const windowError =
    !startsAt || !endsAt
      ? "Choose a start and an end."
      : new Date(endsAt) <= new Date(startsAt)
        ? "The end must be after the start."
        : new Date(endsAt) <= new Date()
          ? "The end must be in the future."
          : "";
  const canContinue = [
    classUuids.length > 0,
    Object.values(shared).some(Boolean),
    !windowError,
    true,
  ][step];
  const selectedClasses = classes.filter((classroom) =>
    classUuids.includes(classroom.class_uuid),
  );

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

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const created = await apiRequest("/api/v1/access-codes", {
        method: "POST",
        body: {
          class_uuids: classUuids,
          starts_at: toApiDateTime(startsAt),
          ends_at: toApiDateTime(endsAt),
          shared,
        },
      });
      setCode(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!canContinue) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else generate();
  }

  if (code) {
    return (
      <Dialog
        title="Your access code is ready"
        description="Give it to the substitute. It works once, for the window you chose."
        onClose={onFinished}
        footer={
          <button
            type="button"
            className="btn btn--primary"
            onClick={onFinished}
            data-cy="code-done"
          >
            Done
          </button>
        }
      >
        <div className="code-reveal">
          <span className="code code-reveal-value" data-cy="generated-code">
            {code.code}
          </span>
          <CopyButton text={code.code} label="Copy code" size="lg" />
        </div>
        <dl className="summary">
          <div>
            <dt>Classes</dt>
            <dd>
              {code.classes.map((classroom) => classroom.name).join(", ")}
            </dd>
          </div>
          <div>
            <dt>Shares</dt>
            <dd>{sharedLabels(code.shared)}</dd>
          </div>
          <div>
            <dt>Window</dt>
            <dd>{formatWindow(code.starts_at, code.ends_at)}</dd>
          </div>
        </dl>
        <div className="code-reveal-share">
          <h3 className="code-reveal-share-title">Email it instead</h3>
          {sentTo ? (
            <Notice tone="success">Code sent to {sentTo}.</Notice>
          ) : (
            <ShareForm code={code} onShared={setSentTo} />
          )}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="New access code"
      onClose={onClose}
      busy={busy}
      onSubmit={handleSubmit}
      footer={
        <>
          {step > 0 && (
            <button
              type="button"
              className="btn btn--ghost dialog-footer-start"
              onClick={() => setStep(step - 1)}
              disabled={busy}
            >
              Back
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!canContinue || busy}
            data-cy={step === STEPS.length - 1 ? "generate-code" : "next-step"}
          >
            {step === STEPS.length - 1
              ? busy
                ? "Generating…"
                : "Generate code"
              : "Continue"}
          </button>
        </>
      }
    >
      <StepIndicator step={step} />

      {step === 0 && (
        <fieldset className="choice-group">
          <legend>Which classes will the substitute cover?</legend>
          {classes.map((classroom) => (
            <label className="choice" key={classroom.class_uuid}>
              <input
                type="checkbox"
                checked={classUuids.includes(classroom.class_uuid)}
                onChange={() => toggleClass(classroom.class_uuid)}
                data-cy="code-class-checkbox"
                data-class-name={classroom.name}
              />
              <span className="choice-text">
                <span className="choice-title">{classroom.name}</span>
                <span className="choice-description">
                  {classroom.room || "No room"}
                </span>
              </span>
              <span className="choice-aside">
                {classroom.period != null ? `Period ${classroom.period}` : ""}
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {step === 1 && (
        <fieldset className="choice-group">
          <legend>What can they see?</legend>
          {SHARE_CATEGORIES.map(({ key, label: categoryName }) => (
            <label className="choice" key={key} aria-label={categoryName}>
              <input
                type="checkbox"
                checked={shared[key]}
                disabled={key === "seating_chart" && !shared.roster}
                onChange={() => toggleCategory(key)}
                data-cy={`share-${key}`}
              />
              <span className="choice-text">
                <span className="choice-title">{categoryName}</span>
                <span className="choice-description">
                  {SHARE_DESCRIPTIONS[key]}
                </span>
              </span>
            </label>
          ))}
          <p className="field-hint">
            The class name, period, room, and your name are always visible.
          </p>
        </fieldset>
      )}

      {step === 2 && (
        <div className="form">
          <div className="field">
            <span className="field-label">
              When does the substitute need it?
            </span>
            <div className="chips">
              {presets.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  className="chip"
                  aria-pressed={
                    startsAt === preset.start && endsAt === preset.end
                  }
                  onClick={() => {
                    setStartsAt(preset.start);
                    setEndsAt(preset.end);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label className="field-label" htmlFor="access-start">
                Starts
              </label>
              <input
                id="access-start"
                className="input"
                type="datetime-local"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="access-end">
                Ends
              </label>
              <input
                id="access-end"
                className="input"
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                required
              />
            </div>
          </div>
          {windowError ? (
            <p className="field-error">{windowError}</p>
          ) : (
            <p className="field-hint">
              Access opens and closes automatically. You can revoke it at any
              time.
            </p>
          )}
        </div>
      )}

      {step === 3 && (
        <>
          <dl className="summary">
            <div>
              <dt>Classes</dt>
              <dd>
                {selectedClasses.map((classroom) => classroom.name).join(", ")}
              </dd>
            </div>
            <div>
              <dt>Shares</dt>
              <dd>{sharedLabels(shared)}</dd>
            </div>
            <div>
              <dt>Window</dt>
              <dd>
                {formatWindow(toApiDateTime(startsAt), toApiDateTime(endsAt))}
              </dd>
            </div>
          </dl>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
