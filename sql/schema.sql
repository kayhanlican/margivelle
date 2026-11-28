PRAGMA foreign_keys = ON;

-- Schema version for bin/margivelle_db migrate (see sql/migrations).
PRAGMA user_version = 3;

-- A school. Teachers and administrators belong to exactly one school.
CREATE TABLE schools (
    school_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    city TEXT,
    state TEXT,
    zip_code TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- An account. role decides permissions.
-- Admins must have a school; substitutes must not.  A teacher has a school
-- only after a school administrator approves their access request
-- (school_access_requests); until then school_id is NULL and the teacher
-- cannot create or open classes.
-- Assumption: an approved teacher's school_id does not change while they own
-- classes.  A class's school is its teacher's school.
-- failed_code_attempts / last_failed_code_attempt_at limit wrong access codes;
-- failed_login_attempts / last_failed_login_at limit wrong passwords.
-- email_verified_at is set once the user enters the code emailed to them;
-- until then the account can do little more than verify (see auth.py).
-- email_changed_at blocks redeeming codes emailed before an email change.
-- The remaining columns are the user's own settings.
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'substitute', 'admin')),
    school_id INTEGER,
    failed_code_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_code_attempts >= 0),
    last_failed_code_attempt_at DATETIME,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
    last_failed_login_at DATETIME,
    email_changed_at DATETIME,
    email_verified_at DATETIME,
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

-- A teacher's request to join a school.  A school's administrators approve
-- or reject it; approval sets users.school_id.  Decided requests are kept as
-- history.  The app allows at most one pending request per teacher.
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

-- A login session. The app rejects and deletes sessions older than 24 hours.
CREATE TABLE sessions (
    session_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- A class owned by one teacher.
-- No ON DELETE CASCADE: a teacher who owns classes cannot be deleted.
CREATE TABLE classes (
    class_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_uuid TEXT NOT NULL UNIQUE,
    teacher_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    period INTEGER CHECK (period IS NULL OR (period >= 1 AND period <= 20)),
    room TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(user_id)
);

-- A student on one class's roster. The same real student in two classes
-- is two rows; nothing in the current scope links them.
CREATE TABLE students (
    student_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    fullname TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- A lesson plan for one date. A class may have several plans per date.
CREATE TABLE lesson_plans (
    lesson_plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    lesson_date DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- A teacher note about a class (procedures, materials, expectations).
CREATE TABLE classroom_notes (
    note_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- A seating grid. Empty seats have no row in seating_assignments.
CREATE TABLE seating_charts (
    seating_chart_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    row_count INTEGER NOT NULL CHECK (row_count >= 1 AND row_count <= 100),
    column_count INTEGER NOT NULL CHECK (column_count >= 1 AND column_count <= 100),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- A student sitting at one seat of one chart. The app checks that the
-- student belongs to the chart's class. Deleting the student deletes the seat.
CREATE TABLE seating_assignments (
    seating_assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    seating_chart_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    row INTEGER NOT NULL CHECK (row >= 1),
    column INTEGER NOT NULL CHECK (column >= 1),
    FOREIGN KEY (seating_chart_id) REFERENCES seating_charts(seating_chart_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    UNIQUE (seating_chart_id, student_id),
    UNIQUE (seating_chart_id, row, column)
);

-- An access code generated by a teacher. It covers the classes listed in
-- access_code_classes and shares the categories whose share_* column is 1.
-- recipient_email is NULL until the teacher successfully emails the code
-- (shared_at records when);
-- once set, only the substitute account with that email can redeem it.
-- Access exists only while the code is redeemed, not revoked, and
-- starts_at <= now < ends_at. Each code is redeemed by at most one substitute.
CREATE TABLE access_codes (
    access_code_id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    teacher_id INTEGER NOT NULL,
    starts_at DATETIME NOT NULL,
    ends_at DATETIME NOT NULL,
    share_lesson_plans INTEGER NOT NULL CHECK (share_lesson_plans IN (0, 1)),
    share_notes INTEGER NOT NULL CHECK (share_notes IN (0, 1)),
    share_roster INTEGER NOT NULL CHECK (share_roster IN (0, 1)),
    share_seating_chart INTEGER NOT NULL CHECK (share_seating_chart IN (0, 1)),
    recipient_email TEXT COLLATE NOCASE,
    shared_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at DATETIME,
    redeemed_by INTEGER,
    redeemed_at DATETIME,
    FOREIGN KEY (teacher_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (redeemed_by) REFERENCES users(user_id) ON DELETE CASCADE,
    CHECK (ends_at > starts_at),
    CHECK (share_seating_chart = 0 OR share_roster = 1),
    CHECK (
        (redeemed_by IS NULL AND redeemed_at IS NULL)
        OR (redeemed_by IS NOT NULL AND redeemed_at IS NOT NULL)
    )
);

-- The classes covered by an access code (one code may cover several classes).
CREATE TABLE access_code_classes (
    access_code_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    PRIMARY KEY (access_code_id, class_id),
    FOREIGN KEY (access_code_id) REFERENCES access_codes(access_code_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- The current email verification code for a user, stored only as a SHA-256
-- hash.  email is the address it was sent to, so a code stops working if
-- the address changes.  attempts counts wrong guesses.
CREATE TABLE email_verifications (
    user_id INTEGER PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- Messages sent with the Contact Support form.  user_id is set when the
-- sender was logged in.  Kept to limit how often the form can be used.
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
