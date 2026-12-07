<div align="center">

<img src=".github/assets/logo.svg" width="64" height="64" alt="">

# Margivelle

**A classroom logbook a teacher can hand to a substitute, safely, with a single code.**

![Python 3.12+](https://img.shields.io/badge/Python-3.12+-1f5a4c?logo=python&logoColor=white)
![Flask 3](https://img.shields.io/badge/Flask-3-1f5a4c?logo=flask&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-1f5a4c?logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-1f5a4c?logo=sqlite&logoColor=white)

[Quick start](#quick-start) · [Take the tour](#take-the-tour) · [How it fits together](#how-it-fits-together) · [Development](#development)

<img src=".github/assets/landing.png" alt="Margivelle landing page" width="900">

</div>

## Why it exists

When a teacher is out, the substitute walks into an unfamiliar room with a folder of
notes, if they are lucky. Margivelle keeps each class's lesson plans, routines,
roster, and seating chart in one place, and lets the teacher share exactly what the
substitute needs, for exactly as long as they need it.

- **Teachers** keep a logbook for every class and generate access codes: pick the
  classes, choose what to share, set the window, then copy the code or email it.
- **Substitutes** redeem the code and see a read-only classroom that opens on the
  day's plan. Access starts and ends on its own; the teacher can revoke it at any time.
- **Administrators** approve teachers who ask to join their school and see a class
  directory. Classroom content stays private to each teacher.

Every rule is enforced by the server, not the interface. Light and dark themes, text
size, high contrast, and reduced motion are built in.

<table>
  <tr>
    <td width="50%"><img src=".github/assets/classroom.png" alt="A teacher's classroom overview"><br><sub><b>Classroom.</b> The latest plan first, then notes, roster, and seating.</sub></td>
    <td width="50%"><img src=".github/assets/access-code.png" alt="A newly generated access code"><br><sub><b>Access codes.</b> A four-step generator ends with Copy or Email.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/assets/substitute-dark.png" alt="The substitute dashboard in dark mode"><br><sub><b>Substitutes.</b> Redeem a code, then open the classrooms shared with you.</sub></td>
    <td width="50%"><img src=".github/assets/admin-requests-dark.png" alt="An administrator reviewing access requests"><br><sub><b>Administrators.</b> Approve teachers who ask to join the school.</sub></td>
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

## Take the tour

Every demo account uses the password **`password123`**.

| Account | Role | Try this |
|---|---|---|
| `jordan.lee@example.com` | Teacher, Arbor Creek | Open a class; create a code under **Substitute access** |
| `taylor.brooks@example.com` | Substitute | Already has access to three of Jordan's classes |
| `alex.rivera@example.com` | Substitute | Redeem the code Jordan just created |
| `morgan.chen@example.com` | Admin, Arbor Creek | Approve Casey under **Access requests** |
| `casey.morgan@example.com` | Teacher, no school yet | Sees the pending-approval screen |
| `drew.patel@example.com` | Teacher, no school yet | Was declined; reads the reason and asks again |

A good five-minute loop: as **Jordan**, generate a code that shares only lesson plans
and copy it; as **Alex**, redeem it and open the class (only Lesson plans appears);
back as Jordan, revoke it, and Alex loses access on the next page load. Emails are
not sent in development; they appear in the terminal running the server.

## How it fits together

```mermaid
flowchart LR
  B["Browser<br/>React single-page app"] -- "JSON /api/v1" --> F["Flask<br/>margivelle/"]
  W["webpack --watch"] -- "builds static/js/bundle.js" --> F
  F -- "sqlite3 module" --> D[("SQLite<br/>var/*.sqlite3")]
  F -- "smtplib, or the log in development" --> M["Email"]
```

- **Flask** serves `static/index.html` for every app route and a JSON API under
  `/api/v1`. Each write runs in one `with connection:` transaction, and the shared
  permission checks (who is logged in, who may see or edit a class) live in
  `api/auth.py`.
- **React** (`margivelle/js/`) is bundled by **webpack** into
  `static/js/bundle.js`, which is not committed. The run script rebuilds it on save and
  Flask reloads on Python changes, so during development you only refresh the browser.
- **SQLite** is created from `sql/schema.sql` and `sql/data.sql`. There is no ORM and
  no migration framework: plain SQL files and a small script.

```text
bin/                  install, run, db, and test scripts
sql/                  schema, demo data, and migrations
margivelle/
  api/                routes: accounts, classes, classroom, seating, access codes, school requests
  js/                 React pages, components, and preferences (theme, text size, motion)
  static/css/         tokens.css (light and dark themes), then components and page styles
tests/                pytest suites and Cypress end-to-end specs
```

[`API.md`](API.md) documents every endpoint of the JSON API: authentication, roles,
errors, request fields, and response objects. [`proposal.md`](proposal.md) records the architecture and the reasoning behind it.

## Development

### Checks

```bash
pytest -v tests            # 209 backend tests: API, permissions, schema, migration
npx eslint margivelle/js   # JavaScript lint; formatting: npx prettier --check margivelle/js
ruff check margivelle tests
./bin/margivelle_test      # all of the above, plus the Cypress browser tests
```

The full test script uses its own database, `var/cypress.sqlite3`, and starts its own
server on port 8000, so stop `margivelle_run` before running it.

### Database

```bash
./bin/margivelle_db reset     # start over with fresh demo data (discards your changes)
./bin/margivelle_db migrate   # upgrade an existing database in place, after a backup
```

`migrate` copies the database to `var/backups/` and applies each `sql/migrations/*.sql`
newer than its `PRAGMA user_version`. It changes only the schema: your existing data is
kept, and demo accounts added since the database was created (such as Casey and Drew in
the tour above) are not added to it. For the full tour, use a fresh database (`reset`,
or `create` with a separate file). To work with a separate file, set
`MARGIVELLE_DATABASE=var/other.sqlite3` for both the `db` and `run` scripts.

### Email

Margivelle emails access codes, school access decisions, security notices,
verification codes, and Contact Support messages. By default nothing is sent: each
message is printed to the server log, marked `[email suppressed]` (in development,
read verification codes there). To deliver real email over SMTP with STARTTLS:

```bash
export MARGIVELLE_MAIL_SUPPRESS=0
export MARGIVELLE_MAIL_SERVER=smtp.example.com
export MARGIVELLE_MAIL_PORT=587
export MARGIVELLE_MAIL_USERNAME=you@example.com
export MARGIVELLE_MAIL_PASSWORD='an app password'
export MARGIVELLE_MAIL_SENDER='Margivelle <no-reply@example.com>'   # every email's From
export MARGIVELLE_MAIL_REPLY_TO=support@example.com   # optional: where replies go
export MARGIVELLE_SUPPORT_EMAIL=support@example.com   # receives Contact Support messages
export MARGIVELLE_BASE_URL=http://localhost:8000      # used for links in emails
```

New accounts, and accounts that change their email, must enter a six-digit code
emailed to them before they can use Margivelle. Contact Support (`/support`) works
with or without logging in; its emails reach `MARGIVELLE_SUPPORT_EMAIL` with Reply-To
set to the person who wrote. Never commit credentials.

### HTTPS

When the site is served over HTTPS, mark the session cookie `Secure` so browsers send
it only over HTTPS:

```bash
export MARGIVELLE_SESSION_COOKIE_SECURE=1
```

Leave it unset for local development on `http://localhost`, or logging in will not
stick.

### Troubleshooting

| Symptom | Fix |
|---|---|
| `flask: command not found` | Activate the environment: `source env/bin/activate`. |
| `can't find database` | Create it: `./bin/margivelle_db create`. |
| Blank page right after starting | webpack is still building the bundle; wait a few seconds and refresh. |
| `Port 8000 is in use by another program` | Pick another port: `PORT=8010 ./bin/margivelle_run`. |
| `sqlite3: command not found` | Install the SQLite command-line tool (see Quick start). |

## Security at a glance

Passwords are hashed with Werkzeug, and sessions last 24 hours in `HttpOnly`,
`SameSite=Lax` cookies. Access codes are random, single-use, time-boxed, revocable,
and rate-limited: five wrong guesses lock redemption for 15 minutes. A code emailed to
an address can be redeemed only by the account that held that address when it was
sent. Teachers join a school only after one of its administrators approves them.
Profile photos are checked by content, limited in size, and shown to others only with
the owner's consent. All student data in this repository is fictional.

## About

Margivelle is a capstone project for **EECS 497: Human-Centered Software
Design** at the University of Michigan, built by **Can Kayhanli**, **Gavin Lauer**,
and **Rahil Bhatia**. It is a course project, not an official University of Michigan
product.
