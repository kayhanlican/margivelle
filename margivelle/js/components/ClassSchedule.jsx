import { localDateKey } from "../dates.js";
import {
  WEEKDAYS,
  dayLabel,
  formatSchedule,
  formatSlot,
  meetingOn,
  nextMeeting,
  periodsLabel,
  weekdayOf,
} from "../schedule.js";

// Ways to show when a class meets (see schedule.js for the data).

// Mo–Fr with the meeting days lit, then the class's periods; hovering a day
// shows its period and time.  Nothing when no meetings are set.
export default function ClassSchedule({ classroom }) {
  const meetings = classroom.meetings ?? [];
  if (meetings.length === 0) return null;
  const periods = periodsLabel(meetings);
  return (
    <span className="class-schedule">
      <span className="visually-hidden">Meets {formatSchedule(meetings)}</span>
      <span className="week-strip" aria-hidden="true">
        {WEEKDAYS.map((day) => {
          const meeting = meetings.find((m) => m.weekday === day.value);
          return (
            <span
              key={day.value}
              className={meeting ? "week-day week-day--on" : "week-day"}
              title={
                meeting
                  ? `${day.long}: ${formatSlot(meeting) || "meets"}`
                  : `${day.long}: doesn't meet`
              }
            >
              {day.label.slice(0, 2)}
            </span>
          );
        })}
      </span>
      {periods && <span aria-hidden="true">{periods}</span>}
    </span>
  );
}

// "Today · Period 5 · 12:15 PM – 1:05 PM", or when it next meets.
export function TodaysMeeting({ classroom, today = localDateKey() }) {
  const meetings = classroom.meetings ?? [];
  if (meetings.length === 0) return "No schedule set";
  const meeting = meetingOn(classroom, today);
  if (meeting)
    return ["Today", formatSlot(meeting)].filter(Boolean).join(" · ");
  const next = nextMeeting(classroom, today);
  return [
    `Not today · next ${weekdayOf(nextDateKey(today, next.daysAway)).label}`,
    formatSlot(next.meeting),
  ]
    .filter(Boolean)
    .join(" · ");
}

function nextDateKey(dateKey, daysAway) {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + daysAway);
  return localDateKey(date);
}

// The whole week as a small table: each day's period and time, today marked.
export function WeekTable({ classroom, today = localDateKey() }) {
  const meetings = classroom.meetings ?? [];
  const todayValue = weekdayOf(today).value;
  return (
    <table className="week-table" data-cy="week-table">
      <caption className="visually-hidden">When {classroom.name} meets</caption>
      <tbody>
        {WEEKDAYS.map((day) => {
          const meeting = meetings.find((m) => m.weekday === day.value);
          const isToday = day.value === todayValue;
          return (
            <tr
              key={day.value}
              className={[
                meeting ? "" : "week-table-off",
                isToday ? "week-table-today" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={isToday ? "date" : undefined}
            >
              <th scope="row">{dayLabel(day.value)}</th>
              <td>
                {!meeting
                  ? "—"
                  : meeting.period != null
                    ? `Period ${meeting.period}`
                    : ""}
              </td>
              <td>{meeting ? formatSlot({ ...meeting, period: null }) : ""}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
