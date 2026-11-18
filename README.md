# Substitute Handoff

A web app for a regular teacher to keep a digital classroom logbook (lesson
plans, classroom notes, roster, seating charts) and give a substitute
temporary, limited access to it with an access code.

Built for EECS 497 with Flask, SQLite, and React. All student data is
fictional.

## Setup

Requires Python 3.12+, Node 24+, and `sqlite3`. From the repository root:

```bash
./bin/substitute_handoff_install
```

```bash
source env/bin/activate
```

This creates the `env/` virtualenv, installs the Python package (editable)
with pytest and ruff, and installs the npm packages.

## Database

The database is always rebuilt from `sql/schema.sql` and `sql/data.sql`.
There is no production data and no migration tool.

```bash
./bin/substitute_handoff_db reset
```

`create` and `destroy` are also available.

To upgrade an existing database to a newer schema without losing data:

```bash
./bin/substitute_handoff_db migrate
```

It backs the file up to `var/backups/`, applies each `sql/migrations/NNN_*.sql`
newer than the database's `PRAGMA user_version`, and checks foreign keys.
New databases from `reset` are already current.

## Run

```bash
./bin/substitute_handoff_run
```

This builds the frontend in watch mode and serves the app at
<http://localhost:8000>.

## Test

```bash
./bin/substitute_handoff_test
```

Runs, in order: ESLint, Prettier, ruff (lint and format), pytest, a reset of
the end-to-end database `var/cypress.sqlite3` (never your development
database), a webpack build, and the Cypress end-to-end tests (it starts its own
server on port 8000, so stop any running server first). The stylesheet
checks in `tests/test_static.py` catch broken CSS that would otherwise fail
silently in the browser. To run only the
backend tests:

```bash
pytest -v tests
```

## Seed accounts

Every seed account's password is `password123`.

| Name | Email | Role |
|---|---|---|
| Jordan Lee | `jordan.lee@example.com` | Teacher, Arbor Creek (six classes) |
| Riley Park | `riley.park@example.com` | Teacher, Arbor Creek |
| Sam Ortiz | `sam.ortiz@example.com` | Teacher, Huron Valley |
| Morgan Chen | `morgan.chen@example.com` | Admin, Arbor Creek |
| Pat Kim | `pat.kim@example.com` | Admin, Huron Valley |
| Taylor Brooks | `taylor.brooks@example.com` | Substitute |
| Alex Rivera | `alex.rivera@example.com` | Substitute |

Seed access codes (see the top of `sql/data.sql`): Taylor already has active
access to Jordan's first three classes (`TAYLR-SEED2`); `ALEXR-SEED3` was
emailed to Alex and is unused; `CPYMX-SEED4` is unused and can be redeemed by
any substitute.

Seed teachers without a school: Casey Morgan (`casey.morgan@example.com`)
has a pending request to Arbor Creek, and Drew Patel
(`drew.patel@example.com`) was declined by Huron Valley. Avery Brooks
(`avery.brooks@example.com`) is a second Arbor Creek admin.

Anyone can sign up at `/signup` as a substitute or a teacher. A new teacher
then asks to join a school; every administrator of that school is emailed,
and one of them approves or declines it under **Access requests**. Until
approved, a teacher cannot create classes or access codes (enforced by the
server). Administrator accounts are never created by signing up.

## Email

Teachers manage codes on the **Substitute Access** page (`/access-codes`) and can email a code with **Share by Email**. By default email is not
sent: it is logged by Flask and kept in `substitute_handoff.mail.SENT_EMAILS`.
To send real email over SMTP with STARTTLS, set these before running:

```bash
export SUBSTITUTE_HANDOFF_MAIL_SUPPRESS=0
export SUBSTITUTE_HANDOFF_MAIL_SERVER=smtp.gmail.com
export SUBSTITUTE_HANDOFF_MAIL_PORT=587
export SUBSTITUTE_HANDOFF_MAIL_USERNAME=you@example.com
export SUBSTITUTE_HANDOFF_MAIL_PASSWORD='an app password'
export SUBSTITUTE_HANDOFF_MAIL_SENDER=you@example.com
export SUBSTITUTE_HANDOFF_BASE_URL=http://localhost:8000
```

Never commit credentials. If sending fails, Share reports the error and
changes nothing; press Send again.

## Settings, appearance, and accessibility

Everyone has **Settings** (account menu, or `/settings`): profile and photo,
sign-in and security (email and password changes need the current password;
security notices are always emailed), appearance (System, Light, Dark),
accessibility (text size, high contrast, reduced motion), notifications, and
privacy. Settings are saved to the account and cached in the browser, which
applies them before the first paint so dark pages never flash white. Before
signing in, the theme can be changed in the page footer; a new account starts
with those choices.

Accessibility notes: every control is reachable by keyboard with a visible
focus ring; dialogs trap and restore focus and close with Escape; status
messages use live regions; touch targets are at least 28-44px; colors meet
WCAG 2.2 AA contrast in both themes (High contrast goes further). Known
limits: no automated accessibility audit has been run, the decorative theme
previews and product previews are described to screen readers as a whole,
and photo uploads are not re-encoded (they are type-checked by signature and
served with `nosniff`).

## Architecture

`proposal.md` is the design document; its Section 0 lists changes made during
implementation. In short:

```
sql/schema.sql            11 tables; an access code is the only source of
                          substitute access
substitute_handoff/
  __init__.py             the Flask app
  config.py               settings (read through app.config)
  model.py                get_db(); close_db() never commits
  views.py                serves the React app for client-side routes
  mail.py                 access-code email
  api/
    common.py             JSON error handlers, validators, time helpers
    auth.py               sessions, passwords, and every permission check
    accounts.py           signup, sessions, profile, security, settings
    avatars.py            profile photo upload, removal, and serving
    school_requests.py    school directory, teacher requests, admin decisions
    classes.py            class list (per role), create, detail, update, delete
    classroom.py          lesson plans, notes, students
    seating.py            seating charts
    access_codes.py       generate, list, share, revoke, redeem
  js/
    api.js                apiRequest() and useApiData(); the only fetch
    dates.js, categories.js
    preferences.js        theme, text size, contrast, motion on <html>
    components/           DashboardLayout, Modal, ItemEditor, ConfirmDialog,
                          CopyButton, SiteHeader, AccountOptions
    pages/                dashboards, login and signup
    pages/access/         the teacher's access-code page (/access-codes)
    pages/admin/          school page and access requests (/requests)
    pages/settings/       settings sections (/settings/<section>)
    pages/classroom/      classroom page, content lists, seating charts
tests/                    pytest suites and Cypress end-to-end tests
```

Rules worth knowing before changing code:

- Every write runs inside `with connection:`; that is the only commit point.
- Routes call `require_login()`, then `require_role()` or
  `get_owned_class()` / `get_viewable_class()`. A user who cannot see a class
  gets 404.
- Errors are raised with `flask.abort(code, description=...)` and returned as
  `{"message", "status_code"}`.
- The frontend reloads data from the server after every change instead of
  editing local copies.
