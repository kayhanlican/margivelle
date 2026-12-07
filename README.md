<div align="center">

<img src=".github/assets/logo.svg" width="72" height="72" alt="">

# Margivelle

**A classroom logbook a teacher can hand to a substitute, safely, with a single code.**

![Python 3.12+](https://img.shields.io/badge/Python-3.12+-1f5a4c?logo=python&logoColor=white)
![Flask 3](https://img.shields.io/badge/Flask-3-1f5a4c?logo=flask&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-1f5a4c?logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-1f5a4c?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-327%20pytest%20%7C%2030%20Cypress-1f5a4c?logo=pytest&logoColor=white)

**[margivelle.com](https://margivelle.com)** · [Quick start](#quick-start) · [Take the tour](#take-the-tour) · [Features](#features) · [Architecture](#architecture) · [API](API.md) · [Testing](#testing) · [Deployment](#deployment)

<img src=".github/assets/landing.png" alt="Margivelle landing page in dark mode" width="900">

</div>

## Why it exists

When a teacher is absent, a substitute walks into a room they have never seen, usually
with a few minutes to prepare. They need today's lesson, the class routines, the
students' names, and which students need support, such as an allergy or a 504 plan.
Today that information is scattered across folders, emails, and phone calls to the
front office.

Margivelle keeps each class's lesson plans, notes, roster, and seating charts in one
place, and lets the teacher share exactly what the substitute needs, for exactly as
long as they need it, with a single access code. When the access window ends, the
substitute's access ends on its own.

- **Teachers** keep a logbook for every class and create access codes: pick the
  classes, choose what to share, set the window, then copy the code or email it.
- **Substitutes** redeem the code and get a read-only classroom that opens on today's
  plan. After class, they leave a report for the teacher.
- **Administrators** approve the teachers who ask to join their school and see a class
  directory. Classroom content stays private to each teacher.

Every rule is enforced by the server, not just hidden in the interface. All student
data in this repository is fictional.

<table>
  <tr>
    <td width="50%"><img src=".github/assets/teacher-dashboard.png" alt="A teacher's dashboard with class counts and weekly schedules"><br><sub><b>Teacher dashboard.</b> Every class with its weekly schedule, roster size, plans, and new substitute reports.</sub></td>
    <td width="50%"><img src=".github/assets/classroom.png" alt="A classroom overview listing students who need support"><br><sub><b>Classroom.</b> Today's class time, then the students who need support, plans, notes, roster, seating, and reports.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/assets/access-code.png" alt="The access codes page with current codes"><br><sub><b>Access codes.</b> Each code shows its classes, what it shares, its window, and who used it. Copy, email, or revoke.</sub></td>
    <td width="50%"><img src=".github/assets/substitute-dark.png" alt="The substitute dashboard in dark mode"><br><sub><b>Substitutes.</b> Redeem a code, then open the classrooms shared with you (dark theme).</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/assets/admin-requests-dark.png" alt="An administrator reviewing a teacher's access request"><br><sub><b>Administrators.</b> Approve or decline teachers who ask to join the school.</sub></td>
    <td width="50%"></td>
  </tr>
</table>

## Quick start

You need **Python 3.12+**, **Node.js 24+**, **Git**, and the **`sqlite3` command-line
tool** (preinstalled on macOS; `sudo apt install sqlite3` on Debian/Ubuntu). The
scripts are Bash, so on Windows use WSL.

```bash
git clone https://github.com/kayhanlican/substitute-handoff.git margivelle
cd margivelle
./bin/margivelle_install     # creates env/, installs Python and npm packages
source env/bin/activate      # do this in every new terminal
./bin/margivelle_db create   # builds var/margivelle.sqlite3 with demo data
./bin/margivelle_run         # builds the frontend and serves http://localhost:8000
```

Open **<http://localhost:8000>** and log in with an account below. The first install
also downloads Cypress (the browser test runner), which can take a few minutes. Port
8000 busy? Use `PORT=8010 ./bin/margivelle_run`.

In development, emails are not sent. Each one, including signup verification codes,
is printed in the terminal running the server.

## Take the tour

Every demo account uses the password **`password123`**.

| Account | Role | Try this |
|---|---|---|
| `jordan.lee@example.com` | Teacher, Arbor Creek | Open a class; create a code under **Substitute access**; read a substitute's report |
| `taylor.brooks@example.com` | Substitute | Already has access to three of Jordan's classes; write a report |
| `alex.rivera@example.com` | Substitute | Redeem `ALEXR-SEED3`, which Jordan emailed to Alex |
| `morgan.chen@example.com` | Admin, Arbor Creek | Approve or decline Casey under **Access requests** |
| `avery.brooks@example.com` | Admin, Arbor Creek | A second administrator of the same school |
| `casey.morgan@example.com` | Teacher, no school yet | Sees the pending-approval screen |
| `drew.patel@example.com` | Teacher, no school yet | Was declined; reads the reason and asks again |
| `riley.park@example.com` | Teacher, Arbor Creek | A colleague with one class (Science 7) |
| `sam.ortiz@example.com` / `pat.kim@example.com` | Teacher / Admin, Huron Valley | A second school, to see that schools stay separate |

**A five-minute loop:**

1. As **Jordan**, go to **Substitute access**, create a code that shares only lesson
   plans for one class, and copy it.
2. As **Alex**, redeem it and open the class. Only **Lesson plans** appears.
3. Back as Jordan, revoke the code. Alex loses access on the next page load.
4. Sign up as a new teacher, ask to join Arbor Creek, then approve yourself as
   **Morgan**.

## Features

### For teachers

- **Classes** with a room and a weekly schedule: which weekdays the class meets, its
  period, and its times. The dashboard shows every class, its roster size, its plans,
  and any unread substitute report.
- **Lesson plans** by date. The class opens on **Today**, with **Coming up** and
  **Past** a click away.
- **Classroom notes** for routines, rules, materials, and anything else a substitute
  should know.
- **Students** with optional support needs (IEP or 504 plan, medical or allergy,
  behavior, English learner, learning support), a private support note, and a general
  note. Students who need support are listed first on the class overview, and each
  card shows its needs as icons.
- **Seating charts**: name a grid, size it, then pick a seat and the student who sits there.
- **Access codes** made in four steps (classes, what to share, the time window,
  review). Copy the code or email it; an emailed code works only for that address.
  Codes can be revoked at any time.
- **Substitute reports**: read what the substitute wrote about each day, with a
  marker for new ones and an email when a report arrives.

### For substitutes

- **Redeem a code** and see the classes it opens, with their schedules.
- **Read-only classrooms** with only the categories the teacher shared. Access begins
  and ends with the code's window, without anyone having to remember.
- **Reports** for the teacher after class: a summary, what was covered, notes about
  students, and follow-ups. They can be edited while the access lasts.

### For administrators

- **Access requests**: approve teachers who ask to join the school, or decline with a
  reason the teacher sees. Two administrators can't decide the same request twice.
- **School overview and class directory**: the school's classes, teachers, and
  students at a glance, with search. Administrators never see classroom content.

### For everyone

- **Signup with email verification.** Substitutes and teachers create their own
  accounts; an account exists only after the six-digit code from the email is entered.
  Administrator accounts are set up with Margivelle for each school.
- **Account settings**: name, profile photo, email and password (both need the
  current password), signed-in sessions, notification emails, and photo privacy.
- **Appearance and accessibility**: light, dark, or system theme; three text sizes;
  high contrast; reduced motion. Settings follow the account to any browser.
- **Contact support** from the landing page or the app, logged in or not.

Margivelle is designed for desktop and laptop screens.

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React single-page app"] -- "JSON over /api/v1" --> F["Flask API<br/>margivelle/"]
  W["webpack + Babel"] -- "bundles js/ into static/js/bundle.js" --> F
  F -- "plain SQL, sqlite3 module" --> D[("SQLite<br/>17 tables")]
  F -- "SMTP (Resend in production)<br/>or the log in development" --> M["Email"]
```

- **Frontend.** React 19 with React Router, bundled by webpack and Babel into one file,
  `static/js/bundle.js`, which is built and not committed. Icons are Lucide. Styling is
  our own CSS design system: one set of design tokens (`static/css/tokens.css`) drives
  the light and dark themes, text sizes, high contrast, and reduced motion.
- **Backend.** Flask serves `static/index.html` for every app page and a JSON API under
  `/api/v1`, documented endpoint by endpoint in **[API.md](API.md)**. Each write runs in
  one database transaction. The permission checks (who is logged in, who may see or
  edit a class) live in one place, `api/auth.py`, and one query decides whether a
  substitute can see a class.
- **Database.** SQLite, created from `sql/schema.sql` and `sql/data.sql`, with foreign
  keys and cascade rules. There is no ORM: queries are plain SQL. Schema changes ship as
  numbered files in `sql/migrations/`.
- **Email.** Python's `smtplib` over STARTTLS. In development every message is printed
  to the log instead of sent.

### Project layout

```text
bin/                    install, run, db, and test scripts
sql/
  schema.sql            the 17 tables, with constraints and cascades
  data.sql              demo schools, accounts, classes, and students (all fictional)
  migrations/           numbered upgrades for existing databases
margivelle/
  __init__.py, config.py, model.py, views.py, mail.py
  api/
    auth.py             sessions, passwords, and every permission check
    common.py           JSON errors, input validation, dates and times
    signup.py           pending signups and email verification
    accounts.py         login, profile, password, email, sessions, settings
    verification.py     verifying a changed email
    avatars.py          profile photos
    school_requests.py  teachers joining a school; administrator decisions
    classes.py          classes and the class detail view
    classroom.py        lesson plans, notes, and students
    seating.py          seating charts
    reports.py          substitute reports
    access_codes.py     create, list, email, revoke, and redeem codes
    support.py          Contact Support
  js/                   React pages and components
  static/css/           design tokens, components, and page styles
tests/
  test_*.py             pytest suites
  cypress/e2e/          Cypress browser tests
API.md                  REST API reference
```

### Data model

| Area | Tables |
|---|---|
| People and schools | `schools`, `users`, `school_access_requests` |
| Signing in | `sessions`, `pending_signups`, `email_verifications` |
| A class and its content | `classes`, `class_meetings`, `lesson_plans`, `classroom_notes`, `students`, `seating_charts`, `seating_assignments`, `class_reports` |
| Sharing | `access_codes`, `access_code_classes` |
| Support | `support_requests` |

## API

The React app uses only the JSON API, so everything the app can do, a client of the API
can do too, under the same rules. **[API.md](API.md)** covers all 54 endpoints:
authentication, roles and permissions, the error format, limits, request fields,
example responses, and a `curl` session to try.

## Security at a glance

- **Server-side permissions.** Every route checks the role and ownership. A user who may
  not see a class gets `404 Not found`, so the API never confirms it exists.
- **Access codes** are random, single-use, time-boxed, and revocable. A substitute sees
  a class only while holding an active code for it, and only the categories it shares.
  A code emailed to an address works only for the account that had that address when
  it was sent. Deleting a class revokes any code left without classes.
- **Accounts.** Passwords are salted hashes (Werkzeug). Sessions last 24 hours in
  `HttpOnly`, `SameSite=Lax` cookies, `Secure` in production. An account is created only
  after its email is verified, and verification codes are stored only as hashes.
- **Rate limits.** Five wrong passwords, or five wrong access codes, within 15 minutes
  lock that action for 15 minutes. Codes and support messages are limited too.
- **Input.** Every request body is checked field by field; unknown fields, bad dates,
  broken Unicode, and oversized values get a clear `400`, never a server error.
- **Photos** are checked by their content, not their name, limited to 2 MB, and shown
  to others only if the owner allows it.

## Testing

| Suite | Tool | Size | What it covers |
|---|---|---|---|
| Backend | pytest | 327 tests in 14 files | Every endpoint, permissions for every role, validation, rate limits, emails, the schema and its cascades, migrations |
| Browser | Cypress | 30 tests in 8 files | Real flows end to end: classes and plans, access codes, school approval, reports, schedules, student support, settings, dialogs and keyboard focus |
| Style | ESLint, Prettier, Ruff | | JavaScript lint and formatting, Python lint and formatting |

```bash
pytest -q tests            # backend tests, about 35 seconds
npx eslint margivelle/js   # JavaScript lint; formatting: npx prettier --check margivelle/js
ruff check margivelle tests
./bin/margivelle_test      # all of the above, plus the Cypress browser tests
```

The full test script uses its own database (`var/cypress.sqlite3`) and upload folder,
and starts its own server on port 8000, so stop `margivelle_run` first. To run Cypress
alongside a running dev server, use another port:

```bash
export MARGIVELLE_DATABASE=var/cypress.sqlite3 MARGIVELLE_UPLOAD_FOLDER=var/cypress-uploads PORT=8010 CYPRESS_baseUrl=http://localhost:8010/
./bin/margivelle_db reset && npx start-server-and-test --expect 200 './bin/margivelle_run' http://localhost:8010 'npx cypress run'
```

## Development

`./bin/margivelle_run` starts Flask in debug mode and webpack in watch mode, so Python
changes reload the server and frontend changes rebuild the bundle; just refresh the
browser.

### Database

```bash
./bin/margivelle_db create    # build the database with demo data
./bin/margivelle_db reset     # start over with fresh demo data (discards your changes)
./bin/margivelle_db migrate   # upgrade an existing database in place, after a backup
./bin/margivelle_db destroy   # delete the database file
```

`migrate` copies the database to `var/backups/` and applies each `sql/migrations/*.sql`
newer than its `PRAGMA user_version`. It changes only the schema: existing data is kept,
and demo accounts added since the database was created are not added to it. For the
full tour, use a fresh database. To work with another file, set
`MARGIVELLE_DATABASE=var/other.sqlite3` for both the `db` and `run` scripts.

### Configuration

Everything is set with environment variables, so no secret ever lives in the code.

| Variable | Default | Purpose |
|---|---|---|
| `MARGIVELLE_DATABASE` | `var/margivelle.sqlite3` | Database file |
| `MARGIVELLE_UPLOAD_FOLDER` | `var/uploads` | Profile photos |
| `MARGIVELLE_BASE_URL` | `http://localhost:8000` | Used for links in emails |
| `MARGIVELLE_SESSION_COOKIE_SECURE` | `0` | Set to `1` when served over HTTPS |
| `MARGIVELLE_MAIL_SUPPRESS` | `1` | Set to `0` to send real email |
| `MARGIVELLE_MAIL_SERVER`, `_PORT`, `_USERNAME`, `_PASSWORD` | | SMTP server (STARTTLS, port 587) |
| `MARGIVELLE_MAIL_SENDER` | | Every email's From, such as `Margivelle <no-reply@example.com>` |
| `MARGIVELLE_MAIL_REPLY_TO` | | Optional: where replies go |
| `MARGIVELLE_SUPPORT_EMAIL` | `support@margivelle.com` | Receives Contact Support messages |

Leave `MARGIVELLE_SESSION_COOKIE_SECURE` unset for local development on
`http://localhost`, or logging in will not stick. Never commit credentials.

### Troubleshooting

| Symptom | Fix |
|---|---|
| `flask: command not found` | Activate the environment: `source env/bin/activate`. |
| `can't find database` | Create it: `./bin/margivelle_db create`. |
| Blank page right after starting | webpack is still building the bundle; wait a few seconds and refresh. |
| `Port 8000 is in use by another program` | Pick another port: `PORT=8010 ./bin/margivelle_run`. |
| `sqlite3: command not found` | Install the SQLite command-line tool (see Quick start). |
| Signup code never arrives locally | Emails aren't sent in development; read the code in the server's terminal. |

## Deployment

[margivelle.com](https://margivelle.com) runs on Amazon Web Services:

```mermaid
flowchart LR
  U["Browser"] -- "HTTPS" --> N["Nginx<br/>TLS by Let's Encrypt"]
  N -- "127.0.0.1:8000" --> G["Gunicorn, 2 workers<br/>managed by systemd"]
  G --> A["Flask app + SQLite"]
  A -- "SMTP" --> R["Resend"]
```

- **Server:** an EC2 instance running Ubuntu, with an Elastic IP. DNS is on Cloudflare.
- **Web server:** Nginx terminates HTTPS with a Let's Encrypt certificate (certbot
  renews it) and forwards requests to Gunicorn on `127.0.0.1:8000`.
- **App server:** Gunicorn with two workers, run as a systemd service named
  `margivelle`, which starts on boot and restarts if it stops. Flask's own development
  server is never used in production.
- **Secrets:** the SMTP password and other settings live in an environment file on the
  server that only the service can read, never in the repository.
- **Email:** sent through Resend from the verified margivelle.com domain.

Releasing an update:

```bash
cd ~/margivelle && source env/bin/activate
git pull
npx webpack --mode production       # rebuild the frontend bundle
./bin/margivelle_db migrate         # apply any new migrations, after a backup
sudo systemctl restart margivelle   # load the new Python code
```

## How we built it

We worked in weekly sprints, meeting every Monday to review progress, split the next
week's work, and adjust scope, with a rotating team lead. All three of us worked
across the frontend, backend, and tests instead of in separate subteams.

| When | Sprint focus |
|---|---|
| Late Sept – Oct | Planning document, personas, user requirements, contextual inquiry |
| October | Figma walkthrough, low-fidelity prototype, and prototype video |
| Early November | First working version: dashboards, classroom page, access codes |
| Mid November | Testing and bug report (17 tests, 13 bugs); backend rebuilt around access codes; shared frontend components; school requests and settings; renamed to Margivelle |
| Late November | Email verification, contact support, full visual redesign, deployment to AWS |
| December | Class schedules, substitute reports, student notes and support cards, API documentation, demo videos |

[`proposal.md`](proposal.md) records the architecture and the reasoning behind it.

## About

Margivelle is a capstone project for **EECS 497: Human-Centered Software
Design** at the University of Michigan, built by **Can Kayhanli**, **Gavin Lauer**,
and **Rahil Bhatia**. It is a course project, not an official University of Michigan
product.
