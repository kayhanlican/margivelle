// Date helpers.  The API sends datetimes as ISO 8601 UTC ("...Z") and lesson
// dates as "YYYY-MM-DD".  The browser shows them in the user's time zone.

// "2026-11-09" -> "November 9, 2026"
export function formatDate(value) {
  if (!value) return "No date";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// "2026-11-18T14:00:00Z" -> "Nov 18, 2026, 9:00 AM EST"
export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

// Value of a <input type="datetime-local"> (local time) -> API datetime.
export function toApiDateTime(localValue) {
  return new Date(localValue).toISOString().replace(/\.\d{3}Z$/, "Z");
}

// Date -> value for <input type="datetime-local">, in local time.
export function toLocalInputValue(date) {
  const pad = (number) => String(number).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}
