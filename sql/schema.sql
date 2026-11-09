PRAGMA foreign_keys = ON;

-- ============================================
-- USERS
-- ============================================
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
        role IN ('teacher', 'substitute', 'admin')
    ),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- SESSIONS
-- ============================================
CREATE TABLE sessions (
    session_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================
-- SCHOOLS
-- ============================================
CREATE TABLE schools (
    school_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    city TEXT,
    state TEXT,
    zip_code TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TEACHERS
-- ============================================
CREATE TABLE teachers (
    teacher_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    school_id INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(school_id)
);

-- ============================================
-- SUBSTITUTES
-- ============================================
CREATE TABLE substitutes (
    substitute_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================
-- ADMINS
-- ============================================
CREATE TABLE admins (
    admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    school_id INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(school_id)
);

-- ============================================
-- CLASSES
-- ============================================
CREATE TABLE classes (
    class_id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL,
    school_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    period INTEGER,
    room TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES teachers(teacher_id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(school_id)
);

-- ============================================
-- ACCESS CODES
--
-- Teachers generate codes for selected classes.
--
-- No substitute needs to be selected when
-- generating a code.
--
-- Each code can be redeemed by one substitute.
--
-- access_starts_at:
--   Exact UTC date/time when access begins.
--
-- access_ends_at:
--   Exact UTC date/time when access ends.
--
-- redeemed_by:
--   The substitute user who redeemed the code.
--
-- revoked_at:
--   Allows the teacher to revoke the code.
-- ============================================
CREATE TABLE access_codes (
    access_code_id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL,
    code TEXT NOT NULL UNIQUE,
    access_starts_at DATETIME NOT NULL,
    access_ends_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at DATETIME,
    redeemed_by INTEGER,
    redeemed_at DATETIME,
    FOREIGN KEY (teacher_id) REFERENCES teachers(teacher_id) ON DELETE CASCADE,
    FOREIGN KEY (redeemed_by) REFERENCES users(user_id) ON DELETE
    SET
        NULL,
        CHECK (access_ends_at > access_starts_at),
        CHECK (
            (
                redeemed_by IS NULL
                AND redeemed_at IS NULL
            )
            OR (
                redeemed_by IS NOT NULL
                AND redeemed_at IS NOT NULL
            )
        )
);

-- ============================================
-- CLASS MEMBERS
--
-- Central table for class access.
--
-- Teachers:
--   Permanent access.
--   starts_at, expires_at, access_code_id NULL.
--
-- Substitutes:
--   Temporary access created when redeeming
--   an access code.
--
-- Access is valid only when:
--   starts_at <= current UTC time
--   expires_at > current UTC time
--   revoked_at IS NULL
--   and the originating code is not revoked.
--
-- Each substitute may receive multiple grants
-- for the same class from different codes.
-- ============================================
CREATE TABLE class_members (
    membership_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    access_role TEXT NOT NULL CHECK (
        access_role IN ('teacher', 'substitute')
    ),
    granted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    starts_at DATETIME,
    expires_at DATETIME,
    revoked_at DATETIME,
    access_code_id INTEGER,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (access_code_id) REFERENCES access_codes(access_code_id) ON DELETE CASCADE,
    CHECK (
        (
            access_role = 'teacher'
            AND starts_at IS NULL
            AND expires_at IS NULL
            AND access_code_id IS NULL
        )
        OR (
            access_role = 'substitute'
            AND starts_at IS NOT NULL
            AND expires_at IS NOT NULL
            AND expires_at > starts_at
            AND access_code_id IS NOT NULL
        )
    ),
    UNIQUE (class_id, user_id, access_code_id)
);

-- Each teacher can have only one permanent
-- membership for a particular class.
CREATE UNIQUE INDEX idx_unique_teacher_membership ON class_members(class_id, user_id)
WHERE
    access_role = 'teacher';

-- ============================================
-- ACCESS CODE CLASSES
--
-- Connects each access code to the classes
-- selected by the teacher.
--
-- One code can grant access to multiple classes.
-- ============================================
CREATE TABLE access_code_classes (
    access_code_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    PRIMARY KEY (access_code_id, class_id),
    FOREIGN KEY (access_code_id) REFERENCES access_codes(access_code_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- ============================================
-- STUDENTS
-- ============================================
CREATE TABLE students (
    student_id INTEGER PRIMARY KEY AUTOINCREMENT,
    school_id INTEGER NOT NULL,
    fullname TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(school_id)
);

-- ============================================
-- CLASS ENROLLMENTS
-- ============================================
CREATE TABLE class_enrollments (
    enrollment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    UNIQUE (class_id, student_id)
);

-- ============================================
-- LESSON PLANS
-- ============================================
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

-- ============================================
-- CLASSROOM NOTES
-- ============================================
CREATE TABLE classroom_notes (
    note_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- ============================================
-- SEATING CHARTS
-- ============================================
CREATE TABLE seating_charts (
    seating_chart_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- ============================================
-- SEATING ASSIGNMENTS
-- ============================================
CREATE TABLE seating_assignments (
    seating_assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    seating_chart_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    row INTEGER NOT NULL,
    column INTEGER NOT NULL,
    FOREIGN KEY (seating_chart_id) REFERENCES seating_charts(seating_chart_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    UNIQUE (seating_chart_id, student_id),
    UNIQUE (seating_chart_id, row, column),
    CHECK (row >= 1),
    CHECK (column >= 1)
);

-- ============================================
-- SUBSTITUTE ASSIGNMENTS
--
-- Scheduling information.
--
-- Defines which substitute is covering
-- which teacher and on which dates.
--
-- Separate from access-code permissions.
-- ============================================
CREATE TABLE substitute_assignments (
    assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    substitute_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (substitute_id) REFERENCES substitutes(substitute_id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(teacher_id) ON DELETE CASCADE,
    CHECK (end_date >= start_date)
);

-- ============================================
-- ASSIGNMENT CLASSES
--
-- Classes covered by a scheduled
-- substitute assignment.
-- ============================================
CREATE TABLE assignment_classes (
    assignment_class_id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    FOREIGN KEY (assignment_id) REFERENCES substitute_assignments(assignment_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    UNIQUE (assignment_id, class_id)
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_class_members_user ON class_members(user_id);

CREATE INDEX idx_class_members_class ON class_members(class_id);

CREATE INDEX idx_class_members_access_code ON class_members(access_code_id);

CREATE INDEX idx_class_enrollments_class ON class_enrollments(class_id);

CREATE INDEX idx_lesson_plans_class ON lesson_plans(class_id);

CREATE INDEX idx_classroom_notes_class ON classroom_notes(class_id);

CREATE INDEX idx_assignment_classes_class ON assignment_classes(class_id);

CREATE INDEX idx_access_codes_teacher ON access_codes(teacher_id);

CREATE INDEX idx_access_codes_redeemed_by ON access_codes(redeemed_by);

CREATE INDEX idx_access_code_classes_class ON access_code_classes(class_id);