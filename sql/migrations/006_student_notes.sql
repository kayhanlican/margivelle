-- Migration 6: student notes and support needs.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  Adds three columns to students; no existing row is changed or
-- removed (every student starts with no needs and no notes).

BEGIN;

ALTER TABLE students ADD COLUMN support_needs TEXT NOT NULL DEFAULT '';
ALTER TABLE students ADD COLUMN support_note TEXT;
ALTER TABLE students ADD COLUMN note TEXT;

PRAGMA user_version = 6;

COMMIT;
