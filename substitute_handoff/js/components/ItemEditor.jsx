import { useState } from "react";

import Modal from "./Modal.jsx";

// Field-driven form for every simple item: a class, a lesson plan, a note,
// or a student.  Each kind lists its fields; values are sent as typed except
// that blank optional fields become null and numbers are converted.
// Consecutive fields marked half share one row.
export const ITEM_FORMS = {
  classroom: {
    title: "Class",
    fields: [
      { name: "name", label: "Class Name", required: true, maxLength: 200 },
      {
        name: "period",
        label: "Period",
        type: "number",
        min: 1,
        max: 20,
        half: true,
      },
      { name: "room", label: "Room", maxLength: 100, half: true },
    ],
  },
  lesson: {
    title: "Lesson Plan",
    fields: [
      { name: "title", label: "Title", required: true, maxLength: 200 },
      {
        name: "lesson_date",
        label: "Lesson Date",
        type: "date",
        required: true,
      },
      {
        name: "content",
        label: "Content",
        type: "textarea",
        required: true,
        maxLength: 10000,
      },
    ],
  },
  note: {
    title: "Classroom Note",
    fields: [
      { name: "title", label: "Title", required: true, maxLength: 200 },
      {
        name: "content",
        label: "Content",
        type: "textarea",
        required: true,
        maxLength: 10000,
      },
    ],
  },
  student: {
    title: "Student",
    fields: [
      {
        name: "fullname",
        label: "Student Name",
        required: true,
        maxLength: 200,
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

  function renderField(field) {
    const inputProps = {
      name: field.name,
      value: values[field.name],
      required: field.required,
      maxLength: field.maxLength,
      disabled: saving,
      onChange: (event) =>
        setValues((previous) => ({
          ...previous,
          [field.name]: event.target.value,
        })),
    };
    return (
      <label key={field.name}>
        {field.label}
        {field.type === "textarea" ? (
          <textarea rows={7} {...inputProps} />
        ) : (
          <input
            type={field.type ?? "text"}
            min={field.min}
            max={field.max}
            placeholder={field.required ? undefined : "Optional"}
            {...inputProps}
          />
        )}
      </label>
    );
  }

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

  return (
    <Modal
      title={`${item ? "Edit" : "Add"} ${form.title}`}
      onClose={onClose}
      busy={saving}
    >
      <form className="classroom-editor-form" onSubmit={handleSubmit}>
        {groupFields(form.fields).map((group) =>
          group.length > 1 ? (
            <div className="classroom-form-columns" key={group[0].name}>
              {group.map(renderField)}
            </div>
          ) : (
            renderField(group[0])
          ),
        )}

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
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="classroom-primary-button"
            disabled={saving}
            data-cy="item-editor-save"
          >
            {saving ? "Saving..." : item ? "Save Changes" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
