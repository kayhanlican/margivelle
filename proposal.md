# Substitute Handoff — Architecture and Refactoring Proposal

Status: **Final. Design approved and revised after independent review.** Next step: implementation.
**Section 0 records revisions made during implementation; where it conflicts
with a later section, Section 0 wins.**

---

## 0. Revisions made during implementation

The product scope, security rules, schema (Section 5), access-code workflow
(Section 6), and transaction rules (Section 7.4) are unchanged. These changes
simplify the API contract and the frontend architecture after reading the
actual code.

| # | Change | Why |
|---|---|---|
| R1 | **Classes are identified only by `class_uuid` in the API.** `POST /access-codes` takes `class_uuids` (not `class_ids`); no response contains `class_id`. | Integer ids leaked out only so the access-code form could build a request. One public identifier everywhere is simpler and hides row counts. |
| R2 | **Writes return the resource itself, not a wrapper.** `POST`/`PATCH` respond with the created/updated object (`{lesson_plan_id, ...}`, not `{"lesson_plan": {...}}`). `DELETE` responds `204` with no body. | Today create/update responses use four different shapes (bare, `{lesson_plan}`, `{student}`, `{message}`). One rule removes guessing on the client. |
| R3 | **No `stats` objects in `GET /classes`.** Teacher classes carry `student_count` and `lesson_plan_count`; the dashboard sums them and counts active codes from `GET /access-codes`. Admin rows keep `student_count`. | The server computed "active code" in SQL while access-code status is computed in Python; deriving the count from the code list leaves one definition. Admin stats were always zero. |
| R4 | **`PATCH /accounts/<user_id>` is removed.** | No page uses it and account editing is not in the product scope; it was an untested authorization surface. |
| R5 | **Seating charts live in `api/seating.py`** (Section 7.1's own >400-line rule). `classroom.py` exposes `list_lesson_plans/notes/students` and `seating.py` exposes `list_seating_charts`, which the class-detail route reuses, so each content query exists once. | Avoids duplicating content queries between the detail route and the CRUD routes. |
| R6 | **Frontend data flow: the server is the single source of truth.** After any mutation a page re-fetches the resource it shows (e.g. the class detail) instead of patching local state by hand. A small `useApiData(path)` hook in `api.js` returns `{data, error, reload}` and replaces the per-page loading/error/fetch boilerplate. | Every page currently re-implements loading/error state and hand-merges server responses into local state (a source of stale-UI bugs). One fetch path plus reload is simpler; the data sizes are tiny. |
| R7 | **Frontend components by responsibility.** `pages/classroom/ClassroomPage.jsx` (data loading, tabs, editor/delete flow) delegates to `ContentSections.jsx` (lesson plans, notes, roster lists), `SeatingChartSection.jsx`, `SeatingChartEditor.jsx`, and `SeatGrid.jsx` (shared by view and editor). Teacher access codes: `SubstituteAccessPanel.jsx` (generate form) and `AccessCodeRow.jsx` (one code with Copy, Share, Revoke). Shared: `components/DashboardLayout.jsx`, `Modal.jsx`, `ItemEditor.jsx`, `ConfirmDialog.jsx`, `CopyButton.jsx`; helpers `api.js`, `dates.js`, `categories.js`. A class can also be deleted from its page (the API supported it; the UI had no button). | Replaces one 1,466-line page and one 1,017-line page with components that each own one job. |
| R11 | **Access codes have their own page, `/access-codes`.** It has a Generate dialog and two views: **Current** (unused, scheduled, active) and **Past** (expired, revoked, kept as history). Revoking moves a code to Past right away. Share and Revoke use proper dialogs. The teacher dashboard shows only a compact summary (counts by status) and a link. | Listing every code on the dashboard did not scale and crowded the page. |
| R12 | **School access requests, settings, and personalization.** Teachers may sign up (role `teacher`, no school) and request a school; that school's admins approve or reject (`school_access_requests`). Users gain profile photos, password-confirmed email/password changes, appearance and accessibility settings, notification and photo-privacy preferences. Schema version 1 is applied to existing databases by `bin/substitute_handoff_db migrate` (backup first). | Requested feature expansion; replaces the teacher-registration non-goal in Section 2.3. |
| R8 | **Datetimes in all responses** (`created_at`, `updated_at`, access windows) use the ISO `...Z` format of Section 8.1, including lesson plans and notes. | One time format; the client never guesses whether a string is UTC. |

Tests in Section 10 follow these contracts (e.g. `test_accounts.py` no longer
covers account editing).
Audience: a developer (or a fresh Claude Code session) with no access to earlier
design discussions. Everything needed to execute this plan is in this file and
the repository.

---

## Table of contents

0. Revisions made during implementation
1. Context
2. Goals, scope, and non-goals
3. Engineering constraints (read before writing any code)
4. Current state and confirmed defects
5. Target database schema
6. Authorization, sharing, and access-code rules
7. Target backend structure
8. Target API contract
9. Target frontend structure
10. Testing strategy
11. Implementation phases
12. Database change safety and rollback
13. Final decisions and documented assumptions
14. Alternatives considered and rejected
15. Glossary

---

## 1. Context

**Substitute Handoff** is a semester capstone for EECS 497 (Human-Centered
Software Design and Development, University of Michigan) built by three
undergraduates. It is a web application that lets a regular teacher keep a
digital classroom logbook (lesson plans, classroom notes, roster, seating
charts) and give a substitute teacher temporary, limited access to it through
an access code.

All student data in this project is fictional. Student privacy is still a
first-class design concern: users see only what their job requires, and
authorization is enforced by the backend, never only by hiding UI.

Technology (fixed, do not change):

- Backend: Python 3.12+, Flask, the standard-library `sqlite3` module.
- Database: SQLite, schema written by hand in `sql/schema.sql`.
- Frontend: React 19 single-page app, bundled with webpack, routed with
  `react-router-dom`, icons from `lucide-react`.
- Tooling: ruff, ESLint, Prettier, pytest, Cypress.

Repository layout today (repository root = the directory containing this file):

```
bin/                      shell scripts: install, run, db, test
sql/schema.sql            current schema
sql/data.sql              current seed data
substitute_handoff/
  __init__.py             creates the global Flask `app`
  config.py               DATABASE_FILENAME
  model.py                get_db(), close_db()
  views/index.py          serves the React shell for a few paths
  api/auth.py             accounts and sessions
  api/classes.py          class list/create/delete, dashboard stats
  api/classroom.py        class detail, materials, roster, seating (978 lines)
  api/access_codes.py     create/redeem/list access codes
  api/helpers.py          get_current_session()
  js/                     React source (pages/, components/)
  static/                 index.html, css/, images/, js/bundle.js (build output)
docs/                     original planning PDFs (historical; never commit)
var/                      SQLite database file (gitignored)
env/                      Python virtualenv (gitignored)
```

Commands are run from the repository root with the virtualenv active
(`source env/bin/activate`).

---

## 2. Goals, scope, and non-goals

### 2.1 Goals

1. Replace duplicated, inconsistent code with one clear way of doing each thing
   (authentication, authorization, validation, error responses, database writes).
2. Redesign the SQLite schema so every table is one clear concept, nothing is
   stored twice, and important invariants are enforced by ordinary constraints.
3. Fix every confirmed defect in Section 4.
4. Implement the final access-code workflow (Section 6.2):
   - The teacher selects classes, chooses which information categories to
     share, sets the start and expiration times, and generates a code.
   - The code is displayed with a **Copy** button. A **Share** option emails the
     code to a substitute; if sending fails, the teacher simply tries again.
   - A logged-in substitute enters the code and, during the window, sees only
     the shared categories.
5. Add automated tests for important behavior, especially authorization.
6. Preserve currently working behavior unless this document says otherwise.

### 2.2 In scope (finalized product scope)

Three roles only:

| Role | Can do |
|---|---|
| Teacher | Manage own classes, lesson plans, notes, roster (students), seating charts. Generate, view, copy, share by email, and revoke access codes for own classes. |
| Substitute | Create an account with email and password. Log in and redeem access codes. Read the shared categories of the covered classes only during the access window. |
| Administrator | Minimal, as today: account information and a read-only directory of classes in their school (no student content, no access codes). |

### 2.3 Non-goals (do NOT implement)

- Paraprofessional role, substitute matching, job postings, end-of-assignment
  recaps, student support/accommodation cards.
- Email verification, confirmation links, account activation, or any other
  identity-verification workflow.
- Teacher self-registration (the "Request Access" page stays a non-functional
  stub; teacher and admin accounts come from seed data).
- Any new administrator features. The admin dashboard's existing placeholder
  cards stay as they are.
- Teacher transfers between schools (Section 5.2, decision 5).
- Password reset, production deployment, HTTPS configuration.
- New libraries, an ORM, a migration framework, TypeScript conversion.
- Committing the planning PDFs in `docs/` (Section 13).

---

## 3. Engineering constraints (read before writing any code)

The target is a clean, well-written EECS 485-style student project: simple,
readable, consistent, and correct.

**Python / Flask**

- Keep the EECS 485 structure: one global `app` in `substitute_handoff/__init__.py`,
  routes declared with `@substitute_handoff.app.route(...)`, database access via
  `substitute_handoff.model.get_db()`. No app factory, no blueprints, no service
  layer, no repository classes, no dependency injection.
- Plain functions with descriptive names. No classes. No custom decorators
  (Flask's own `@app.route` and `@app.errorhandler` are fine). No
  metaprogramming, no dynamic table or column names.
- SQL lives in the route module that uses it. A query moves into a shared module
  only when two or more modules need it.
- Fail fast with `flask.abort(status_code, description="message")`. A single
  error handler converts every error into JSON (Section 7.3).
- Every `INSERT`, `UPDATE`, or `DELETE` runs inside a `with connection:` block.
  That block is the only place anything is committed; `close_db()` never
  commits (Section 7.4).
- A helper function must remove real duplication. Do not write one-line wrappers.
- Prefer a few cohesive files over many tiny ones (Section 7.1 lists all files).

**SQL**

- Ordinary `CREATE TABLE`, `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`,
  `CHECK`, `DEFAULT`. Queries use `SELECT/INSERT/UPDATE/DELETE`, `JOIN`, `WHERE`,
  `GROUP BY`, `COUNT`, `MAX`.
- No triggers, views, CTEs, window functions, JSON functions, or partial indexes.
- Always use `?` placeholders. Never build SQL with f-strings or `+`, except
  generating a `?, ?, ?` placeholder list for `IN (...)`.

**JavaScript / React**

- Function components and hooks (`useState`, `useEffect`). No state-management
  library, no React context.
- One shared `apiRequest()` for every backend call.
- No new npm packages. Copy uses the browser's `navigator.clipboard.writeText`.

**Dependencies**

- Do not add any dependency. Phase 0 removes unused ones.
- Password hashing uses `werkzeug.security`, which ships with Flask.
- Email uses the standard-library `smtplib` and `email.message`.
- Code generation uses the standard-library `secrets` module.

**Coursework and documents**

- Do not read from or write to `~/Desktop/classes/eecs_485/`. It is unrelated
  coursework and must remain untouched.
- Do not copy EECS 485 assignment-specific practices: single-round salted
  SHA-512 passwords, HTTP Basic authentication fallback, anonymous sessions.
- Never commit anything under `docs/`.

---

## 4. Current state and confirmed defects

### 4.1 What works today

Preserve these behaviors (✔) unless marked as changed (✎).

- ✔ Substitute self-signup; login, logout, `GET /api/v1/accounts/sessions/me`.
- ✔ Role-based dashboard routing (`js/pages/DashboardRouter.jsx`).
- ✔ Teacher: create, rename (name/period/room), and delete classes.
- ✔ Teacher: create, edit, delete lesson plans and classroom notes.
- ✔ Teacher: add a new student to a class, rename a student, remove a student
  from a class (also removes their seats).
- ✎ Teacher: "Enroll an existing student ID" is **removed**. Students belong to
  one class (Section 5.2, decision 4). This also removes defect D7.
- ✔ Teacher: create, edit (name, dimensions, seats), delete seating charts, with
  the existing validation (no two students in one seat, no student in two seats,
  seats inside the grid, only students of this class, at most 1000 seats,
  shrinking the grid may not drop occupied seats).
- ✔ Teacher: generate a time-limited access code for one or more own classes and
  see it on screen.
- ✎ Teacher: code generation adds sharing choices, a Copy button, Share by
  email, a list of the teacher's codes, and Revoke.
- ✔ Teacher: see which substitutes currently have access (now part of the code list).
- ✔ Substitute: redeem a code (case-insensitive, whitespace-tolerant), see access
  windows, open covered classes read-only during the window.
- ✎ Substitute: redemption is limited by a wrong-code lock (Section 6.4) and,
  for codes shared by email, to the account with that email.
- ✔ Admin: dashboard with account information and placeholder cards;
  `GET /api/v1/classes` returns the school's classes.
- ✎ Admin: `GET /api/v1/classes/<uuid>` (full class detail incl. roster and
  notes) is **removed** for admins (defect D6).
- ✔ Classes are addressed in URLs by UUID. A user without access to a class
  gets 404 (existence is not revealed).
- ✔ Strict JSON validation that rejects unknown fields.

### 4.2 Confirmed defects

Each was confirmed by reading code and/or running requests against a scratch
copy of the database.

| ID | Defect | Location / evidence |
|---|---|---|
| D1 | Refreshing `/classes/<uuid>` returns 404; Flask does not serve the SPA there. | `views/index.py:15-19` |
| D2 | Access codes cannot be targeted to a substitute. Any substitute holding a code redeems it, and there is no way to send a code to a specific person. | `api/access_codes.py:158-290` |
| D3 | No way to revoke a code or list a teacher's codes. `revoked_at` is checked but never set; the code is shown once and then lost. | schema `access_codes.revoked_at`; no route |
| D4 | Sessions never expire. `sessions.created_at` is never checked. | `api/helpers.py` |
| D5 | Passwords use a single round of salted SHA-512; no minimum length (1-character password accepted). | `api/auth.py:84-96` |
| D6 | Administrators can read every class in their school, including roster and notes. | `api/classroom.py:90-94` |
| D7 | A teacher can enroll any student in the school into their own class (gaining read access) and rename a student record shared with other teachers' classes. | `api/classroom.py:560-584, 683-692` |
| D8 | `bin/substitute_handoff_test` calls a nonexistent script (`./bin/substitute_handoffrun`) and does not run pytest; there is no `tests/` directory. `bin/substitute_handoff_run` suggests a nonexistent command. | `bin/` |
| D9 | The editable install points at an old path; `chat485.egg-info` is a leftover. | `env/lib/python3.14/site-packages/__editable___substitute_handoff_1_0_0_finder.py` |
| D10 | Inconsistent unauthenticated status (403 in `auth.py`, 401 elsewhere) and two error JSON shapes (`{message, status_code}` vs `{message}`). | `api/auth.py`, `api/classes.py` |
| D11 | Duplicated facts and logic: class ownership stored in both `classes.teacher_id` and `class_members`; the substitute access window copied from `access_codes` into `class_members`; the nine-condition access predicate pasted three times. | `api/classes.py:39-57, 136-163`; `api/classroom.py:97-116` |
| D12 | `close_db` commits unconditionally at teardown, even after an exception. Four different transaction styles are used. | `model.py:37` |
| D13 | Substitute dashboard downloads full details of every class only to count lesson plans, via the numeric-id route. | `js/pages/SubstituteDashboard.jsx:96-110` |
| D14 | A substitute who redeemed a code cannot be deleted: `redeemed_by ON DELETE SET NULL` leaves `redeemed_at` set and violates the table's CHECK. | schema `access_codes` |
| D15 | Class field limits differ between create and update (period 1–20 vs any positive; room 100 vs 200 chars). | `api/classes.py:184-208` vs `api/classroom.py:346-371` |
| D16 | Teacher sidebar links `#lesson-plans`, `#classroom-notes`, `#seating-charts` point to sections that do not exist. | `js/pages/TeacherDashboard.jsx:387-401` |
| D17 | "Contact Our Team" links to `/contact`, which has no route. | `js/components/AccountOptions.jsx:36` |
| D18 | Unknown API paths and malformed UUIDs return HTML 404 pages instead of JSON. | no error handlers |
| D19 | Deleting a teacher account cascades and silently deletes all their classes and content. | schema `classes.teacher_id ON DELETE CASCADE` |
| D20 | Database accepts invalid data the app assumes cannot exist: a class owned by a substitute, `class_uuid` NULL, cross-school enrollment, a seat for a non-enrolled student, a code redeemed by a teacher. Fix: the schema prevents what simple constraints can (`class_uuid` NOT NULL, user role/school CHECK; cross-school enrollment disappears with per-class students). The cross-table rules (class owner is a teacher, redeemer is a substitute, seated student belongs to the chart's class) are enforced and tested in application code (Section 6.5). | schema |
| D21 | No limit on wrong code attempts. | `api/access_codes.py` |
| D22 | Cypress cannot run: the `seedDb` task calls a nonexistent `bin/chat485db`, and the configured support file `tests/cypress/support/e2e.*` does not exist. | `cypress.config.js` |

### 4.3 Structural problems (not bugs, but the reason for the refactor)

- Authentication ("who is logged in, what is their role") is implemented six
  different ways across four files.
- `api/classroom.py` mixes five resources; a generic `/<resource>` route uses
  f-string table names and depends on Flask route precedence.
- Route helpers return `(db, classroom, error)` triples that every caller must
  unpack and check.
- Frontend: `TeacherDashboard` is one 975-line component with 20 `useState`
  hooks; `ClassroomPage.jsx` is 1,466 lines; logout, sidebar layout, date
  formatting, and fetch error handling are each re-implemented per page. About
  60% of substitute-dashboard CSS selectors duplicate teacher-dashboard ones.
- Unused tables (`substitute_assignments`, `assignment_classes`), unused
  dependencies (Phase 0), unused endpoint `GET /api/v1/accounts/<id>`.

What is already good and must survive: parameterized SQL everywhere, UUID URLs,
404-instead-of-403 for invisible classes, strict JSON validation, seating
validation logic, `httponly` + `SameSite=Lax` cookies, meaningful CHECK
constraints. ESLint and Prettier currently pass; ruff reports 11 issues
(magic numbers, long lines, too many returns).

---

## 5. Target database schema

### 5.1 Design summary

Eleven tables, each one concept:

| Table | Concept |
|---|---|
| `schools` | A school. |
| `users` | An account with exactly one role. Teachers and admins belong to one school; substitutes to none. Also counts recent wrong access-code attempts. |
| `sessions` | A login session. Valid for 24 hours. |
| `classes` | A class (course section) owned by one teacher. |
| `students` | A student on one class's roster. |
| `lesson_plans` | A dated lesson plan for a class. |
| `classroom_notes` | A teacher note for a class. |
| `seating_charts` | A named rows × columns grid for a class. |
| `seating_assignments` | A student of the class sits at (row, column) of a chart. |
| `access_codes` | A code generated by a teacher: time window, sharing choices, optional recipient email, redemption and revocation. |
| `access_code_classes` | Which classes an access code covers. |

Removed from today's schema: `class_members` (duplicated ownership and access
windows), `class_enrollments` (replaced by `students.class_id`),
`substitute_assignments` and `assignment_classes` (never used),
`classes.school_id` and `students.school_id` (derived from the teacher).

### 5.2 Key decisions

1. **An access code is the single source of truth for substitute access.** A
   substitute can view a class if and only if they redeemed a code that covers
   the class, it is not revoked, and the current time is inside its window.
   Nothing is copied on redemption, so there is nothing to keep in sync. Each
   code is redeemed by at most one substitute. A teacher may generate any number
   of codes, including several for the same substitute with different classes,
   permissions, or windows.

2. **Sharing categories are four boolean columns on `access_codes`**
   (`share_lesson_plans`, `share_notes`, `share_roster`, `share_seating_chart`).
   The list is small and fixed; columns make each code readable in one row and
   allow a simple CHECK. Class overview (name, period, room, teacher, school) is
   always visible to a substitute with access. Because a seating chart shows
   student names, `CHECK (share_seating_chart = 0 OR share_roster = 1)`.

3. **Sharing by email is one nullable column, `recipient_email`.**
   - NULL: the code was only copied (or not shared yet). Any logged-in
     substitute who has the code can redeem it.
   - Set: the code was emailed to that address. Only the substitute account
     with that email (case-insensitive) can redeem it.
   - The column is written **only after the email is sent successfully**. A
     failed send changes nothing; the teacher presses Share again. There is no
     delivery-state column and no extra table.
   - Sharing again while the code is unused replaces `recipient_email` (for
     example, to correct a typo). After redemption, sharing is refused.

4. **Students belong to exactly one class** (`students.class_id`), replacing
   school-level student records plus an enrollment table.
   - *Why:* nothing in the current scope uses a student's identity across
     classes. The shared record only enabled "enroll an existing student ID",
     which caused D7. With per-class students, a teacher fully owns their
     roster: creating, renaming, or deleting a student affects only that class,
     and authorization reduces to "does this teacher own this class?".
   - *Tradeoff:* a real student in periods 1 and 3 appears as two separate
     roster entries. That is acceptable for a substitute handoff tool, whose
     unit of work is the class. If a future feature needs cross-class identity,
     re-introduce a school-level `students` table with an enrollment table then.
   - Seats reference `students`, so deleting a student deletes their seats by
     `ON DELETE CASCADE`.

5. **A class's school is its teacher's school; `classes` has no `school_id`.**
   - *Assumption (stated in `schema.sql`):* a teacher belongs to exactly one
     school, and their `users.school_id` does not change while they own
     classes. No endpoint can change `school_id` (account editing only allows
     `fullname` and `email`).
   - *If a teacher's school were changed anyway* (manual SQL): all their
     classes and class content move with them. The old school's admin stops
     seeing those classes in the directory; the new school's admin starts
     seeing them. Substitute access is unaffected (it is per code). Nothing
     becomes inconsistent, because there is no second copy of the school.
   - *Why not store `classes.school_id`:* it would be a second fact that can
     disagree with the teacher's school. If teacher transfers ever enter scope,
     that feature should decide explicitly what happens to the classes.

6. **Wrong-code limit uses two columns on `users`**: `failed_code_attempts`
   and `last_failed_code_attempt_at`. After 5 consecutive wrong codes, each
   less than 15 minutes after the previous one, redemption returns 429 until
   15 minutes after the last wrong attempt. A gap of 15 minutes or more starts
   the count again at 1. This is per account (redemption requires login),
   needs no extra table, and is reset by a successful redemption. Exact rules:
   Section 6.4.

7. **Deleting a teacher who still owns classes is refused** (no cascade from
   `users` to `classes`), preventing silent mass deletion (D19).

8. **Deleting a substitute deletes the codes they redeemed**
   (`ON DELETE CASCADE` on `redeemed_by`), fixing D14.

9. **Codes**: 10 characters from the alphabet
   `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no 0/O/1/I), generated with
   `secrets.choice`, stored and shown as `XXXXX-XXXXX`. That is about 50 bits of
   randomness; combined with login, expiration, single use, and the wrong-code
   limit, guessing is impractical. Codes are stored in plain text so teachers
   can view and copy them later (like session ids, they are random values).
   Redemption only normalizes the input (Section 6.2) and looks it up; it does
   not check the alphabet.

10. **Times** are stored as UTC text in SQLite's `CURRENT_TIMESTAMP` format,
    `YYYY-MM-DD HH:MM:SS`, so they compare correctly as strings against
    `CURRENT_TIMESTAMP` and against `db_time()` (Section 7.2), the only way
    Python produces a time to compare with stored times. No SQL date functions
    are used. The API exchanges ISO 8601 UTC strings ending in `Z`.
    `lesson_date` is a calendar date `YYYY-MM-DD`.

11. **Booleans** are `INTEGER NOT NULL CHECK (x IN (0, 1))`.

Invariants that cannot be expressed with simple constraints are enforced in one
named place each (Section 6.5) and covered by tests.

### 5.3 `sql/schema.sql` (target)

```sql
PRAGMA foreign_keys = ON;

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
-- Teachers and admins must have a school; substitutes must not.
-- Assumption: a teacher's school_id does not change while they own classes
-- (no feature changes it). A class's school is its teacher's school.
-- failed_code_attempts / last_failed_code_attempt_at limit wrong access codes.
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'substitute', 'admin')),
    school_id INTEGER,
    failed_code_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_code_attempts >= 0),
    last_failed_code_attempt_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(school_id),
    CHECK (
        (role = 'substitute' AND school_id IS NULL)
        OR (role IN ('teacher', 'admin') AND school_id IS NOT NULL)
    )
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
-- recipient_email is NULL until the teacher successfully emails the code;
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
```

Deleting a class removes it from codes (`access_code_classes` cascade); a code
left with zero classes grants nothing and is listed with an empty class list.
This is simpler than blocking class deletion.

No extra indexes are needed; primary keys and UNIQUE constraints index the
lookups used.

This schema was loaded into SQLite during review and its constraints were
spot-checked: seating-requires-roster, substitute-without-school, NOT NULL
`class_uuid`, teacher deletion refused, substitute deletion cascades to redeemed
codes, case-insensitive `recipient_email` comparison, seats removed with their
student, renaming a student affects only that class.

### 5.4 Seed data (`sql/data.sql`, target)

Rewrite the seed data to exercise authorization boundaries. All passwords are
`password123`, hashed with `werkzeug.security.generate_password_hash`. Generate
one hash during implementation and reuse it for every seed account.

| Entity | Content |
|---|---|
| Schools | 1 = Arbor Creek Middle School (keep current details); 2 = Huron Valley Middle School. |
| Users | 1 Jordan Lee (teacher, school 1); 2 Morgan Chen (admin, school 1); 3 Taylor Brooks (substitute); 4 Alex Rivera (substitute); 5 Riley Park (teacher, school 1); 6 Sam Ortiz (teacher, school 2); 7 Pat Kim (admin, school 2). Emails `firstname.lastname@example.com` (keep existing ones). |
| Classes | Jordan's six existing classes with their existing UUIDs, names, periods, rooms; one class for Riley; one class for Sam. |
| Students | Convert today's data: for every row of today's `class_enrollments`, create one `students` row in that class with that student's name. Add three students each for Riley's and Sam's classes. |
| Lesson plans, notes, seating | Keep Jordan's existing rows; seats point at the new per-class student ids. Add one lesson plan and one note for Riley and Sam. |
| Access codes | Use dates far from today so seed data does not go stale. "Jordan class N" means Jordan's N-th class by `class_id`. Every code uses only the code alphabet (Section 5.2, decision 9). (a) `TAYLR-SEED2`: Jordan classes 1–3, 2026-01-01 → 2030-01-01, lesson plans + notes only, `recipient_email` Taylor, redeemed by Taylor. (b) `ALEXR-SEED3`: Jordan class 4, 2026-01-01 → 2030-01-01, all categories, `recipient_email` Alex, unused. (c) `CPYMX-SEED4`: Jordan class 5, 2026-01-01 → 2030-01-01, lesson plans only, no recipient, unused. (d) `EXPRD-SEED5`: Jordan class 1, 2025-01-01 → 2025-06-01, lesson plans only, redeemed by Taylor (expired). (e) `RVKED-SEED6`: Jordan class 6, 2026-01-01 → 2030-01-01, lesson plans only, redeemed by Taylor, revoked 2026-01-02. Consequence: Taylor has active access to Jordan classes 1–3, so tests that need "no access" must use other classes. |

Tests must not depend on seed data details beyond what `tests/conftest.py`
documents; tests that need specific windows insert their own rows (Section 10).

---

## 6. Authorization, sharing, and access-code rules

### 6.1 Information categories

| Category | Data | Teacher (owner) | Substitute (active code) | Admin (same school) |
|---|---|---|---|---|
| Overview | class name, period, room, teacher name, school name | read/write | read | read (directory only) |
| Lesson plans | `lesson_plans` (all dates) | read/write | read if `share_lesson_plans` | no |
| Notes | `classroom_notes` | read/write | read if `share_notes` | no |
| Roster | `students` | read/write | read if `share_roster` | count only |
| Seating chart | `seating_charts`, `seating_assignments` | read/write | read if `share_seating_chart` | no |
| Access codes | `access_codes` | own codes incl. the code string; generate, share, revoke | codes they redeemed (without the code string) | no |

Rules:

- **Active code** for a substitute: `redeemed_by = user`, `revoked_at IS NULL`,
  `starts_at <= CURRENT_TIMESTAMP < ends_at`. Outside the window the substitute
  sees nothing of the class, even if they redeemed early.
- When lesson plans are shared, the substitute sees **all** lesson plans of the
  class, but only during the window.
- If a substitute has several active codes covering the same class, they see
  the union of the shared categories (`MAX()` of each share column).
- A user who cannot view a class receives **404** for every class-scoped route
  (existence is not revealed). This includes a substitute or admin trying to
  write to a class they can read.
- A role that may never use a collection endpoint gets **403** (for example, a
  substitute calling `POST /classes`, an admin calling `GET /access-codes`).
- Only the owning teacher writes classroom content.

### 6.2 Access-code workflow

**Teacher**

1. **Generate.** In the "Substitute access" panel the teacher selects one or
   more own classes, ticks the categories to share, sets start and expiration
   times, and presses **Generate code**. The server validates, creates a unique
   code (retry generation on the rare UNIQUE collision), and inserts the code
   and its classes in one `with connection:` block. Response 201 includes the
   code.
2. **Copy.** The panel shows the code with a Copy icon button
   (`navigator.clipboard.writeText(code)`), so the teacher can paste it into any
   message.
3. **Share by email (optional).** The teacher clicks **Share**, types the
   substitute's email, and presses **Send**. The server:
   - checks the code is the teacher's (else 404) and still unused (not
     redeemed, not revoked, not expired), else 409;
   - sends an ordinary email containing the code and instructions, outside
     any transaction;
   - **only if sending succeeded**, sets `recipient_email` with one
     conditional statement in a `with connection:` block:
     `UPDATE access_codes SET recipient_email = ? WHERE access_code_id = ? AND redeemed_by IS NULL AND revoked_at IS NULL`.
     If `cursor.rowcount == 0`, the code was redeemed or revoked while the
     email was being sent: log a warning and return 409 "This code was used or
     revoked while the email was being sent." Otherwise return 200. (Expiry
     during the send is not rechecked; an expired code grants nothing.)
   - if sending failed, changes nothing and returns 502 "The email could not be
     sent. Check the address and try again, or copy the code and send it
     yourself." The teacher retries by pressing Send again. Retrying never
     creates a new code, so there are no duplicates.
   - Sharing an unused code again (same or different address) sends it again
     and stores the latest address.
4. **Review and revoke.** The panel lists the teacher's codes: code (with Copy),
   classes, shared categories, window, status, `recipient_email` if shared, the
   substitute's name once redeemed, and **Revoke**. Revoking sets `revoked_at`
   (idempotent) and takes effect on the substitute's next request.

A teacher may generate any number of codes, including several for the same
substitute (different classes, categories, or windows).

**Substitute**

1. Create an account with email and password (any email; no verification),
   or log in.
2. Enter the code in "Redeem access code".
3. Check in this order, stopping at the first failure:
   1. Not logged in → 401. Logged in but not a substitute → 403.
   2. Wrong-code lock active (Section 6.4) → 429 "Too many incorrect codes.
      Try again in 15 minutes."
   3. Normalize the input: uppercase, remove spaces and hyphens, then insert a
      hyphen after the fifth character. Code not found, or `recipient_email` is
      set and differs from the user's email → count a wrong attempt (Section
      6.4) and return 404 "Invalid access code." (same message for both).
   4. Revoked → 403 "This code has been revoked."
   5. Already redeemed → 409 "This code has already been used."
   6. `ends_at` not in the future → 403 "This code has expired."
   7. Redeem with one statement:
      `UPDATE access_codes SET redeemed_by = ?, redeemed_at = CURRENT_TIMESTAMP WHERE access_code_id = ? AND redeemed_by IS NULL`.
      If `cursor.rowcount == 0`, another request used it first → 409. In the
      same `with connection:` block, reset the user's wrong-attempt counter.
      Return 200.
4. A code may be redeemed before `starts_at`; access begins at `starts_at`.
5. During the window the class appears on the substitute dashboard; opening it
   shows the overview and the shared categories only.

**Status** (computed in Python by comparing the stored times with
`now = db_time()`, in this priority order):

| Status | Condition |
|---|---|
| `revoked` | `revoked_at` set |
| `expired` | `ends_at <= now` |
| `unused` | not redeemed |
| `scheduled` | redeemed and `starts_at > now` |
| `active` | redeemed and inside the window |

### 6.3 Email

The email is plain text, sent with `smtplib` (Section 7.6), and contains:
the code; the teacher's name; the class names; the access window; and
instructions: "Go to <APP_BASE_URL>/login, log in or create an account using
this email address, then enter the code under 'Redeem access code'."

In development and tests, email is captured and logged instead of sent
(`MAIL_SUPPRESS`, the default). Real delivery is enabled by environment
variables (Section 7.5).

No email verification, confirmation link, or account activation exists. The
accepted limitation: anyone can register any email address. For a code that
was shared by email, a person who registered someone else's address could
redeem it only if they also obtained the code from that inbox. Codes that were
only copied (no `recipient_email`) can be redeemed by any logged-in substitute
who has the code; the teacher controls this by choosing whom to give it to,
and can revoke at any time.

### 6.4 Sessions, passwords, and wrong-code limit

- Passwords: `werkzeug.security.generate_password_hash(password)` and
  `check_password_hash(stored, password)`. Minimum length 8 at signup.
- Session id: `secrets.token_urlsafe(32)`.
- Sessions last **24 hours** (`SESSION_LIFETIME_HOURS = 24`). A session with
  `created_at <= db_time(-24 hours)` is deleted on lookup and treated as
  logged out.
- Cookie `session_id`: `httponly=True`, `samesite="Lax"`,
  `max_age = SESSION_LIFETIME_HOURS * 3600`,
  `secure=app.config["SESSION_COOKIE_SECURE"]` (False in development).
- Login deletes the request's previous session (if any) and creates a new one.
  Logout deletes the session and clears the cookie.
- Wrong-code limit (`MAX_FAILED_CODE_ATTEMPTS = 5`,
  `FAILED_CODE_LOCK_MINUTES = 15`):
  - Let `cutoff = db_time(-15 minutes)`. "Recent" means
    `last_failed_code_attempt_at > cutoff`.
  - Locked when `failed_code_attempts >= 5` and the last wrong attempt is
    recent. A locked request is rejected before the code is looked up and is
    not counted.
  - On a wrong code: if the last wrong attempt is NULL or not recent, set
    `failed_code_attempts = 1`; otherwise add 1. Set
    `last_failed_code_attempt_at = CURRENT_TIMESTAMP`. Write this in its own
    `with connection:` block **before** calling `abort(404)`, so it is saved.
  - Effect: 5 consecutive wrong codes, each less than 15 minutes after the
    previous one, lock redemption until 15 minutes after the last of them.
  - On a successful redemption: set `failed_code_attempts = 0`.
  - Two simultaneous wrong guesses may both read the old count; at most one
    extra guess can slip through. This is acceptable for a basic limit.
- CSRF: no CSRF token is added (Section 14). Cookies are `SameSite=Lax`, so
  the browser does not send them with cross-site POST, PATCH, or DELETE
  requests. That is the protection for every state-changing route, including
  the bodyless ones (logout, revoke). Endpoints with a body additionally read
  it with `flask.request.get_json()`, which rejects non-JSON content types.

### 6.5 Invariants enforced in application code (one place each, tested)

| Invariant | Enforced in |
|---|---|
| Every class in a new code is owned by the requesting teacher. | `api/access_codes.py`, generate route |
| Only unused codes (not redeemed, revoked, or expired) can be shared by email. | `api/access_codes.py`, share route |
| `recipient_email` is written only after a successful send, and only if the code is still unredeemed and unrevoked (conditional `UPDATE`). | `api/access_codes.py`, share route |
| Only teachers own classes (`classes.teacher_id` is a teacher). | `api/classes.py`, create route: teacher-only; `teacher_id` is always the requester |
| Only substitutes redeem codes (`access_codes.redeemed_by` is a substitute). | `api/access_codes.py`, redeem route: substitute-only; `redeemed_by` is always the requester |
| Every student in a seating chart belongs to the chart's class. | `api/classroom.py`, seating validation |
| A student id in a roster or seating route belongs to the class in the URL. | `api/classroom.py` |
| Signup always creates role `substitute`. | `api/accounts.py` |

---

## 7. Target backend structure

### 7.1 Files

Eleven Python modules under `substitute_handoff/` (plus `api/__init__.py`):

```
substitute_handoff/
  __init__.py        create app, load config, import model, views, mail, api
  config.py          settings (Section 7.5)
  model.py           get_db(), close_db()
  views.py           serve static/index.html for SPA paths
  mail.py            send_access_code_email()
  api/
    __init__.py      import every api module so routes register
    common.py        JSON error handlers, validation functions and limits,
                     datetime conversion
    auth.py          password + session helpers; get_logged_in_user(),
                     require_login(), require_role(); class permission
                     functions and the single substitute-access query
    accounts.py      routes: signup, login, logout, me, edit account
    classes.py       routes: list, create, read detail, update, delete class
    classroom.py     routes: lesson plans, notes, students, seating charts
    access_codes.py  routes: generate, list, share, revoke, redeem
```

Why this split: each file has one reason to change and stays roughly
100–400 lines. `classroom.py` keeps the four kinds of content a teacher edits
inside a class together, because they share the same permission check
(`get_owned_class`) and the same small validators. If it grows beyond ~400
lines, move seating charts (the largest part) into `api/seating.py`.

Delete: the `views/` package (replaced by `views.py`) and `api/helpers.py`.
The current routes in `api/auth.py` move to `api/accounts.py`; the name
`auth.py` is reused for the helpers.

### 7.2 Shared helper contracts

`api/auth.py`:

- `hash_password(password) -> str`, `password_matches(password_hash, password) -> bool`
- `start_session(connection, user_id) -> session_id` (inserts the row)
- `get_logged_in_user() -> dict | None` — reads the cookie, joins `sessions` and
  `users`, deletes and ignores expired sessions. Returns
  `{user_id, fullname, email, role, school_id}`.
- `require_login() -> dict` — `get_logged_in_user()` or `abort(401, "Login required.")`.
- `require_role(user, *roles)` — `abort(403, ...)` unless `user["role"]` is listed.
- `substitute_access_by_class(user_id) -> dict` — **the only query that decides
  substitute access.** Returns
  `{class_id: {"lesson_plans": bool, "notes": bool, "roster": bool, "seating_chart": bool, "ends_at": str}}`
  for every class with an active code, using `GROUP BY class_id` and `MAX()`
  over the share columns and `ends_at`.
- `get_owned_class(user, class_uuid) -> dict` — the class row if `user` is its
  teacher, else `abort(404)`. Used by every write route.
- `get_viewable_class(user, class_uuid) -> (classroom, shared)` — owner
  teacher: all four categories True; substitute: from
  `substitute_access_by_class`; anyone else (including admins): `abort(404)`.

`api/common.py`:

- Limits as module constants: `NAME_MAX_LENGTH = 200`, `ROOM_MAX_LENGTH = 100`,
  `PERIOD_MIN = 1`, `PERIOD_MAX = 20`, `TITLE_MAX_LENGTH = 200`,
  `CONTENT_MAX_LENGTH = 10000`, `CHART_DIMENSION_MAX = 100`,
  `CHART_SEATS_MAX = 1000`, `PASSWORD_MIN_LENGTH = 8`, `EMAIL_MAX_LENGTH = 254`.
- `read_json(allowed_fields, required_fields=())` → dict, or `abort(400)` when
  the body is not an object, is empty, has unknown fields, or misses fields.
- `clean_text(value, field, max_length)` → stripped non-empty string.
- `clean_optional_text(value, field, max_length)` → stripped string or None.
- `clean_period(value)`, `clean_positive_int(value, field)`,
  `clean_bool(value, field)` (rejects non-bool, including 0/1),
  `clean_email(value)` (stripped, exactly one `@` with text on both sides,
  at most `EMAIL_MAX_LENGTH`), `clean_date(value, field)` (`YYYY-MM-DD`),
  `clean_api_datetime(value, field)` (timezone-aware ISO 8601 → DB text in UTC).
- `to_api_datetime(db_text)` → `"YYYY-MM-DDTHH:MM:SSZ"` or None.
- `db_time(offset=datetime.timedelta(0))` → UTC text `YYYY-MM-DD HH:MM:SS`
  for now + offset (no fractional seconds). Used for session expiry, the
  wrong-code lock, and access-code status; tests use it too.
- `clean_class_fields(data)` — **the single validator for class name, period,
  and room**, used by both create and update (fixes D15).
- The JSON error handlers (Section 7.3).

All validation errors abort with 400 and a message naming the field.

### 7.3 Error handling (in `api/common.py`)

Two handlers, both in `api/common.py`:

1. `@substitute_handoff.app.errorhandler(werkzeug.exceptions.HTTPException)`:
   - If `flask.request.path` starts with `/api/`: return
     `flask.jsonify(message=error.description, status_code=error.code), error.code`.
   - Otherwise return `error` (Flask's default HTML response).
2. `@substitute_handoff.app.errorhandler(Exception)` (Flask uses handler 1 for
   HTTP errors because it is more specific):
   - Always log with `substitute_handoff.app.logger.exception(...)`.
   - If the path starts with `/api/`: return
     `flask.jsonify(message="Internal server error.", status_code=500), 500`.
   - Otherwise return `werkzeug.exceptions.InternalServerError()`.
   - Tradeoff: this replaces Flask's in-browser debugger page in `--debug`;
     the full traceback is still printed in the server log.

Routes never build error responses by hand; they call `flask.abort(code, description)`.
`apiRequest()` (Section 9) must cope with an error body that is not JSON by
showing a generic message.

| Code | Meaning |
|---|---|
| 400 | Invalid request body or field |
| 401 | Not logged in, or session expired. The frontend redirects to `/login` on 401. |
| 403 | Logged in, but this role may not use this endpoint; a code is revoked/expired; wrong email or password at login (unchanged from today; kept as 403 so a failed login is never treated as "session expired" and redirected) |
| 404 | Not found, or not visible to this user; invalid access code |
| 409 | Conflict (duplicate email, code already used, code no longer shareable, code used or revoked while its email was being sent, seat conflict) |
| 429 | Too many wrong access codes |
| 502 | Email could not be sent |

### 7.4 Database connection and transactions (`model.py`)

- `get_db()` unchanged (connection in `flask.g`, dict rows, `PRAGMA foreign_keys = ON`).
- `close_db(_error)` **only closes the connection. It never commits.** Closing
  a `sqlite3` connection discards any uncommitted transaction, so a write that
  is not inside `with connection:` is never saved, whatever happens in the
  request.
  - *Why not "commit if no error, else roll back":* Flask passes the teardown
    function an error only when no error handler handled it. Section 7.3
    registers handlers for every exception, so teardown always receives
    `None` (verified with the project's Flask). Committing at teardown would
    therefore save partial writes after a 404 or a 500, which is defect D12.
- **Rule:** `with connection:` is the only commit point. Every route
  validates input and checks permissions *before* its first write. All
  statements of one logical change go inside one `with connection:` block, so
  they commit or roll back together. Reads need no block.
- A route uses more than one write block only where this document says so:
  the redeem route saves the wrong-attempt counter in its own block before
  `abort(404)` (Section 6.4), and the share route writes `recipient_email`
  after the email is sent (Section 6.2).
- Email is sent outside any transaction.
- Catch `sqlite3.IntegrityError` only where a constraint violation is an
  expected user error (duplicate email at signup or account edit, seat
  conflict, code collision during generation). Catch it **around** the
  `with connection:` block (which has already rolled back), then
  `abort(409, ...)` or, for a code collision, retry.
- `tests/test_database.py` checks this rule: inside an app context, run an
  `INSERT` through `get_db()` without `with connection:`, leave the context,
  and confirm a fresh connection does not see the row.

### 7.5 Configuration (`config.py`)

```
APPLICATION_ROOT = "/"
SUBSTITUTE_HANDOFF_ROOT = <repo root>
DATABASE_FILENAME = SUBSTITUTE_HANDOFF_ROOT / "var" / "substitute_handoff.sqlite3"
SESSION_LIFETIME_HOURS = 24
SESSION_COOKIE_SECURE = False
MAX_FAILED_CODE_ATTEMPTS = 5
FAILED_CODE_LOCK_MINUTES = 15
APP_BASE_URL   = os.environ.get("SUBSTITUTE_HANDOFF_BASE_URL", "http://localhost:8000")
MAIL_SUPPRESS  = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_SUPPRESS", "1") == "1"
MAIL_SERVER    = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_SERVER", "")
MAIL_PORT      = int(os.environ.get("SUBSTITUTE_HANDOFF_MAIL_PORT", "587"))
MAIL_USERNAME  = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_USERNAME", "")
MAIL_PASSWORD  = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_PASSWORD", "")
MAIL_SENDER    = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_SENDER", "")
```

All code reads settings through `substitute_handoff.app.config[...]`
(loaded by `app.config.from_object`), never by importing `config` directly,
so tests can override them on `app.config`.

Development and tests default to `MAIL_SUPPRESS = True`. Real delivery is
enabled by exporting `SUBSTITUTE_HANDOFF_MAIL_SUPPRESS=0` and the SMTP
variables (for example, a Gmail or university account with an app password,
port 587, STARTTLS). Credentials are never committed; do not add
`python-dotenv`.

### 7.6 Email (`mail.py`)

- `SENT_EMAILS = []` module-level list.
- `send_access_code_email(to_email, code, teacher_name, class_names, starts_at, ends_at)`
  builds a plain-text `email.message.EmailMessage` (Section 6.3 content).
  - If `app.config["MAIL_SUPPRESS"]`: append `{"to", "subject", "body"}` to `SENT_EMAILS`,
    log it with `app.logger.info`, and return.
  - Otherwise: `smtplib.SMTP(MAIL_SERVER, MAIL_PORT, timeout=10)`,
    `starttls()`, `login(MAIL_USERNAME, MAIL_PASSWORD)` if a username is set,
    `send_message(message)`. Let exceptions propagate to the caller.
- The share route calls it as `substitute_handoff.mail.send_access_code_email(...)`
  (module attribute, so tests can monkeypatch it), catches
  `(smtplib.SMTPException, OSError)`, logs it, and aborts with 502.
- Tests read and clear `mail.SENT_EMAILS`, and monkeypatch
  `send_access_code_email` to raise `smtplib.SMTPException` to test failures.

### 7.7 SPA routes (`views.py`)

Serve `static/index.html` for exactly these paths: `/`, `/login`, `/signup`,
`/request-account`, `/dashboard`, `/classes/<uuid:class_uuid>` (fixes D1).

---

## 8. Target API contract

### 8.1 Conventions

- Base path `/api/v1`. JSON request and response bodies.
- Errors: `{"message": str, "status_code": int}` (Section 7.3).
- Datetimes in requests and responses: ISO 8601 UTC with `Z`, for example
  `"2026-11-18T14:00:00Z"`. Request datetimes must include a timezone.
- Classes are identified in URLs by `class_uuid`. Lists include `class_id` only
  where the teacher frontend needs it to build a code request.
- Shares object everywhere: `{"lesson_plans": bool, "notes": bool, "roster": bool, "seating_chart": bool}`.

### 8.2 Endpoints

Legend: **T** teacher, **S** substitute, **A** admin. "Changed" marks a
contract change from today.

**Accounts** (`api/accounts.py`)

| Method & path | Who | Request | Response |
|---|---|---|---|
| `POST /accounts` | anyone | `{fullname, email, password}` (password ≥ 8) | 201 user; sets cookie. Changed: min length. |
| `POST /accounts/sessions` | anyone | `{email, password}` | 200 user; sets cookie. Wrong email or password → 403 (unchanged). |
| `DELETE /accounts/sessions` | anyone | — | 204; clears cookie |
| `GET /accounts/sessions/me` | logged in | — | 200 user, or **401** (changed from 403) |
| `PATCH /accounts/<user_id>` | self | `{fullname?, email?}` | 200 user |

User object: `{user_id, fullname, email, role, school_id, school_name}`.
Removed: `GET /accounts/<user_id>` (unused; duplicate of `/sessions/me`).

**Classes** (`api/classes.py`)

| Method & path | Who | Response / behavior |
|---|---|---|
| `GET /classes` | T, S, A | Role-specific list (below). |
| `POST /classes` | T | `{name, period?, room?}` → 201 `{class_id, class_uuid, name, period, room}` |
| `GET /classes/<uuid>` | owner T, S with active code | Class detail (below). Admins: 404 (changed). |
| `PATCH /classes/<uuid>` | owner T | `{name?, period?, room?}` → 200 class |
| `DELETE /classes/<uuid>` | owner T | 200 `{message}` |

Removed: `GET /classes/<int:class_id>` (changed; the frontend uses UUIDs).

`GET /classes` by role:

- Teacher: `{"classes": [{class_id, class_uuid, name, period, room, student_count}], "stats": {"lesson_plan_count", "active_access_code_count"}}`.
  `active_access_code_count` counts the teacher's codes with status `active`.
  Changed: the per-class `substitute_access` array is removed (the dashboard
  uses `GET /access-codes`), and the count no longer includes unused codes.
- Substitute: `{"classes": [{class_uuid, name, period, room, teacher_name, school_name, shared, access_ends_at, lesson_plan_count}]}`;
  `lesson_plan_count` is null when lesson plans are not shared. Only classes
  with an active code. Changed: replaces per-class detail fetches (D13).
- Admin (unchanged in substance): `{"classes": [{class_uuid, name, period, room, school_name, student_count}], "stats": {"lesson_plan_count": 0, "active_access_code_count": 0}}`
  for classes whose teacher belongs to the admin's school.

Class detail:

```json
{
  "class": {"class_uuid": "...", "name": "...", "period": 1, "room": "...",
            "teacher_name": "...", "school_name": "..."},
  "can_edit": true,
  "shared": {"lesson_plans": true, "notes": true, "roster": true, "seating_chart": true},
  "lesson_plans": [ {lesson_plan_id, title, content, lesson_date, created_at, updated_at} ],
  "notes": [ {note_id, title, content, created_at, updated_at} ],
  "students": [ {student_id, fullname} ],
  "seating_charts": [ {seating_chart_id, name, row_count, column_count,
                       "assignments": [ {student_id, student_name, row, column} ]} ]
}
```

A key whose category is not shared is **omitted** (not an empty list), so the
UI cannot confuse "not shared" with "empty". Changed: `permissions.can_edit`
becomes top-level `can_edit`; internal ids `class_id`, `teacher_id`,
`school_id` are no longer returned in `class`.

**Classroom content** (`api/classroom.py`) — owner teacher only; same paths and
bodies as today unless noted.

| Method & path | Request |
|---|---|
| `POST /classes/<uuid>/lesson-plans` | `{title, content, lesson_date}` → 201 `{lesson_plan}` |
| `PATCH /classes/<uuid>/lesson-plans/<id>` | any subset → 200 `{lesson_plan}` |
| `DELETE /classes/<uuid>/lesson-plans/<id>` | 200 `{message}` |
| `POST /classes/<uuid>/notes` | `{title, content}` → 201 `{note}` |
| `PATCH /classes/<uuid>/notes/<id>` | any subset → 200 `{note}` |
| `DELETE /classes/<uuid>/notes/<id>` | 200 `{message}` |
| `POST /classes/<uuid>/students` | `{fullname}` → 201 `{student}`. Changed: `{student_id}` (enroll existing) removed. |
| `PATCH /classes/<uuid>/students/<student_id>` | `{fullname}` → 200 `{student}` (affects this class only) |
| `DELETE /classes/<uuid>/students/<student_id>` | 200 `{message}` (seats removed by cascade) |
| `POST /classes/<uuid>/seating-charts` | `{name, row_count, column_count, assignments?}` → 201 |
| `PATCH /classes/<uuid>/seating-charts/<id>` | any subset; `assignments` replaces all seats → 200 |
| `DELETE /classes/<uuid>/seating-charts/<id>` | 200 |

These replace the generic `/<resource>` route with explicit routes. Seating
`assignments` items stay `{student_id, row, column}` with today's validation.

**Access codes** (`api/access_codes.py`)

| Method & path | Who | Request / response |
|---|---|---|
| `POST /access-codes` | T | `{class_ids, starts_at, ends_at, shared}` → 201 access code (with `code`). **Changed**: adds `shared`; response shape. |
| `GET /access-codes` | T, S | T: codes they generated, newest first, with `code`. S: codes they redeemed, without `code`. A: 403. **Changed**: replaces `GET /access-codes/mine`. |
| `POST /access-codes/<id>/share` | generating T | `{email}` → 200 access code with `recipient_email` set. 409 if not unused, or if it was redeemed or revoked while the email was being sent; 502 if sending fails (no change). **New.** |
| `POST /access-codes/<id>/revoke` | generating T | 200 access code. **New.** |
| `POST /access-codes/redeem` | S | `{code}` → 200 access code (without `code`). **Changed**: recipient-email check and wrong-code limit (Section 6.2). |

Other teachers get 404 for `share`/`revoke` on codes they did not generate.

Access-code object (teacher view):

```json
{
  "access_code_id": 12,
  "code": "K7QMX-3HTRP",
  "classes": [{"class_id": 1, "class_uuid": "...", "name": "...", "period": 1, "room": "..."}],
  "starts_at": "2026-11-18T13:00:00Z",
  "ends_at": "2026-11-18T21:00:00Z",
  "shared": {"lesson_plans": true, "notes": true, "roster": false, "seating_chart": false},
  "recipient_email": "taylor.brooks@example.com",
  "substitute_name": "Taylor Brooks",
  "status": "active",
  "created_at": "...",
  "redeemed_at": "...",
  "revoked_at": null
}
```

The substitute view omits `code`, `class_id` inside `classes`, and
`recipient_email`, and adds `teacher_name`. `substitute_name` is null until
redeemed.

Validation for `POST /access-codes`: `class_ids` a non-empty list of positive
ints, de-duplicated, all owned by the teacher (else 403 "You do not own every
selected class."); `starts_at < ends_at`; `ends_at` in the future; `shared` an
object with exactly the four boolean keys and at least one True;
`seating_chart` True requires `roster` True (400).

---

## 9. Target frontend structure

Keep the current visual design. Restructure for reuse and size; no new packages.

```
substitute_handoff/js/
  main.jsx, app.jsx           routes (unchanged paths)
  api.js                      apiRequest(path, {method, body}) → parsed JSON;
                              throws Error(message) on failure (a generic message
                              if the error body is not JSON); on 401 redirects
                              to /login (failed login is 403, so the login page
                              shows its error instead)
  dates.js                    formatDate(), formatDateTime(), toApiDateTime(localInputValue)
  components/
    SiteHeader.jsx, AccountOptions.jsx   (remove the dead /contact link, D17)
    DashboardLayout.jsx       shared sidebar + header + logout for all three dashboards
    CopyButton.jsx            Copy icon button using navigator.clipboard; shows "Copied"
  pages/
    LandingPage.jsx, LoginPage.jsx, SubstituteSignup.jsx, RequestAccessPage.jsx
    DashboardRouter.jsx
    TeacherDashboard.jsx      class list + create-class form + SubstituteAccessPanel
    SubstituteAccessPanel.jsx teacher: generate form, generated code with Copy
                              and Share, list of codes (Copy, Share, Revoke)
    SubstituteDashboard.jsx   redeem form + access list + class cards
    AdminDashboard.jsx        unchanged content (account info, placeholders), uses DashboardLayout
    ClassroomPage.jsx         loads detail, tabs, item editor, delete confirmation
    SeatingChartEditor.jsx    moved out of ClassroomPage (largest sub-part)
```

Target sizes: no file over ~400 lines; no component with more than ~10
`useState` hooks. Split further only if a file exceeds that.

Teacher "Substitute access" panel (`SubstituteAccessPanel.jsx`):

- **Generate form:** class checkboxes; four share checkboxes (Lesson plans,
  Classroom notes, Student roster, Seating chart — seating disabled unless
  roster is checked; at least one required); start and expiration
  `datetime-local` inputs; **Generate code** button.
- **Result:** the new code in large text with a `CopyButton`, the window and
  shared categories, and a **Share** button.
- **Share:** reveals an email input and **Send**. On success: "Code sent to
  <email>." On 502: show the server message and keep the input filled so the
  teacher can press Send again.
- **Code list:** each row shows code + `CopyButton`, classes, shared
  categories, window, status, "Sent to <recipient_email>" if set, substitute
  name if redeemed; **Share** for `unused` codes; **Revoke** unless revoked or
  expired.

Other behavior changes:

- Teacher sidebar: remove dead links (D16) or point them at real sections.
- Students tab: remove the "Enroll an existing student ID" option.
- Substitute dashboard: one `GET /classes` and one `GET /access-codes` call
  (D13); show 429 and other redemption errors as returned.
- Classroom page: show only tabs whose category key is present; show a short
  "Not shared by the teacher" note for the others.
- Admin dashboard: content unchanged; only adopts `DashboardLayout`.
- CSS: add `static/css/dashboard.css` for the shared layout and `:root` color
  variables in `global.css`; delete duplicated rules from the three role
  stylesheets.
- Add `data-cy` attributes to elements used by Cypress tests.

---

## 10. Testing strategy

### 10.1 Backend (pytest) — required

`tests/conftest.py` (built in two steps: Phase 0 adds the first two items
against the current schema; Phase 3 adds the mail lines and
`insert_access_code`):

- Fixture `client`: create a database file under pytest's `tmp_path`, run
  `sql/schema.sql` and `sql/data.sql` with `executescript`, set
  `substitute_handoff.app.config["DATABASE_FILENAME"]` to it (use
  `monkeypatch.setitem` so it is restored), `app.config["TESTING"] = True`,
  and yield `app.test_client()`. From Phase 3: also set
  `app.config["MAIL_SUPPRESS"] = True` and clear
  `substitute_handoff.mail.SENT_EMAILS`.
- Helper `login(client, email)` posting `password123`.
- Helper `insert_access_code(...)` (Phase 3) that inserts an `access_codes`
  row (and its classes) directly with chosen window, shares,
  `recipient_email`, `redeemed_by`, and `revoked_at`, inside
  `with connection:`. Build times with `db_time(±timedelta)` instead of
  mocking time.
- Session-expiry tests set `sessions.created_at` to 25 hours ago with SQL;
  wrong-code-limit tests set `last_failed_code_attempt_at` to 16 minutes ago.

| File | Must cover |
|---|---|
| `tests/test_database.py` | Schema and seed load; foreign keys on; each CHECK in Section 5.3 rejects one invalid row; deleting a student deletes their seats; deleting a teacher who owns classes fails; deleting a substitute deletes their redeemed codes; a write made without `with connection:` is not saved after the app context ends (Section 7.4). |
| `tests/test_accounts.py` | Signup (201, role substitute, Werkzeug hash stored, password < 8 rejected, duplicate email 409 case-insensitive); login/logout; wrong password 403; `/sessions/me` 401 when logged out; session older than 24 h rejected and deleted; edit own account only. |
| `tests/test_permissions.py` | **Matrix** for `GET /classes/<uuid>` and each write route: owner teacher, other teacher (same and other school), admin, substitute with active / unused / scheduled (redeemed early) / expired / revoked code, substitute without code, anonymous. Substitute sees only shared categories, and the union across two codes. Admin `GET /classes` lists only own-school classes with no roster names; admin `GET /access-codes` → 403. Section 6.5 role invariants: substitute and admin `POST /classes` → 403; teacher and admin `POST /access-codes/redeem` → 403. |
| `tests/test_classes.py` | Create/update/delete; identical validation limits on create and update; unknown fields rejected; JSON errors for unknown API path and malformed UUID. |
| `tests/test_classroom.py` | Lesson plan and note CRUD and validation; students: add, rename (affects only that class), delete (seats removed); seating: existing validation rules (duplicate seat, duplicate student, out of bounds, student from another class, > 1000 seats, shrinking over occupied seats); other teacher gets 404 everywhere. |
| `tests/test_access_codes.py` | Generate: code format `XXXXX-XXXXX` from the allowed alphabet; returned to the teacher; ownership check; share validation incl. seating-requires-roster; several codes for the same classes allowed. List: teacher sees codes with `code`; substitute sees redeemed codes without `code`. Share: email captured in `SENT_EMAILS` containing the code; `recipient_email` set; share again to another address replaces it; share of redeemed/revoked/expired code → 409; send failure (monkeypatched) → 502 and `recipient_email` unchanged; code redeemed during the send (monkeypatched sender redeems it with SQL) → 409 and `recipient_email` unchanged; other teacher → 404. Redeem: code without recipient redeemable by any substitute; code with recipient redeemable by matching email in any case; other substitute → 404; input normalization (lowercase, spaces, missing hyphen); teacher → 403; already used → 409; revoked/expired → 403; redeemed before `starts_at` gives no access until `starts_at`; 5 wrong codes → 429 on the 6th attempt, even with a valid code; lock clears 15 minutes after the last wrong code; a gap of 15 minutes or more restarts the count at 1; revoked/expired/used codes are not counted; success resets the counter. Revoke by generator; by other teacher → 404. Status values. |
| `tests/test_views.py` | Each SPA path, including `/classes/<uuid>`, returns 200 HTML. |

### 10.2 Frontend (Cypress) — required, small

Setup (fixes D22):

- In `cypress.config.js`, `seedDb` runs `bin/substitute_handoff_db reset`
  (not `bin/chat485db`). Leave the rest of the file unchanged.
- Add `tests/cypress/support/e2e.js`. It may be empty; if `@cypress/grep`
  requires registration in the support file, do it there following that
  package's README.
- Every test calls `cy.task("seedDb")` in `beforeEach`, so tests never depend
  on each other.

Tests in `tests/cypress/e2e/` (two tests; each creates its own class, because
seed code (a) already gives Taylor access to Jordan's classes 1–3):

1. `classroom.cy.js`: Jordan logs in, creates a class, adds a lesson plan,
   reloads the classroom page (D1), and sees the plan.
2. `access_code.cy.js`, one test: Jordan logs in, creates a class, adds a
   lesson plan, generates a code for that class with only lesson plans
   shared, reads the code from the page, and logs out. Taylor logs in,
   redeems the code, opens the class, and sees the Lesson Plans tab but not
   Students or Seating, then logs out. Jordan logs in and revokes the code.
   Taylor logs in again; the class is no longer on Taylor's dashboard.

Email sending is covered by pytest, not Cypress.

### 10.3 Static checks

`bin/substitute_handoff_test` runs, in order: `npx eslint`, `npx prettier --check`,
`ruff check`, `ruff format --check`, `pytest -v tests`,
`./bin/substitute_handoff_db reset` (the run script refuses to start without a
database), `npx webpack` (so the bundle exists before the server starts), then
Cypress via `start-server-and-test` with `./bin/substitute_handoff_run`. All must pass at the end of every phase that touches
the relevant code. Fix ruff findings instead of adding ignores (magic numbers
become constants in `api/common.py` or `config.py`).

---

## 11. Implementation phases

General rules for every phase:

- Work on branch `refactor/architecture` created from `main`. Never commit to `main`.
- One commit per task with a clear message. Run the phase's verification
  before moving on.
- Do not change behavior that this document does not list.
- At the end of each phase the app must start (`bin/substitute_handoff_run`)
  and the listed tests must pass.
- If a task shows that this proposal is wrong or incomplete, stop and record
  the issue for the team rather than improvising a different design.

### Phase 0 — Safety net and tooling

1. `git switch -c refactor/architecture`.
2. Back up the current database:
   `cp var/substitute_handoff.sqlite3 var/backup-before-refactor.sqlite3`
   (`var/` is gitignored; the backup is local only).
3. Add `docs/` to `.gitignore` so the planning PDFs are never committed.
4. Fix `bin/substitute_handoff_run`'s hint to `./bin/substitute_handoff_db create`;
   rewrite `bin/substitute_handoff_test` to run the steps in Section 10.3 (D8).
   Cypress itself is fixed in Phase 5 (D22); until then it is expected to fail.
5. Delete the stale `chat485.egg-info/` directory; run `pip install -e .`
   inside `env/` so the editable install points at this repository (D9).
6. Remove unused dependencies:
   - npm: `npm uninstall github-markdown-css react-intersection-observer react-markdown rehype-highlight remark-gfm`.
   - `pyproject.toml`: runtime dependencies become `["Flask"]`; add
     `[project.optional-dependencies] dev = ["pytest", "ruff"]`. Remove
     `arrow`, `bs4`, `pdbp`, `pytest-mock`, `python-dotenv`, `requests`.
     Regenerate `requirements.txt` with Flask and its dependencies plus pytest
     and ruff (pinned); update `bin/substitute_handoff_install` if needed.
7. Create `tests/conftest.py` against the **current** schema with only the
   `client` fixture (database and `TESTING` parts) and the `login` helper. The
   mail settings, `SENT_EMAILS` clearing, and `insert_access_code` are added
   in Phase 3, when `mail.py` and the new schema exist (Section 10.1).

Verification: `bin/substitute_handoff_install` succeeds in a fresh clone;
`npx webpack` builds the bundle; `pytest` runs; the app starts and login works;
`git status` does not list `docs/`.

Acceptance: D8 and D9 fixed; no unused dependency remains; branch exists.

### Phase 1 — Characterization tests

1. Write tests for the ✔ behaviors in Section 4.1 whose contracts stay the
   same: class create/update/delete, lesson plans, notes, adding/renaming/
   removing a new student, seating chart create/update/delete and validation,
   signup/login/logout. Assert status codes and response fields this proposal
   keeps.
2. Do not test behaviors this proposal changes (error shape, 401 vs 403,
   admin detail access, access codes, enrolling existing students).

Verification and acceptance: all new tests pass against the current code;
at least one test per preserved behavior.

### Phase 2 — Backend foundation (current schema)

1. Add `api/common.py` (validation, limits, JSON error handlers, datetime
   helpers); use `clean_class_fields` for both class create and update (D15, D18).
2. Change `model.py` `close_db` to close without committing, and make sure
   every existing write is inside `with connection:` (Section 7.4, D12).
3. Replace `views/` with `views.py` (Section 7.7, D1).
4. Create `api/auth.py` helpers and `api/accounts.py` routes: Werkzeug hashing,
   24-hour sessions, `secrets.token_urlsafe` session ids, password minimum,
   `/sessions/me` returns 401 (D4, D5, D10). Update `sql/data.sql` password
   hashes to the Werkzeug format.
5. Restructure `api/classroom.py` into explicit routes (remove the generic
   `/<resource>` route and `GET /classes/<int:class_id>`); convert all routes to
   `abort()` style and `with connection:` writes. Move the existing access logic
   into `api/auth.py` as the only copy (D11, partial).
6. Minimal frontend updates for changed contracts (401 handling; the substitute
   dashboard stops using the numeric class route).
7. Update Phase 1 tests whose expectations changed by design (error shape).
   Add `tests/test_views.py` and create/update validation-parity tests.

Verification: full pytest green; ruff clean; manual smoke test of every page.

Acceptance: D1, D4, D5, D10, D12, D15, D18 fixed; no route builds an error
response by hand; the access query exists once.

### Phase 3 — Database redesign, access codes, sharing

1. Replace `sql/schema.sql` with Section 5.3. Rewrite `sql/data.sql` per
   Section 5.4. Run `bin/substitute_handoff_db reset`.
2. Implement the permission functions in `api/auth.py` (Section 7.2) against
   the new schema. Remove every reference to `class_members`,
   `class_enrollments`, `substitute_assignments`, `assignment_classes`,
   `classes.school_id`, and `students.school_id`.
3. Update roster and seating code in `api/classroom.py` for per-class students;
   remove the enroll-existing path and the manual seat cleanup (D7).
4. Implement `mail.py` and the mail and code-limit settings in `config.py`.
5. Rewrite `api/access_codes.py` per Sections 6.2–6.4 and 8.2: generate, list,
   share, revoke, redeem (D2, D3, D14, D21).
6. Implement role-specific `GET /classes` and the class detail shape with
   `shared` and omitted categories; admins get 404 on detail (D6, D13).
7. Minimal frontend wiring so the app works end to end: the generate form
   sends `shared` (all four checked by default, editable) and shows the code;
   classroom page tolerates missing categories; substitute dashboard uses the
   new list; teacher dashboard lists codes from `GET /access-codes`; remove the
   enroll-existing option.
8. Add the Phase 3 parts of `tests/conftest.py` (Section 10.1). Write
   `tests/test_database.py`, `tests/test_permissions.py`,
   `tests/test_access_codes.py`, and update `tests/test_classroom.py`.

Verification: pytest green including the permission matrix. Manual flow: Jordan
generates a code with lesson plans only → copies it → Taylor redeems → sees
only lesson plans; Jordan shares another code to Taylor's email → the email
appears in the Flask log → Alex cannot redeem it, Taylor can; Jordan revokes →
Taylor loses access. With `SUBSTITUTE_HANDOFF_MAIL_SUPPRESS=0` and an
unreachable `MAIL_SERVER`, Share returns the 502 message and nothing changes;
after fixing the settings, pressing Send again delivers it.

Acceptance: D2, D3, D6, D7, D11, D13, D14, D19, D20, D21 fixed; the schema
matches Section 5.3 exactly; no old table or column remains.

### Phase 4 — Frontend foundation

1. Add `api.js` and `dates.js`; replace every direct `fetch` and every local
   date formatter.
2. Add `DashboardLayout.jsx`; use it in all three dashboards; remove the three
   copies of logout; fix the teacher sidebar links (D16).
3. Remove the `/contact` link (D17).

Verification: ESLint/Prettier clean; every page works manually;
`grep -rn "fetch(" substitute_handoff/js` matches only `api.js`.

Acceptance: one API helper, one date helper, one dashboard layout.

### Phase 5 — Frontend features and decomposition

1. Build `CopyButton.jsx` and `SubstituteAccessPanel.jsx` (Section 9) and use
   the panel in `TeacherDashboard.jsx`.
2. Move `SeatingChartEditor` out of `ClassroomPage.jsx`; drive classroom tabs
   from `shared`.
3. Bring every file within the size targets in Section 9.
4. CSS consolidation (Section 9).
5. Fix the Cypress setup (`seedDb` path, support file; D22), add `data-cy`
   attributes, and write the two Cypress tests (Section 10.2).

Verification: `bin/substitute_handoff_test` passes end to end.

Acceptance: all goals in Section 2.1 met; D1–D22 closed; every ✔ behavior in
Section 4.1 still works.

### Phase 6 — Documentation

Add `README.md`: setup, database reset, run, test, seed accounts, how to enable
real email (Section 7.5), and a short architecture overview pointing to this
proposal.

Acceptance: a new teammate can install, reset the database, run, and test the
app using only the README.

---

## 12. Database change safety and rollback

- There is **no production data**. The database is always rebuilt from
  `sql/schema.sql` + `sql/data.sql` with `bin/substitute_handoff_db reset`.
  Therefore no `ALTER TABLE` migrations and no migration tool are used.
- Phase 0 backs up `var/substitute_handoff.sqlite3` before any change.
- Schema and seed changes are committed together, in the same commit as the
  code that depends on them, so every commit is internally consistent.
- `tests/test_database.py` loads the schema and seed data into a fresh
  database on every run, so a broken schema fails tests immediately.
- **Rollback of a phase:** `git revert <commits>` (or `git reset --hard <last good commit>`
  on the branch only), then `bin/substitute_handoff_db reset`. To recover the
  exact pre-refactor database: check out `main`, then
  `cp var/backup-before-refactor.sqlite3 var/substitute_handoff.sqlite3`.
- `main` is untouched until the team reviews and merges the branch.
- If the team later deploys for user testing with data that must survive,
  introduce numbered SQL migration files at that time; this is out of scope now.

---

## 13. Final decisions and documented assumptions

All design decisions are final. The implementer should not reopen them.

| Topic | Decision |
|---|---|
| Access-code workflow | Teacher generates a code for selected classes, categories, and window; sees it with Copy; may Share it by email. Substitute logs in and enters it. (§6.2) |
| Code visibility | Teachers can always see and copy their codes. Substitutes never receive the code string from the API. |
| Email binding | `recipient_email` is set only after a successful Share; then only that account (case-insensitive) can redeem. Copied-only codes can be redeemed by any logged-in substitute who has them. |
| Email failures | Share returns 502 and changes nothing; the teacher presses Send again. No delivery-state column, no extra table, no duplicate codes. |
| Multiple codes | Unlimited codes per teacher, including several for the same substitute. |
| Email verification | None. Simple email-and-password registration is accepted, with the limitation described in §6.3. |
| Protections | `secrets`-generated codes, single use, expiration, revocation, login required, per-account lock after 5 consecutive wrong codes (§6.4). |
| Transactions | `with connection:` is the only commit point; `close_db()` closes without committing (§7.4). |
| Lesson plans | When shared, all of the class's plans are visible, only during the window. |
| Early redemption | Allowed; access never begins before `starts_at`. |
| Sessions | 24 hours. |
| Roster | Students belong to one class; teachers create, rename, and delete them freely. |
| School of a class | Derived from the teacher; teacher transfers out of scope (§5.2, decision 5). |
| Administrators | Minimal: account info, existing placeholders, read-only class directory. No class detail, no access codes. |
| Email delivery | Captured/logged in development and tests; real SMTP via environment variables. |
| Planning PDFs | Never committed; `docs/` is added to `.gitignore`. This proposal is self-contained. |

Assumptions made to resolve minor details:

- Code format `XXXXX-XXXXX` (10 characters, unambiguous alphabet). Today's
  `SUB-` + 24 hex format is replaced because codes are now typed or pasted from
  email and the wrong-code limit makes shorter codes safe.
- Sharing an unused code to a new address replaces the previous recipient; the
  previous recipient can then no longer redeem it.
- Copied-only codes have no recipient check, matching "if an invitation is
  associated with a recipient email, check that it matches."
- The wrong-code limit counts only unknown codes and recipient mismatches, not
  revoked, expired, or already-used codes (those are not guesses).
- The substitute's list shows redeemed codes only; unused codes addressed to
  them are not listed (they enter the code from the email).
- Revocation does not notify the substitute by email.
- If a code is redeemed or revoked while its share email is being sent, the
  email has already gone out but `recipient_email` is not written and Share
  returns 409. The email is harmless: the code is already used or revoked.
- Login failures stay 403 (today's behavior); 401 means only "not logged in".

---

## 14. Alternatives considered and rejected

| Alternative | Why rejected |
|---|---|
| Keep `class_members` and copy the window into it on redemption | Two sources of truth; every check had to compare both (D11). Computing access from `access_codes` is one JOIN. |
| Separate assignments, invitations, and codes | Several concepts where the workflow needs one. A code is the whole grant. |
| `access_code_shares(access_code_id, category)` table | More joins and no simple way to enforce "seating requires roster". Four boolean columns are clearer for a fixed, small set. |
| Per-class share choices within one code | More complex form and schema. Teachers can generate separate codes. |
| Separate email-delivery table or status column | The only fact needed is "who was this successfully sent to", which `recipient_email` records. A failure needs no stored state because the teacher simply retries. |
| One open code per teacher and substitute | Prevents legitimate cases (different classes, permissions, or weeks for the same substitute). |
| Email verification, confirmation links, account activation | Out of scope by decision; adds tokens, endpoints, pages, and emails. |
| Hiding codes from teachers | Prevents the Copy workflow the teachers need. |
| A separate table of redemption attempts | Two columns on `users` implement a basic per-account limit with no joins. |
| School-level `students` plus `class_enrollments` (today's model) | Needed only for cross-class student identity, which no feature uses; it caused D7 and adds an enrollment table, an extra authorization rule, and manual seat cleanup. |
| Keep `classes.school_id` | Duplicates the teacher's school and can disagree with it. |
| `school_memberships(user, school, role)` | Supports multi-school staff, which is out of scope. |
| Hashing access codes | Teachers must be able to view and copy codes later. |
| ORM (SQLAlchemy) or migration tool (Alembic) | New dependencies and concepts; raw SQL with `sqlite3` is sufficient and familiar from EECS 485. |
| App factory + blueprints | The only benefit here is test configuration, which `app.config["DATABASE_FILENAME"]` already provides. Keeping the EECS 485 global `app` pattern is simpler. |
| Service / repository layers; one file per resource | Would wrap one-query functions in extra modules. Eleven cohesive modules with shared helpers are enough. |
| Custom route decorators (`@login_required`) | Hides control flow; `user = require_login()` at the top of each route is clearer and as short. |
| CSRF tokens | `SameSite=Lax` cookies are not sent with cross-site POST/PATCH/DELETE, which protects every state-changing route, including bodyless ones; JSON-only bodies add a second barrier where a body exists. Revisit before any real deployment. |
| `close_db()` commits when the request had no error | Flask's error handlers make teardown's error argument always `None`, so this would commit partial writes after 404s and 500s. Closing without committing is simpler and always correct. |
| Triggers for `updated_at` or cross-table rules | Hidden behavior; the app sets `updated_at` in the one UPDATE that changes a row, and cross-table rules live in single tested functions. |
| Background email queue or third-party email library | Unnecessary at this scale; synchronous `smtplib` with a 10-second timeout, outside any transaction, is enough. |
| React context / state library | `DashboardRouter` already fetches the user once and passes it down. |

---

## 15. Glossary

- **Access code**: an `access_codes` row generated by a teacher for chosen
  classes, a time window, and chosen sharing categories. Its 10-character code
  is shown to the teacher (with Copy) and may be emailed with Share. A logged-in
  substitute redeems it once.
- **Recipient email**: the address a code was successfully emailed to. When
  set, only the account with that email can redeem the code.
- **Unused code**: not redeemed, not revoked, and `ends_at` in the future.
- **Active code**: redeemed, not revoked, and now within `[starts_at, ends_at)`.
- **Shares / shared categories**: the four booleans (lesson plans, notes,
  roster, seating chart) chosen by the teacher.
- **Owner**: the teacher referenced by `classes.teacher_id`.
- **Goldfish session**: a fresh implementation session that has only this
  document and the repository.
