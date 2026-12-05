-- Migration 5: substitute reports.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  Adds one table; no existing row is changed or removed.  A
-- substitute with access to a class can now write the teacher a report on
-- how the class went.

BEGIN;

-- A substitute's report to the teacher about one class meeting: how it
-- went, what was covered, students worth knowing about, and anything to
-- follow up.  Only a substitute with access to the class can write one, and
-- only the class's teacher (and the author, while their access lasts) can
-- read it.  author_name is kept if the substitute's account is deleted.
-- read_at is when the teacher first opened it.
CREATE TABLE class_reports (
    report_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    author_id INTEGER,
    author_name TEXT NOT NULL,
    report_date DATE NOT NULL,
    summary TEXT NOT NULL,
    covered TEXT,
    student_notes TEXT,
    follow_up TEXT,
    read_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE INDEX class_reports_by_class ON class_reports (class_id, report_date);

PRAGMA user_version = 5;

COMMIT;
