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

// "2026-12-04" -> "Friday, December 4"
export function formatLongDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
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

const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

function dayPart(date) {
  const options = { month: "short", day: "numeric" };
  if (date.getFullYear() !== new Date().getFullYear()) {
    options.year = "numeric";
  }
  return date.toLocaleDateString(undefined, options);
}

function timePart(date) {
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

// Compact access window: "Nov 18, 7:00 AM – 3:30 PM" on one day, otherwise
// "Nov 18, 7:00 AM – Nov 20, 3:30 PM".
export function formatWindow(startsAt, endsAt) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const startText = `${dayPart(start)}, ${timePart(start)}`;
  if (sameDay(start, end)) return `${startText} – ${timePart(end)}`;
  return `${startText} – ${dayPart(end)}, ${timePart(end)}`;
}

// "Until 3:30 PM" today, otherwise "Until Nov 20, 3:30 PM".
export function formatUntil(value) {
  const date = new Date(value);
  if (sameDay(date, new Date())) return `Until ${timePart(date)}`;
  return `Until ${dayPart(date)}, ${timePart(date)}`;
}

// "Wednesday, November 18" for page eyebrows.
export function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// Local calendar date "YYYY-MM-DD" (for comparing with lesson dates).
export function localDateKey(date = new Date()) {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Parts of a lesson date for the ledger's date column.
export function dateParts(value) {
  const date = new Date(`${value}T00:00:00`);
  return {
    weekday: date.toLocaleDateString(undefined, { weekday: "short" }),
    day: date.getDate(),
    month: date.toLocaleDateString(undefined, { month: "short" }),
    year: date.getFullYear(),
  };
}
