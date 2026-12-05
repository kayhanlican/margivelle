import { WEEKDAYS } from "../schedule.js";

// The "When it meets" part of the class form: one row per school day.
// Ticking a day opens its period and times, filled in from the nearest day
// already set, so a class that meets the same way every day takes five
// clicks, and one that changes period midweek is just as easy.
//
// The value is a list of { weekday, period, start_time, end_time } with
// strings ("" when blank), in weekday order.

export function meetingsToForm(meetings = []) {
  return meetings.map((meeting) => ({
    weekday: meeting.weekday,
    period: meeting.period == null ? "" : String(meeting.period),
    start_time: meeting.start_time ?? "",
    end_time: meeting.end_time ?? "",
  }));
}

export function meetingsToPayload(rows) {
  return rows.map((row) => ({
    weekday: row.weekday,
    period: row.period.trim() === "" ? null : Number(row.period),
    start_time: row.start_time || null,
    end_time: row.end_time || null,
  }));
}

// A message for the first day whose times don't make sense, or "".
export function meetingsError(rows) {
  for (const row of rows) {
    const day = WEEKDAYS.find(({ value }) => value === row.weekday).long;
    if (Boolean(row.start_time) !== Boolean(row.end_time)) {
      return `${day}: give both a start and an end time, or neither.`;
    }
    if (row.start_time && row.end_time <= row.start_time) {
      return `${day}: the class has to end after it starts.`;
    }
  }
  return "";
}

function nearest(rows, weekday) {
  const index = WEEKDAYS.findIndex(({ value }) => value === weekday);
  const distance = (row) =>
    Math.abs(WEEKDAYS.findIndex(({ value }) => value === row.weekday) - index);
  return [...rows].sort((a, b) => distance(a) - distance(b))[0];
}

export default function MeetingsField({ value, onChange, disabled }) {
  function toggle(weekday, checked) {
    if (!checked) {
      onChange(value.filter((row) => row.weekday !== weekday));
      return;
    }
    const like = nearest(value, weekday);
    const row = {
      weekday,
      period: like?.period ?? "",
      start_time: like?.start_time ?? "",
      end_time: like?.end_time ?? "",
    };
    const order = WEEKDAYS.map(({ value: day }) => day);
    onChange(
      [...value, row].sort(
        (a, b) => order.indexOf(a.weekday) - order.indexOf(b.weekday),
      ),
    );
  }

  function update(weekday, name, newValue) {
    onChange(
      value.map((row) =>
        row.weekday === weekday ? { ...row, [name]: newValue } : row,
      ),
    );
  }

  return (
    <fieldset className="choice-group meetings-field" data-cy="meetings">
      <legend className="field-label">
        When it meets
        <span className="field-optional">Optional</span>
      </legend>
      <span className="field-hint">
        Tick the days it meets. Each day can have its own period and time.
      </span>
      <div className="meetings" role="group">
        <div className="meetings-head" aria-hidden="true">
          <span>Day</span>
          <span>Period</span>
          <span>Starts</span>
          <span>Ends</span>
        </div>
        {WEEKDAYS.map((day) => {
          const row = value.find((meeting) => meeting.weekday === day.value);
          return (
            <div
              className={row ? "meeting meeting--on" : "meeting"}
              key={day.value}
              data-cy={`meeting-${day.value}`}
            >
              <label className="meeting-day">
                <input
                  type="checkbox"
                  checked={Boolean(row)}
                  disabled={disabled}
                  onChange={(event) => toggle(day.value, event.target.checked)}
                />
                {day.long}
              </label>
              {row ? (
                <>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={20}
                    placeholder="—"
                    aria-label={`${day.long} period`}
                    name={`${day.value}-period`}
                    value={row.period}
                    disabled={disabled}
                    onChange={(event) =>
                      update(day.value, "period", event.target.value)
                    }
                  />
                  <input
                    className="input"
                    type="time"
                    aria-label={`${day.long} start time`}
                    name={`${day.value}-start`}
                    value={row.start_time}
                    disabled={disabled}
                    onChange={(event) =>
                      update(day.value, "start_time", event.target.value)
                    }
                  />
                  <input
                    className="input"
                    type="time"
                    aria-label={`${day.long} end time`}
                    name={`${day.value}-end`}
                    value={row.end_time}
                    disabled={disabled}
                    onChange={(event) =>
                      update(day.value, "end_time", event.target.value)
                    }
                  />
                </>
              ) : (
                <span className="meeting-off">Doesn&apos;t meet</span>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
