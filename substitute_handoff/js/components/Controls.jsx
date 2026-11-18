import { useId } from "react";

// Segmented control: a small set of mutually exclusive options.
// options: [{ value, label, icon }].
export function Segmented({ label, value, options, onChange, size = "md" }) {
  return (
    <div
      className={`segmented segmented--${size}`}
      role="radiogroup"
      aria-label={label}
    >
      {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => (
        <button
          type="button"
          key={optionValue}
          role="radio"
          aria-checked={value === optionValue}
          className="segmented-option"
          onClick={() => onChange(optionValue)}
          data-cy={`option-${optionValue}`}
        >
          {Icon && <Icon size={15} aria-hidden="true" />}
          <span>{optionLabel}</span>
        </button>
      ))}
    </div>
  );
}

// On/off switch with a visible label and optional description.
export function Switch({ label, description, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="switch-row">
      <div className="switch-text">
        <span className="switch-label" id={`${id}-label`}>
          {label}
        </span>
        {description && (
          <span className="switch-description" id={`${id}-description`}>
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      >
        <span className="switch-thumb" />
      </button>
    </div>
  );
}

// A labelled group of radio-style option rows (used for accessibility and
// appearance settings).  options: [{ value, label, description }].
export function OptionList({ legend, name, value, options, onChange }) {
  return (
    <fieldset className="choice-group">
      {/* The settings group shows the title; the legend names the group for
          screen readers without repeating it on screen. */}
      <legend className="visually-hidden">{legend}</legend>
      {options.map((option) => (
        <label className="choice" key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            data-cy={`${name}-${option.value}`}
          />
          <span className="choice-text">
            <span className="choice-title">{option.label}</span>
            {option.description && (
              <span className="choice-description">{option.description}</span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
