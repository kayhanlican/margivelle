import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, List } from "lucide-react";

import { localDateKey } from "../dates.js";
import { hueFor } from "../pages/classroom/students.js";
import {
  WEEKDAYS,
  formatMeetingTime,
  formatTime,
  weekdayOf,
} from "../schedule.js";
import { Segmented } from "./Controls.jsx";

// The teacher's week on a timeline: Monday to Friday across the top, the
// hours of the school day down the side, and each class placed and sized by
// its start and end time; or the same as a list, day by day.  Periods are
// only a detail on each class, since schools number them differently.
// Every class links to its page.  The chosen view is kept.

const VIEW_KEY = "margivelle.scheduleView";
const HOUR_HEIGHT = 64; // pixels per hour on the calendar

const minutesOf = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

// Every meeting of every class, per weekday: { timed: [...], untimed: [...] }
// where each entry is { classroom, meeting }, timed ones by start time.
function meetingsByDay(classes) {
  const days = Object.fromEntries(
    WEEKDAYS.map(({ value }) => [value, { timed: [], untimed: [] }]),
  );
  for (const classroom of classes) {
    for (const meeting of classroom.meetings ?? []) {
      const day = days[meeting.weekday];
      (meeting.start_time ? day.timed : day.untimed).push({
        classroom,
        meeting,
      });
    }
  }
  for (const day of Object.values(days)) {
    day.timed.sort((a, b) =>
      a.meeting.start_time.localeCompare(b.meeting.start_time),
    );
  }
  return days;
}

// Side-by-side columns for classes that overlap (rare for one teacher, but a
// substitute's classes can): each entry gets a lane and the lane count.
function withLanes(entries) {
  const laneEnds = [];
  const placed = entries.map((entry) => {
    const start = minutesOf(entry.meeting.start_time);
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = minutesOf(entry.meeting.end_time);
    return { ...entry, lane };
  });
  return placed.map((entry) => ({ ...entry, lanes: laneEnds.length }));
}

function details(classroom, meeting) {
  return [meeting.period != null && `Period ${meeting.period}`, classroom.room]
    .filter(Boolean)
    .join(" · ");
}

function CalendarView({ days, today }) {
  const timed = Object.values(days).flatMap((day) => day.timed);
  const hasUntimed = Object.values(days).some((day) => day.untimed.length);
  const first = Math.floor(
    Math.min(...timed.map(({ meeting }) => minutesOf(meeting.start_time))) / 60,
  );
  const last = Math.ceil(
    Math.max(...timed.map(({ meeting }) => minutesOf(meeting.end_time))) / 60,
  );
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const height = (last - first) * HOUR_HEIGHT;
  const top = (time) => ((minutesOf(time) - first * 60) / 60) * HOUR_HEIGHT;

  return (
    <div className="calendar-scroll">
      <div
        className="calendar"
        data-cy="schedule-calendar"
        style={{ "--hour": `${HOUR_HEIGHT}px` }}
      >
        <div className="calendar-corner" />
        {WEEKDAYS.map((day) => (
          <div
            key={day.value}
            className={
              day.value === today
                ? "calendar-day-head calendar-today"
                : "calendar-day-head"
            }
            data-cy="calendar-day"
          >
            {day.long}
          </div>
        ))}

        {hasUntimed && (
          <>
            <div className="calendar-untimed-label">No set time</div>
            {WEEKDAYS.map((day) => (
              <div className="calendar-untimed" key={day.value}>
                {days[day.value].untimed.map(({ classroom, meeting }) => (
                  <Link
                    key={classroom.class_uuid}
                    className="calendar-class calendar-class--untimed"
                    to={`/classes/${classroom.class_uuid}`}
                    style={{ "--hue": hueFor(classroom.name) }}
                    data-cy="schedule-class"
                  >
                    <span className="calendar-class-name">
                      {classroom.name}
                    </span>
                    <span className="calendar-class-meta">
                      {details(classroom, meeting)}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </>
        )}

        <div className="calendar-hours" style={{ height }} aria-hidden="true">
          {hours.map((hour) => (
            <span
              key={hour}
              className="calendar-hour"
              style={{ top: (hour - first) * HOUR_HEIGHT }}
            >
              {formatTime(`${String(hour).padStart(2, "0")}:00`).replace(
                ":00",
                "",
              )}
            </span>
          ))}
        </div>
        {WEEKDAYS.map((day) => (
          <div
            key={day.value}
            className={
              day.value === today
                ? "calendar-column calendar-today"
                : "calendar-column"
            }
            style={{ height }}
            aria-label={day.long}
            role="group"
          >
            {withLanes(days[day.value].timed).map(
              ({ classroom, meeting, lane, lanes }) => {
                const blockHeight =
                  top(meeting.end_time) - top(meeting.start_time);
                return (
                  <Link
                    key={`${classroom.class_uuid}`}
                    className={[
                      "calendar-class",
                      // Name and time on one line; or no detail line.
                      blockHeight < 44 && "calendar-class--short",
                      blockHeight < 60 && "calendar-class--compact",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    to={`/classes/${classroom.class_uuid}`}
                    style={{
                      "--hue": hueFor(classroom.name),
                      top: top(meeting.start_time),
                      height: blockHeight,
                      left: `calc(${(lane / lanes) * 100}% + 3px)`,
                      width: `calc(${100 / lanes}% - 6px)`,
                    }}
                    title={[
                      classroom.name,
                      formatMeetingTime(meeting),
                      details(classroom, meeting),
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    data-cy="schedule-class"
                  >
                    <span className="calendar-class-name">
                      {classroom.name}
                    </span>
                    <span className="calendar-class-time">
                      {formatMeetingTime(meeting)}
                    </span>
                    <span className="calendar-class-meta">
                      {details(classroom, meeting)}
                    </span>
                  </Link>
                );
              },
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ListView({ days }) {
  return (
    <div className="schedule-days" data-cy="schedule-list">
      {WEEKDAYS.map((day) => {
        const entries = [...days[day.value].timed, ...days[day.value].untimed];
        return (
          <section className="schedule-day" key={day.value}>
            <h3 className="schedule-day-title">{day.long}</h3>
            {entries.length === 0 ? (
              <p className="muted">No classes.</p>
            ) : (
              <ul className="ledger">
                {entries.map(({ classroom, meeting }) => (
                  <li key={classroom.class_uuid}>
                    <Link
                      className="ledger-link schedule-row"
                      to={`/classes/${classroom.class_uuid}`}
                      style={{ "--hue": hueFor(classroom.name) }}
                      data-cy="schedule-class"
                    >
                      <span className="schedule-row-time">
                        {formatMeetingTime(meeting) || "No set time"}
                      </span>
                      <span className="schedule-row-name">
                        {classroom.name}
                      </span>
                      <span className="schedule-row-room">
                        {details(classroom, meeting)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function WeekSchedule({ classes }) {
  const [view, setView] = useState(
    () => window.localStorage.getItem(VIEW_KEY) ?? "calendar",
  );
  const days = meetingsByDay(classes);
  const anyMeeting = classes.some((c) => c.meetings?.length);
  const anyTimed = Object.values(days).some((day) => day.timed.length);
  const unscheduled = classes.filter((c) => !c.meetings?.length);
  const today = weekdayOf(localDateKey()).value;

  function choose(next) {
    setView(next);
    window.localStorage.setItem(VIEW_KEY, next);
  }

  return (
    <div className="week-schedule">
      <Segmented
        label="Schedule view"
        value={view}
        onChange={choose}
        options={[
          { value: "calendar", label: "Calendar", icon: CalendarDays },
          { value: "list", label: "List", icon: List },
        ]}
      />
      {!anyMeeting ? (
        <p className="muted">
          No class has days and times yet. Set them with Edit details on a
          class&apos;s page.
        </p>
      ) : view === "calendar" && anyTimed ? (
        <CalendarView days={days} today={today} />
      ) : (
        <ListView days={days} />
      )}
      {anyMeeting && unscheduled.length > 0 && (
        <p
          className="muted schedule-unscheduled"
          data-cy="schedule-unscheduled"
        >
          Not on the schedule yet:{" "}
          {unscheduled.map((classroom, index) => (
            <span key={classroom.class_uuid}>
              {index > 0 && ", "}
              <Link to={`/classes/${classroom.class_uuid}`}>
                {classroom.name}
              </Link>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
