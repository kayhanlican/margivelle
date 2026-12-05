-- Migration 4: signups wait for email verification.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  Adds one table; no existing row is changed or removed.  A signup
-- now lives here until its emailed code is entered, and only then becomes
-- a row in users.

BEGIN;

CREATE TABLE pending_signups (
    pending_signup_id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash TEXT NOT NULL UNIQUE,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('substitute', 'teacher')),
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

PRAGMA user_version = 4;

COMMIT;
