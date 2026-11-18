-- Migration 2: limit wrong passwords per account.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  Only adds two columns; every existing row keeps its values, and
-- existing accounts start with no failed attempts.

BEGIN;

ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0
    CHECK (failed_login_attempts >= 0);
ALTER TABLE users ADD COLUMN last_failed_login_at DATETIME;

PRAGMA user_version = 2;

COMMIT;
