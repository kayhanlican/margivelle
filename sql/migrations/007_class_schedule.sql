-- Migration 7: when a class meets.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  Adds three columns to classes; no existing row is changed or
-- removed (every class starts with no meeting days or times).

BEGIN;

ALTER TABLE classes ADD COLUMN meeting_days TEXT NOT NULL DEFAULT '';
ALTER TABLE classes ADD COLUMN start_time TEXT;
ALTER TABLE classes ADD COLUMN end_time TEXT;

PRAGMA user_version = 7;

COMMIT;
