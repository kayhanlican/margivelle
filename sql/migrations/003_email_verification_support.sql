-- Migration 3: email verification and Contact Support.
--
-- Applied by `bin/margivelle_db migrate`, which backs up the database
-- first.  Adds a column and two tables; no existing row is removed.
-- Accounts that already exist are marked verified, so nobody is locked out.

BEGIN;

ALTER TABLE users ADD COLUMN email_verified_at DATETIME;
UPDATE users SET email_verified_at = CURRENT_TIMESTAMP;

CREATE TABLE email_verifications (
    user_id INTEGER PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE support_requests (
    support_request_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

PRAGMA user_version = 3;

COMMIT;
