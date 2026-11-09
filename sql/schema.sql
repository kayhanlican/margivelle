PRAGMA foreign_keys = ON;

-- ============================================
-- USERS
--
-- All accounts are stored in one table.
--
-- role determines permissions:
-- teacher, substitute, admin
--
-- school_id identifies the user's school.
-- It may be NULL for substitutes.
-- ============================================
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
        role IN ('teacher', 'substitute', 'admin')
    ),
    school_id INTEGER,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(school_id)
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
-- CLASSES
--
-- teacher_id references users.user_id.
--
-- class_id is used internally.
-- class_uuid is used in classroom URLs.
-- ============================================
CREATE TABLE classes (
    class_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_uuid TEXT UNIQUE,
    teacher_id INTEGER NOT NULL,
    school_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    period INTEGER,
    room TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(school_id)
);

-- ============================================
-- ACCESS CODES
--
-- Teachers generate temporary access codes.
-- Each code can be redeemed by one substitute.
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
    FOREIGN KEY (teacher_id) REFERENCES users(user_id) ON DELETE CASCADE,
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
-- Controls who can access a classroom.
--
-- Teachers have permanent access.
-- Substitutes have temporary access.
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

CREATE UNIQUE INDEX idx_unique_teacher_membership ON class_members(class_id, user_id)
WHERE
    access_role = 'teacher';

-- ============================================
-- ACCESS CODE CLASSES
--
-- One access code may grant access
-- to multiple classes.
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
--
-- Connects students to classes.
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
--
-- Stores the dimensions of each seating chart.
--
-- row_count and column_count define the grid.
--
-- For example:
-- row_count = 8
-- column_count = 3
--
-- This creates 24 possible seating positions.
--
-- Empty seats do not require database records.
-- ============================================
CREATE TABLE seating_charts (
    seating_chart_id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    row_count INTEGER NOT NULL CHECK (row_count >= 1),
    column_count INTEGER NOT NULL CHECK (column_count >= 1),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE
);

-- ============================================
-- SEATING ASSIGNMENTS
--
-- Assigns students to positions.
--
-- Each student can occupy only one position
-- within a seating chart.
--
-- Each position can contain only one student.
--
-- Moving a student to another seat requires
-- updating their existing assignment.
--
-- Empty seats have no assignment record.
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
-- Stores scheduled substitute coverage.
--
-- Both substitute_id and teacher_id
-- reference users.user_id.
-- ============================================
CREATE TABLE substitute_assignments (
    assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    substitute_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (substitute_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CHECK (end_date >= start_date)
);

-- ============================================
-- ASSIGNMENT CLASSES
-- ============================================
CREATE TABLE assignment_classes (
    assignment_class_id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    FOREIGN KEY (assignment_id) REFERENCES substitute_assignments(assignment_id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    UNIQUE (assignment_id, class_id)
);