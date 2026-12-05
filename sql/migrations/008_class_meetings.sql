-- Migration 8: a class meets on chosen weekdays, each with its own period
-- and times.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  A class can be in a different period, at a different time, on
-- different days, so the class-wide period, meeting_days, start_time, and
-- end_time columns become one class_meetings row per weekday.  Saturdays
-- and Sundays are dropped.  A class that had a period but no meeting days
-- is given Monday to Friday in that period, so no period is lost.

BEGIN;

CREATE TABLE class_meetings (
    class_id INTEGER NOT NULL,
    weekday TEXT NOT NULL
        CHECK (weekday IN ('mon', 'tue', 'wed', 'thu', 'fri')),
    period INTEGER CHECK (period IS NULL OR (period >= 1 AND period <= 20)),
    start_time TEXT,
    end_time TEXT,
    PRIMARY KEY (class_id, weekday),
    CHECK ((start_time IS NULL) = (end_time IS NULL)),
    CHECK (start_time IS NULL OR end_time > start_time),
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

WITH weekdays(weekday) AS (
    VALUES ('mon'), ('tue'), ('wed'), ('thu'), ('fri')
)
INSERT INTO class_meetings (class_id, weekday, period, start_time, end_time)
SELECT classes.class_id, weekdays.weekday, classes.period,
       classes.start_time, classes.end_time
FROM classes CROSS JOIN weekdays
WHERE instr(',' || classes.meeting_days || ',', ',' || weekdays.weekday || ',') > 0
   OR (classes.meeting_days = '' AND classes.period IS NOT NULL);

ALTER TABLE classes DROP COLUMN period;
ALTER TABLE classes DROP COLUMN meeting_days;
ALTER TABLE classes DROP COLUMN start_time;
ALTER TABLE classes DROP COLUMN end_time;

PRAGMA user_version = 8;

COMMIT;
