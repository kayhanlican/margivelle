import { useState } from "react";

import { localDateKey } from "../dates.js";
import { SUPPORT_NEEDS } from "../pages/classroom/students.js";
import Dialog from "./Dialog.jsx";
import MeetingsField, {
  meetingsError,
  meetingsToForm,
  meetingsToPayload,
} from "./MeetingsField.jsx";

// Field-driven form for every simple item: a class, a lesson plan, a note,
// a student, or a substitute's report.  Blank optional fields become null
// and numbers are converted.  Consecutive fields marked half share one row.
// A field may give an initial value (initial, a function), a hint under
// its label, and a textarea height (rows).  A "choices" field is a set of
// checkboxes whose value is the list of checked options; a "meetings" field
// is a class's weekly schedule (see MeetingsField).
const ITEM_FORMS = {
  classroom: {
    title: "class",
    description:
      "Substitutes see the name, room, and when and in which period the class meets.",
    fields: [
      {
        name: "name",
        label: "Class name",
        required: true,
        maxLength: 200,
        placeholder: "e.g., Mathematics 7",
      },
      {
        name: "room",
        label: "Room",
        maxLength: 100,
        placeholder: "e.g., 201",
      },
      { name: "meetings", type: "meetings" },
    ],
  },
  lesson: {
    title: "lesson plan",
    description: "Substitutes see every lesson plan you share, by date.",
    fields: [
      {
        name: "title",
        label: "Title",
        required: true,
        maxLength: 200,
        placeholder: "e.g., Introduction to fractions",
      },
      {
        name: "lesson_date",
        label: "Lesson date",
        type: "date",
        required: true,
        initial: () => localDateKey(),
      },
      {
        name: "content",
        label: "Plan",
        type: "textarea",
        required: true,
        maxLength: 10000,
        placeholder: "Warm-up, activities, materials, and what to collect.",
      },
    ],
  },
  note: {
    title: "classroom note",
    description: "Routines, expectations, and where things are.",
    fields: [
      {
        name: "title",
        label: "Title",
        required: true,
        maxLength: 200,
        placeholder: "e.g., Dismissal routine",
      },
      {
        name: "content",
        label: "Note",
        type: "textarea",
        required: true,
        maxLength: 10000,
        placeholder:
          "e.g., Students stay seated until the bell. Calculators go back in the numbered pockets.",
      },
    ],
  },
  report: {
    title: "report",
    submitLabel: "Send report",
    description:
      "The teacher reads this when they're back, and gets it by email now.",
    fields: [
      {
        name: "report_date",
        label: "Class date",
        type: "date",
        required: true,
        initial: () => localDateKey(),
      },
      {
        name: "summary",
        label: "How did class go?",
        type: "textarea",
        required: true,
        rows: 4,
        maxLength: 10000,
        placeholder:
          "e.g., A calm, focused period. Most students finished the worksheet.",
      },
      {
        name: "covered",
        label: "What you covered",
        type: "textarea",
        rows: 3,
        maxLength: 10000,
        hint: "Where you got to in the plan, and anything left undone.",
        placeholder:
          "e.g., Warm-up and pages 42–43. We didn't get to the quiz.",
      },
      {
        name: "student_notes",
        label: "Students to know about",
        type: "textarea",
        rows: 3,
        maxLength: 10000,
        hint: "Absences, someone who helped, or behavior to follow up on.",
        placeholder:
          "e.g., Absent: Ava R. Liam was a great help with handouts.",
      },
      {
        name: "follow_up",
        label: "For the teacher to follow up",
        type: "textarea",
        rows: 3,
        maxLength: 10000,
        hint: "Anything that needs their attention when they're back.",
        placeholder: "e.g., Two students asked to retake Friday's quiz.",
      },
    ],
  },
  student: {
    title: "student",
    description:
      "Students belong to this class only. Substitutes who can see your roster see their notes and support.",
    fields: [
      {
        name: "fullname",
        label: "Full name",
        required: true,
        maxLength: 200,
        placeholder: "e.g., Ava Robinson",
      },
      {
        name: "note",
        label: "Notes",
        type: "textarea",
        rows: 3,
        maxLength: 10000,
        hint: "Anything a substitute should know about this student.",
        placeholder:
          "e.g., Sits near the door. Great at handing out materials; likes to answer first.",
      },
      {
        name: "support_needs",
        label: "Support needs",
        type: "choices",
        options: SUPPORT_NEEDS,
        hint: "If the student has any. Each one shows on their card as the icon beside it.",
      },
      {
        name: "support_note",
        label: "How to support them",
        type: "textarea",
        rows: 3,
        maxLength: 10000,
        hint: "Accommodations, and what to do if something comes up.",
        placeholder:
          "e.g., Peanut allergy: EpiPen in the top desk drawer. Extra time on quizzes.",
      },
    ],
  },
};

function toPayload(fields, values) {
  const payload = {};
  for (const field of fields) {
    if (field.type === "choices") {
      payload[field.name] = values[field.name];
      continue;
    }
    if (field.type === "meetings") {
      payload[field.name] = meetingsToPayload(values[field.name]);
      continue;
    }
    const value = values[field.name].trim();
    if (field.type === "number") {
      payload[field.name] = value === "" ? null : Number(value);
    } else {
      payload[field.name] = value === "" && !field.required ? null : value;
    }
  }
  return payload;
}

// [[a], [b, c], [d]]: consecutive half-width fields are grouped together.
function groupFields(fields) {
  const groups = [];
  for (const field of fields) {
    const last = groups[groups.length - 1];
    if (field.half && last?.[0].half) last.push(field);
    else groups.push([field]);
  }
  return groups;
}

// item is the existing object when editing, or null when adding.
// onSave(payload) returns a promise; its error message is shown in the form.
export default function ItemEditor({ kind, item, onClose, onSave }) {
  const form = ITEM_FORMS[kind];
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      form.fields.map((field) => [
        field.name,
        field.type === "choices"
          ? (item?.[field.name] ?? [])
          : field.type === "meetings"
            ? meetingsToForm(item?.[field.name])
            : String(item?.[field.name] ?? field.initial?.() ?? ""),
      ]),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const meetingsField = form.fields.find(({ type }) => type === "meetings");
    const invalid = meetingsField && meetingsError(values[meetingsField.name]);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(toPayload(form.fields, values));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function toggleChoice(name, value, checked) {
    setValues((previous) => ({
      ...previous,
      [name]: checked
        ? [...previous[name], value]
        : previous[name].filter((item) => item !== value),
    }));
  }

  function renderChoices(field) {
    return (
      <fieldset className="choice-group" key={field.name}>
        <legend className="field-label">
          {field.label}
          <span className="field-optional">Optional</span>
        </legend>
        {field.hint && <span className="field-hint">{field.hint}</span>}
        <div className="choice-grid">
          {field.options.map((option) => (
            <label className="choice" key={option.value}>
              <input
                type="checkbox"
                name={field.name}
                value={option.value}
                checked={values[field.name].includes(option.value)}
                disabled={saving}
                onChange={(event) =>
                  toggleChoice(field.name, option.value, event.target.checked)
                }
              />
              {option.icon && (
                // The same icon the option shows on a card.
                <span className="need-icon" aria-hidden="true">
                  <option.icon size={14} />
                </span>
              )}
              <span className="choice-text">{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  function renderField(field) {
    if (field.type === "choices") return renderChoices(field);
    if (field.type === "meetings") {
      return (
        <MeetingsField
          key={field.name}
          value={values[field.name]}
          disabled={saving}
          onChange={(meetings) =>
            setValues((previous) => ({ ...previous, [field.name]: meetings }))
          }
        />
      );
    }
    const id = `item-${field.name}`;
    const props = {
      id,
      name: field.name,
      value: values[field.name],
      required: field.required,
      maxLength: field.maxLength,
      placeholder: field.placeholder,
      disabled: saving,
      onChange: (event) =>
        setValues((previous) => ({
          ...previous,
          [field.name]: event.target.value,
        })),
    };
    return (
      <div className="field" key={field.name}>
        <label className="field-label" htmlFor={id}>
          {field.label}
          {!field.required && <span className="field-optional">Optional</span>}
        </label>
        {field.hint && <span className="field-hint">{field.hint}</span>}
        {field.type === "textarea" ? (
          <textarea className="textarea" rows={field.rows ?? 8} {...props} />
        ) : (
          <input
            className="input"
            type={field.type ?? "text"}
            min={field.min}
            max={field.max}
            {...props}
          />
        )}
      </div>
    );
  }

  return (
    <Dialog
      title={`${item ? "Edit" : "New"} ${form.title}`}
      description={form.description}
      onClose={onClose}
      busy={saving}
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={saving}
            data-cy="item-editor-save"
          >
            {saving
              ? "Saving…"
              : item
                ? "Save changes"
                : (form.submitLabel ?? `Add ${form.title}`)}
          </button>
        </>
      }
    >
      <div className="form">
        {groupFields(form.fields).map((group) =>
          group.length > 1 ? (
            <div className="form-row" key={group[0].name}>
              {group.map(renderField)}
            </div>
          ) : (
            renderField(group[0])
          ),
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
