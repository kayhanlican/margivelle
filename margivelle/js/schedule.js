// When a class meets.  A class has a list of meetings, at most one per
// school day: { weekday, period, start_time, end_time }, where period and
// the "HH:MM" (24-hour) times may be null.  A class can be in a different
// period at a different time on different days.  The weekday values match
// WEEKDAYS in margivelle/api/common.py.

const ALL_DAYS = [
  { value: "mon", label: "Mon", long: "Monday" },
  { value: "tue", label: "Tue", long: "Tuesday" },
  { value: "wed", label: "Wed", long: "Wednesday" },
  { value: "thu", label: "Thu", long: "Thursday" },
  { value: "fri", label: "Fri", long: "Friday" },
  { value: "sat", label: "Sat", long: "Saturday" },
  { value: "sun", label: "Sun", long: "Sunday" },
];

// The days a class can meet on.
export const WEEKDAYS = ALL_DAYS.slice(0, 5);

const dayIndex = (weekday) =>
  WEEKDAYS.findIndex(({ value }) => value === weekday);

export const dayLabel = (weekday) => WEEKDAYS[dayIndex(weekday)].label;

// "13:05" -> "1:05 PM" (in the browser's own style).
export function formatTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

// "8:00 AM – 8:50 AM", or "" without times.
export function formatMeetingTime(meeting) {
  if (!meeting?.start_time) return "";
  return `${formatTime(meeting.start_time)} – ${formatTime(meeting.end_time)}`;
}

// "Period 3", "Periods 3, 5", or "".  Matches periods_label() in
// margivelle/api/access_codes.py.
export function periodsLabel(meetings = []) {
  const periods = [
    ...new Set(
      meetings.map(({ period }) => period).filter((period) => period != null),
    ),
  ].sort((a, b) => a - b);
  if (periods.length === 0) return "";
  return `${periods.length === 1 ? "Period" : "Periods"} ${periods.join(", ")}`;
}

// "Mon–Fri", "Mon, Wed, Fri", "Tue–Thu".
export function formatDays(weekdays) {
  const indexes = weekdays.map(dayIndex).sort((a, b) => a - b);
  const consecutive = indexes.every(
    (index, i) => i === 0 || index === indexes[i - 1] + 1,
  );
  if (indexes.length >= 3 && consecutive) {
    return `${WEEKDAYS[indexes[0]].label}–${WEEKDAYS[indexes.at(-1)].label}`;
  }
  return indexes.map((index) => WEEKDAYS[index].label).join(", ");
}

// Meetings grouped by identical period and times, in weekday order of their
// first day: [{ weekdays: ["mon", "wed"], period, start_time, end_time }].
export function meetingGroups(meetings = []) {
  const groups = [];
  for (const meeting of meetings) {
    const same = groups.find(
      (group) =>
        group.period === meeting.period &&
        group.start_time === meeting.start_time &&
        group.end_time === meeting.end_time,
    );
    if (same) same.weekdays.push(meeting.weekday);
    else groups.push({ ...meeting, weekdays: [meeting.weekday] });
  }
  return groups;
}

// "Period 1 · 8:00 AM – 8:50 AM", or the parts that are set.
export function formatSlot(meeting) {
  return [
    meeting.period != null && `Period ${meeting.period}`,
    formatMeetingTime(meeting),
  ]
    .filter(Boolean)
    .join(" · ");
}

// The whole week in words: "Mon–Fri · Period 1 · 8:00 AM – 8:50 AM", or
// "Mon, Wed, Fri · Period 3 · …; Tue, Thu · Period 5 · …".
export function formatSchedule(meetings = []) {
  return meetingGroups(meetings)
    .map((group) =>
      [formatDays(group.weekdays), formatSlot(group)]
        .filter(Boolean)
        .join(" · "),
    )
    .join("; ");
}

// The day of a local "YYYY-MM-DD" date: { value, label, long }.
export function weekdayOf(dateKey) {
  const index = new Date(`${dateKey}T00:00:00`).getDay(); // 0 is Sunday
  return ALL_DAYS[(index + 6) % 7];
}

// The class's meeting on a date, or null.
export function meetingOn(classroom, dateKey) {
  const weekday = weekdayOf(dateKey).value;
  return (classroom.meetings ?? []).find((m) => m.weekday === weekday) ?? null;
}

// False only when the class has meetings and none is on that date.
export function meetsOn(classroom, dateKey) {
  return !classroom.meetings?.length || meetingOn(classroom, dateKey) !== null;
}

// The next meeting from a date on (that date included), within a week:
// { meeting, daysAway }, or null when the class has no meetings.
export function nextMeeting(classroom, dateKey) {
  const start = new Date(`${dateKey}T00:00:00`);
  for (let daysAway = 0; daysAway < 7; daysAway += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + daysAway);
    const weekday = ALL_DAYS[(day.getDay() + 6) % 7].value;
    const meeting = classroom.meetings?.find((m) => m.weekday === weekday);
    if (meeting) return { meeting, daysAway };
  }
  return null;
}

// Sort key within a day: by start time, then period; unset ones last.
export function slotOrder(meeting) {
  return `${meeting.start_time ?? "99:99"}-${String(meeting.period ?? 99).padStart(2, "0")}`;
}
