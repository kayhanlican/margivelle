import { useState } from "react";

import Dialog from "./Dialog.jsx";

// Field-driven form for every simple item: a class, a lesson plan, a note,
// or a student.  Blank optional fields become null and numbers are
// converted.  Consecutive fields marked half share one row.
export const ITEM_FORMS = {
  classroom: {
    title: "class",
    description: "Students and substitutes see the name, period, and room.",
    fields: [
      {
        name: "name",
        label: "Class name",
        required: true,
        maxLength: 200,
        placeholder: "e.g., Mathematics 7",
      },
      {
        name: "period",
        label: "Period",
        type: "number",
        min: 1,
        max: 20,
        half: true,
        placeholder: "e.g., 3",
      },
      {
        name: "room",
        label: "Room",
        maxLength: 100,
        half: true,
        placeholder: "e.g., 201",
      },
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
  student: {
    title: "student",
    description: "Students belong to this class only.",
    fields: [
      {
        name: "fullname",
        label: "Full name",
        required: true,
        maxLength: 200,
        placeholder: "e.g., Ava Robinson",
      },
    ],
  },
};

function toPayload(fields, values) {
  const payload = {};
  for (const field of fields) {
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
        String(item?.[field.name] ?? ""),
      ]),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(toPayload(form.fields, values));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function renderField(field) {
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
        {field.type === "textarea" ? (
          <textarea className="textarea" rows={8} {...props} />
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
            {saving ? "Saving…" : item ? "Save changes" : `Add ${form.title}`}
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
