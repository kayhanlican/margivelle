-- Migration 1: school access requests, account settings, and preferences.
--
-- Applied by `bin/substitute_handoff_db migrate`, which backs up the database
-- first.  Keeps every existing row and id.
--
-- users is rebuilt (SQLite cannot change a CHECK constraint in place) so a
-- teacher may exist without a school until an administrator approves them,
-- and to add the settings columns.  This follows SQLite's documented
-- table-rebuild procedure: foreign keys off, copy, drop, rename, check.

PRAGMA foreign_keys = OFF;

BEGIN;

CREATE TABLE users_new (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'substitute', 'admin')),
    school_id INTEGER,
    failed_code_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_code_attempts >= 0),
    last_failed_code_attempt_at DATETIME,
    email_changed_at DATETIME,
    avatar_filename TEXT,
    theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
    text_size TEXT NOT NULL DEFAULT 'default' CHECK (text_size IN ('default', 'large', 'xlarge')),
    contrast TEXT NOT NULL DEFAULT 'standard' CHECK (contrast IN ('standard', 'high')),
    motion TEXT NOT NULL DEFAULT 'system' CHECK (motion IN ('system', 'standard', 'reduced')),
    notify_request_updates INTEGER NOT NULL DEFAULT 1 CHECK (notify_request_updates IN (0, 1)),
    notify_new_requests INTEGER NOT NULL DEFAULT 1 CHECK (notify_new_requests IN (0, 1)),
    show_photo INTEGER NOT NULL DEFAULT 1 CHECK (show_photo IN (0, 1)),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(school_id),
    CHECK (
        (role = 'substitute' AND school_id IS NULL)
        OR (role = 'admin' AND school_id IS NOT NULL)
        OR role = 'teacher'
    )
);

INSERT INTO users_new (
    user_id, fullname, email, password_hash, role, school_id,
    failed_code_attempts, last_failed_code_attempt_at, created_at
)
SELECT
    user_id, fullname, email, password_hash, role, school_id,
    failed_code_attempts, last_failed_code_attempt_at, created_at
FROM users;

DROP TABLE users;

ALTER TABLE users_new RENAME TO users;

CREATE TABLE school_access_requests (
    request_id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL,
    school_id INTEGER NOT NULL,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_at DATETIME,
    decided_by INTEGER,
    decision_reason TEXT,
    FOREIGN KEY (teacher_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(school_id),
    FOREIGN KEY (decided_by) REFERENCES users(user_id) ON DELETE SET NULL,
    CHECK ((status = 'pending') = (decided_at IS NULL))
);

ALTER TABLE access_codes ADD COLUMN shared_at DATETIME;

-- Codes emailed before this migration count as shared when created.
UPDATE access_codes SET shared_at = created_at WHERE recipient_email IS NOT NULL;

PRAGMA user_version = 1;

COMMIT;

PRAGMA foreign_keys = ON;
