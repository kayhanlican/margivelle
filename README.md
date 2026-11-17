# Substitute Handoff

Substitute Handoff helps teachers prepare classroom information and share it with
substitute teachers for a limited time. Teachers manage classes, lesson plans,
classroom notes, student rosters, and seating charts. Substitutes redeem a code to
read the selected classrooms during the teacher's chosen access window.

## Run locally

### Prerequisites

- Python 3.12 or newer, with `venv` and `pip`
- Node.js 24 or newer and npm
- The `sqlite3` command-line tool
- Bash for the scripts in `bin/`

Run the following commands from the repository root.

### 1. Install dependencies

```bash
./bin/substitute_handoff_install
source env/bin/activate
```

The installer creates `env/`, installs the Python dependencies and the application
in editable mode, and installs JavaScript dependencies from `package-lock.json`.
Activate the environment again whenever you open a new terminal.

The equivalent manual setup is:

```bash
python3 -m venv env
source env/bin/activate
python -m pip install -r requirements.txt
python -m pip install -e .
npm ci
```

### 2. Create the demo database

```bash
./bin/substitute_handoff_db create
```

This loads `sql/schema.sql` and `sql/data.sql` into
`var/substitute_handoff.sqlite3`. The seed data includes a school, four accounts,
six classes, students, classroom materials, seating charts, and access codes.
If the database already exists, skip this step to keep its contents.

To replace the database with a fresh copy of the demo data:

```bash
./bin/substitute_handoff_db reset
```

**Reset deletes all existing local database contents.**

### 3. Start the application

```bash
source env/bin/activate
./bin/substitute_handoff_run
```

Open **http://localhost:8000**. The script runs Webpack in watch mode and the
Flask development server with debug mode enabled. JavaScript changes rebuild the
bundle, and Python changes reload the server. Stop the processes with `Ctrl+C`.
This is a development server; the script binds to `0.0.0.0`.

Alternatively, run these commands in separate terminals from the repository root:

```bash
# Terminal 1: compile the frontend and watch for changes
npx webpack --watch
```

```bash
# Terminal 2: serve the application
source env/bin/activate
flask --app substitute_handoff --debug run --host 127.0.0.1 --port 8000
```

There is no separate frontend server or API proxy. Flask serves both the React
application and its JSON API on port 8000. No `.env` file or external service is
required by the current implementation.

### Demo accounts

All seeded accounts use the password **`password123`**.

| Role | Name | Email |
| --- | --- | --- |
| Teacher | Jordan Lee | `jordan.lee@example.com` |
| Administrator | Morgan Chen | `morgan.chen@example.com` |
| Substitute | Taylor Brooks | `taylor.brooks@example.com` |
| Substitute | Alex Rivera | `alex.rivera@example.com` |

To try the main workflow:

1. Sign in as Jordan and open a classroom from the dashboard.
2. Add or edit classroom materials, students, or seating charts.
3. Generate an access code for one or more classes with a window that includes
   the current time, then copy the code.
4. Log out and sign in as Taylor or Alex, then redeem the code on the substitute
   dashboard. The selected classes become readable during that window.

The seed data also includes `SUB-DEMO-2026` (November 9, 2026 at 8 AM through
November 13 at 4 PM, America/New_York) and `SUB-ALL-2026` (the 2026 calendar year
in America/New_York). Each code can be redeemed by only one substitute. If a
demo code is expired or already redeemed, generate a new one as the teacher.

## Implementation

```text
Browser: React + React Router
        | same-origin fetch requests to /api/v1/...
        v
Flask: authentication, validation, permissions, JSON endpoints
        | parameterized SQL through Python sqlite3
        v
SQLite: var/substitute_handoff.sqlite3
```

### Frontend

`substitute_handoff/js/main.jsx` mounts React, and `js/app.jsx` defines browser
routes for the landing page, login, substitute signup, teacher account requests,
the dashboard, and `/classes/:classUuid`.

`DashboardRouter.jsx` fetches the current session and selects the teacher,
substitute, or administrator dashboard. `ClassroomPage.jsx` displays classroom
details and provides editing controls when the API returns `permissions.can_edit`.
The backend independently checks permissions on requests.

Webpack and Babel compile JSX into `substitute_handoff/static/js/bundle.js`.
Flask serves `static/index.html`, which loads this bundle and the CSS stylesheets.

### Backend and authentication

`substitute_handoff/__init__.py` creates a shared Flask application, loads
`config.py`, and imports the modules that register routes. API modules contain
request validation, business rules, and SQL directly; there is no ORM or separate
service layer.

Login and signup create a UUID session record in the `sessions` table and set a
`session_id` cookie with `HttpOnly` and `SameSite=Lax`. Protected endpoints resolve
that cookie through `api/helpers.py`. Passwords are stored as salted SHA-512
hashes, and logout deletes the session and cookie. Public signup creates only
substitute accounts; teacher and administrator accounts are included in the seed
data.

### Roles and temporary access

- **Teachers** create and delete their own classes and edit their classroom
  details, lesson plans, notes, rosters, and seating charts.
- **Substitutes** have read access to classrooms granted by redeemed access codes,
  limited to the configured start and end times.
- **Administrators** can read classrooms belonging to their school through the API.
  Their dashboard management features are not fully connected yet.

An access code belongs to a teacher and can cover multiple teacher-owned classes.
Redemption creates `class_members` records for the substitute and marks the code
as redeemed. Creation and redemption use database transactions. Classroom access
checks both the membership and code for time validity and revocation. Timestamps
for access windows are stored in UTC; creation requires timezone-aware input.
Future access windows can be redeemed before they start, but do not grant early
classroom access.

### Data model

The commented [schema](sql/schema.sql) is the main reference for the database
design. Key table groups are:

| Tables | Purpose |
| --- | --- |
| `users`, `sessions`, `schools` | Accounts, login sessions, and school affiliation |
| `classes`, `class_members` | Class ownership and classroom access grants |
| `access_codes`, `access_code_classes` | Time-limited codes and the classes each code covers |
| `students`, `class_enrollments` | School students and class rosters |
| `lesson_plans`, `classroom_notes` | Teacher-authored classroom materials |
| `seating_charts`, `seating_assignments` | Grid dimensions and student seat positions |
| `substitute_assignments`, `assignment_classes` | Scheduled coverage records; no scheduling API is currently implemented |

Classes have internal integer IDs and public UUIDs used in classroom URLs.
Foreign keys, uniqueness constraints, and checks enforce relationships and valid
access windows. `model.py` opens one SQLite connection per request, enables foreign
keys, returns rows as dictionaries, and commits/closes the connection at teardown.
There is no migration framework; the database script recreates the schema.

### API map

| Module | Main endpoints and responsibilities |
| --- | --- |
| [`api/auth.py`](substitute_handoff/api/auth.py) | `/api/v1/accounts`, `/accounts/<user_id>`, `/accounts/sessions`, and `/accounts/sessions/me` for signup, account details/edits, login, logout, and current user |
| [`api/classes.py`](substitute_handoff/api/classes.py) | `/api/v1/classes` for accessible class lists, dashboard statistics, and class creation; `/classes/<uuid>` for deletion |
| [`api/access_codes.py`](substitute_handoff/api/access_codes.py) | `/api/v1/access-codes`, `/access-codes/redeem`, and `/access-codes/mine` for code creation, redemption, and a substitute's redeemed grants |
| [`api/classroom.py`](substitute_handoff/api/classroom.py) | `/api/v1/classes/<uuid>` for classroom details/updates, with nested `lesson-plans`, `notes`, `students`, and `seating-charts` resources |

All abbreviated endpoints in this table share the `/api/v1` prefix. Classroom
details also support a numeric class ID for compatibility.

## Repository layout

```text
bin/                         Install, database, run, and check scripts
sql/schema.sql               Database schema and design comments
sql/data.sql                 Demo fixtures and accounts
substitute_handoff/
  __init__.py                Flask application initialization
  config.py                  Database path and application settings
  model.py                   SQLite connection lifecycle
  api/                       JSON endpoints and authorization
  views/index.py             Routes that serve the React app shell
  js/components/             Shared React UI
  js/pages/                  Dashboards, authentication, and classroom UI
  static/                    HTML shell, CSS, images, and generated JS
webpack.config.js            Frontend build configuration
pyproject.toml               Python package and Ruff configuration
package.json                 JavaScript dependencies and Node requirement
```

## Development checks

With the Python environment active and dependencies installed:

```bash
npx webpack
npx eslint substitute_handoff/js
npx prettier --check substitute_handoff/js
ruff check substitute_handoff
ruff format --check substitute_handoff
```

These commands build the frontend and check formatting/lint rules. The Python
test suite covers validation, authentication, classroom permissions and data,
seating charts, and temporary access codes using an isolated database per test:

```bash
env/bin/python -m pytest -q --tb=short
```

Exploratory bug probes intentionally remain failing when issues reproduce. See
[tests/README.md](tests/README.md) for coverage, reproduced failures, and commands
to run the baseline or probes separately. No application bugs were fixed when
adding this suite.

The full suite also uses installed Node dependencies for React markup and Cypress
task checks. For Python-only checks, use
`env/bin/python -m pytest -m 'not frontend and not infrastructure' -q`.

Run the isolated Cypress browser suite separately:

```bash
node tests/cypress/run.mjs
```

It builds temporary frontend assets, starts a separate Flask server on an
available loopback port, and uses a guarded disposable database. See
[the browser test guide](tests/cypress/README.md) and
[workflow coverage](tests/cypress/COVERAGE.md) for results and remaining work.

The original `bin/substitute_handoff_test` script still references nonexistent
`bin/substitute_handoffrun`, and the original Cypress database task references
`bin/chat485db`. These recorded infrastructure bugs remain unchanged; use the
isolated browser launcher above.

## Current limitations and troubleshooting

- **Teacher account requests:** `/request-account` displays a form, but submission
  is not connected to the backend.
- **Admin management and scheduling:** The administrator dashboard largely
  contains placeholders. Scheduling tables exist, but scheduling endpoints are
  not implemented. Revocation fields are checked by authorization, but there is
  no access-code revocation endpoint yet.
- **Refreshing a classroom URL returns 404:** React defines `/classes/:classUuid`,
  but Flask does not currently serve the app shell at that path. Open
  `/dashboard` and navigate to the classroom within the app.
- **Database missing:** Run `./bin/substitute_handoff_db create`. The run script's
  error message suggests an older filename without the underscore; use the
  command documented here.
- **Page stays on “Loading ...”:** Check that Webpack finished successfully and
  `/static/js/bundle.js` is available. Run `npx webpack` to rebuild it.
- **Substitute sees no classes:** Redeem an unused code and check that its access
  window includes the current time. Demo codes have fixed dates.
- **Port 8000 is occupied:** Use the separate-terminal workflow with another
  Flask port, such as `--port 8001`, and open that port in the browser.

This README describes the implementation in this checkout. There is no separate
architecture or design document in the tracked repository.
