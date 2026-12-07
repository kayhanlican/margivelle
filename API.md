# Margivelle REST API

Margivelle's React app talks to the Flask server only through this JSON API. Every
rule in the product (who may see a class, what a code shares, when access ends) is
enforced here on the server, so the API is the source of truth.

- **Base URL:** `https://margivelle.com/api/v1` (development: `http://localhost:8000/api/v1`)
- **Format:** JSON request and response bodies, UTF-8
- **Version:** `v1`, in the path
- **Source:** [`margivelle/api/`](margivelle/api/), with tests in [`tests/`](tests/)

## Contents

- [Conventions](#conventions)
  - [Authentication](#authentication)
  - [Roles and permissions](#roles-and-permissions)
  - [Requests](#requests)
  - [Errors](#errors)
  - [Dates and times](#dates-and-times)
  - [Limits](#limits)
- [Endpoint summary](#endpoint-summary)
- [Signup](#signup)
- [Sessions](#sessions)
- [Account](#account)
- [Schools and access requests](#schools-and-access-requests)
- [Classes](#classes)
- [Lesson plans](#lesson-plans)
- [Classroom notes](#classroom-notes)
- [Students](#students)
- [Seating charts](#seating-charts)
- [Substitute reports](#substitute-reports)
- [Access codes](#access-codes)
- [Support](#support)
- [Objects](#objects)
- [Example session with curl](#example-session-with-curl)

---

## Conventions

### Authentication

Margivelle uses **cookie sessions**, not tokens.

| Cookie | Set by | Lifetime | Purpose |
|---|---|---|---|
| `session_id` | `POST /accounts/sessions`, `POST /accounts/signup/verify` | 24 hours | Identifies the logged-in user |
| `margivelle_signup` | `POST /accounts` | Until the browser closes | Ties this browser to its pending signup |

Both cookies are `HttpOnly` and `SameSite=Lax`, and `Secure` in production. The server
stores a random 256-bit session id; codes and signup tokens are stored only as SHA-256
hashes, and passwords as salted Werkzeug hashes.

Most endpoints require a session **and a verified email**:

| Situation | Response |
|---|---|
| No session, or the session expired | `401 Login required.` |
| Logged in, but the email is not verified yet | `403 Verify your email address to use this feature.` |

A few endpoints work before the email is verified, so the user can finish verifying:
`GET /accounts/sessions/me`, `POST /accounts/me/verify-email`,
`POST /accounts/me/verify-email/resend`, `POST /accounts/me/email`, and
`PATCH /accounts/me/settings`.

A failed login is `403`, never `401`, so the app can tell "wrong password" apart from
"your session expired."

### Roles and permissions

Every account has one role.

| Role | How the account is created | What it can do |
|---|---|---|
| `teacher` | Signs up, then asks to join a school; an administrator approves | Owns classes and everything in them; creates, emails, and revokes access codes; reads reports |
| `substitute` | Signs up | Redeems codes; reads the shared parts of a class while the code is active; writes reports |
| `admin` | Set up by Margivelle for a school | Approves or rejects teachers for their school; sees the school's class directory, never class content |

Class content follows three rules:

1. **The owning teacher** sees and edits everything in their class.
2. **A substitute** sees a class only while they hold an *active* code for it: redeemed
   by them, not revoked, and `starts_at <= now < ends_at`. They see only the categories
   the code shares. Several active codes for one class give the union of their
   categories.
3. **Everyone else gets `404 Class not found.`**, so the API never confirms that a class
   exists to someone who may not see it.

A teacher who has not been approved by a school yet gets `403` from endpoints that
create school-owned data (`POST /classes`, `POST /access-codes`).

### Requests

- Send `Content-Type: application/json` with a JSON object body.
- **Unknown fields are rejected** (`400 Unknown fields: ...`), and so are missing
  required fields (`400 Missing fields: ...`). An empty object is `400 No fields provided.`
- Text is trimmed. Required text cannot be empty. For optional text, `null` or a blank
  string clears the value.
- Booleans must be `true` or `false`; `0` and `1` are rejected.
- `PATCH` changes only the fields you send.
- Classes are addressed by a **UUID** (`class_uuid`). Everything inside a class uses
  integer ids scoped to that class, so an id from another class returns `404`.

### Errors

Every error from `/api/` is JSON with the HTTP status repeated in the body:

```json
{
  "message": "ends_at must be after starts_at.",
  "status_code": 400
}
```

`message` is written for people, and the app shows it as-is.

| Status | Meaning |
|---|---|
| `400` | The request is invalid; `message` names the field |
| `401` | Not logged in, or the session expired |
| `403` | Logged in, but not allowed (wrong role, unverified email, wrong password, revoked code) |
| `404` | Not found, or not visible to you |
| `409` | Conflicts with the current state (email in use, request already decided, code already used) |
| `413` | Upload too large |
| `422` | The email service refused the recipient address |
| `429` | Too many attempts; wait and try again |
| `500` | Unexpected server error (`Internal server error.`); details go to the server log only |
| `502` | An email could not be sent |

### Dates and times

| Kind | Format | Example |
|---|---|---|
| Timestamps in responses | ISO 8601, UTC | `"2026-12-07T14:30:00Z"` |
| Timestamps in requests | ISO 8601 **with a timezone** | `"2026-12-08T07:00:00-05:00"` |
| Calendar dates | `YYYY-MM-DD` | `"2026-12-08"` |
| Class times | 24-hour `HH:MM` | `"08:15"` |
| Weekdays | `mon` `tue` `wed` `thu` `fri` | `"wed"` |

### Limits

| Limit | Value |
|---|---|
| Names (people, classes, charts) | 200 characters |
| Room | 100 characters |
| Titles and support subjects | 200 characters |
| Lesson plan, note, report, and student text | 10,000 characters |
| Password | At least 8 characters, not only spaces |
| Class period | 1 to 20 |
| Seating chart | 1 to 100 rows and columns, at most 1,000 seats |
| Profile photo | PNG, JPEG, or WebP, at most 2 MB |
| Wrong passwords | 5 within 15 minutes lock the account's login for 15 minutes |
| Wrong access codes | 5 within 15 minutes lock redeeming for 15 minutes |
| Email codes | 6 digits, expire after 15 minutes, cancelled after 5 wrong tries, resent at most once a minute |
| Support messages | 3 per sender address and 30 in total per hour |

---

## Endpoint summary

All paths are relative to `/api/v1`. **Auth:** `none` = no session needed, `login` =
any verified account, otherwise the roles allowed.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| **Signup** | | | |
| `POST` | `/accounts` | none | Start a signup and email a code |
| `GET` | `/accounts/signup` | signup cookie | Read this browser's pending signup |
| `POST` | `/accounts/signup/verify` | signup cookie | Enter the code; creates the account and logs in |
| `POST` | `/accounts/signup/resend` | signup cookie | Email a new code |
| `DELETE` | `/accounts/signup` | none | Cancel this browser's pending signup |
| **Sessions** | | | |
| `POST` | `/accounts/sessions` | none | Log in |
| `DELETE` | `/accounts/sessions` | none | Log out |
| `GET` | `/accounts/sessions/me` | login, unverified OK | Current user |
| **Account** | | | |
| `PATCH` | `/accounts/me` | login | Change name |
| `POST` | `/accounts/me/email` | login, unverified OK | Change email (needs current password) |
| `POST` | `/accounts/me/verify-email` | login, unverified OK | Verify a changed email |
| `POST` | `/accounts/me/verify-email/resend` | login, unverified OK | Resend that code |
| `POST` | `/accounts/me/password` | login | Change password (needs current password) |
| `GET` | `/accounts/me/sessions` | login | Current session and count of others |
| `DELETE` | `/accounts/me/sessions/others` | login | Sign out every other session |
| `PATCH` | `/accounts/me/settings` | login, unverified OK | Appearance, notification, privacy settings |
| `POST` | `/accounts/me/avatar` | login | Upload a profile photo |
| `DELETE` | `/accounts/me/avatar` | login | Remove the profile photo |
| `GET` | `/avatars/{filename}` | login | Read a profile photo |
| **Schools** | | | |
| `GET` | `/schools` | login | School directory |
| `GET` | `/school-requests` | teacher, admin | Own requests, or requests to your school |
| `POST` | `/school-requests` | teacher | Ask to join a school |
| `POST` | `/school-requests/{request_id}/approve` | admin | Approve a teacher |
| `POST` | `/school-requests/{request_id}/reject` | admin | Reject a teacher |
| **Classes** | | | |
| `GET` | `/classes` | login | Classes you can see (fields depend on role) |
| `POST` | `/classes` | teacher with a school | Create a class |
| `GET` | `/classes/{class_uuid}` | owner, or substitute with access | A class and its shared content |
| `PATCH` | `/classes/{class_uuid}` | owner | Change name, room, or schedule |
| `DELETE` | `/classes/{class_uuid}` | owner | Delete a class and everything in it |
| **Class content** | | | |
| `POST` | `/classes/{class_uuid}/lesson-plans` | owner | Add a lesson plan |
| `PATCH` `DELETE` | `/classes/{class_uuid}/lesson-plans/{lesson_plan_id}` | owner | Edit or delete it |
| `POST` | `/classes/{class_uuid}/notes` | owner | Add a classroom note |
| `PATCH` `DELETE` | `/classes/{class_uuid}/notes/{note_id}` | owner | Edit or delete it |
| `POST` | `/classes/{class_uuid}/students` | owner | Add a student |
| `PATCH` `DELETE` | `/classes/{class_uuid}/students/{student_id}` | owner | Edit or delete them |
| `POST` | `/classes/{class_uuid}/seating-charts` | owner | Add a seating chart |
| `PATCH` `DELETE` | `/classes/{class_uuid}/seating-charts/{chart_id}` | owner | Edit or delete it |
| **Reports** | | | |
| `GET` | `/classes/{class_uuid}/reports` | owner, or substitute with access | Reports you may read |
| `POST` | `/classes/{class_uuid}/reports` | substitute with access | Write a report |
| `PATCH` | `/classes/{class_uuid}/reports/{report_id}` | the author, while access lasts | Edit a report |
| `DELETE` | `/classes/{class_uuid}/reports/{report_id}` | owner, or the author | Delete a report |
| `POST` | `/classes/{class_uuid}/reports/read` | owner | Mark all reports read |
| **Access codes** | | | |
| `GET` | `/access-codes` | teacher, substitute | Codes you made, or codes you redeemed |
| `POST` | `/access-codes` | teacher with a school | Generate a code |
| `POST` | `/access-codes/{access_code_id}/share` | teacher | Email an unused code |
| `POST` | `/access-codes/{access_code_id}/revoke` | teacher | Revoke a code |
| `POST` | `/access-codes/redeem` | substitute | Redeem a code |
| **Support** | | | |
| `GET` | `/support` | none | Support address, and who is asking |
| `POST` | `/support` | none | Send a message to support |

---

## Signup

An account does not exist until its email address is verified. `POST /accounts` only
saves a *pending signup* and emails a six-digit code; entering the code creates the
account and logs it in. Until then the address cannot log in and nothing else in the
app can see it.

### Start a signup

`POST /accounts`

| Field | Type | Required | Notes |
|---|---|---|---|
| `fullname` | string | yes | |
| `email` | string | yes | Must not belong to an account |
| `password` | string | yes | At least 8 characters |
| `role` | string | no | `substitute` (default) or `teacher`. Administrator accounts cannot be created here. |

```json
{
  "fullname": "Dana Whitfield",
  "email": "dana@example.org",
  "password": "a long password",
  "role": "substitute"
}
```

**`202 Accepted`** and sets the `margivelle_signup` cookie:

```json
{
  "email": "dana@example.org",
  "fullname": "Dana Whitfield",
  "role": "substitute",
  "verification_email_sent": true
}
```

If the email could not be sent, the signup is still saved, `verification_email_sent`
is `false`, and the user can ask for a new code. Signing up again with the same address
replaces the earlier pending signup.

**Errors:** `400` invalid field, `409 Email already in use.`

### Read the pending signup

`GET /accounts/signup` returns the same object as above, for the verify page.
**Errors:** `404 This signup has ended. Create your account again.`

### Verify and create the account

`POST /accounts/signup/verify`

```json
{ "code": "482913" }
```

Spaces in the code are ignored. **`201 Created`** with the new [User](#user), sets the
`session_id` cookie, and clears the signup cookie.

**Errors:** `400` wrong or expired code, `404` no pending signup, `409` the address was
taken in the meantime, `429` too many wrong codes (send a new one).

### Resend the code

`POST /accounts/signup/resend`, no body. **`204 No Content`**.
**Errors:** `404` no pending signup, `429` asked within the last minute, `502` email failed.

### Cancel the signup

`DELETE /accounts/signup`. **`204 No Content`**, always; clears the signup cookie.

---

## Sessions

### Log in

`POST /accounts/sessions`

```json
{ "email": "jordan.lee@example.com", "password": "password123" }
```

**`200 OK`** with the [User](#user) and a new `session_id` cookie. Any earlier session in
this browser is replaced.

**Errors:**

| Status | Message |
|---|---|
| `403` | `No account uses this email. Create an account first.` |
| `403` | `Wrong email or password.` |
| `429` | `Too many failed attempts. Try again in 15 minutes.` (checked before the password) |

### Log out

`DELETE /accounts/sessions`. **`204 No Content`**; deletes the session and clears the cookie.

### Current user

`GET /accounts/sessions/me`. **`200 OK`** with the [User](#user), or `401`. The app calls
this on load to decide what to show.

---

## Account

Every endpoint here acts on the logged-in user's own account.

### Change name

`PATCH /accounts/me` with `{ "fullname": "Jordan Lee" }`. **`200 OK`** with the [User](#user).

### Change email

`POST /accounts/me/email`

```json
{ "email": "new@example.org", "current_password": "password123" }
```

**`200 OK`** with the [User](#user) plus `"verification_email_sent": true|false`. The account
is marked unverified and a code goes to the new address; until it is entered, only the
"unverified OK" endpoints work. Both the old and new addresses get a security notice.
A code that was emailed to the new address before this change cannot be redeemed by
this account.

**Errors:** `400` same address or invalid, `403 Your current password is incorrect.`,
`409 Email already in use.`, `429` changed within the last minute.

### Verify a changed email

`POST /accounts/me/verify-email` with `{ "code": "482913" }`. **`200 OK`** with the
[User](#user). If the email is already verified, returns the user without checking a code.

**Errors:** `400` wrong, expired, or no active code; `429` too many wrong codes.

`POST /accounts/me/verify-email/resend`, no body. **`204 No Content`**.
**Errors:** `409` already verified, `429` asked within the last minute, `502` email failed.

### Change password

`POST /accounts/me/password`

```json
{ "current_password": "password123", "new_password": "a new long password" }
```

**`204 No Content`**. Every other session is signed out and a security notice is emailed.
**Errors:** `400` new password too short, `403` current password incorrect.

### Sessions

`GET /accounts/me/sessions`

```json
{
  "current": {
    "started_at": "2026-12-07T13:02:11Z",
    "expires_at": "2026-12-08T13:02:11Z"
  },
  "other_sessions": 1,
  "lifetime_hours": 24
}
```

`DELETE /accounts/me/sessions/others`. **`204 No Content`**; keeps only this session.

### Settings

`PATCH /accounts/me/settings`. Send any of:

| Field | Values |
|---|---|
| `theme` | `system`, `light`, `dark` |
| `text_size` | `default`, `large`, `xlarge` |
| `contrast` | `standard`, `high` |
| `motion` | `system`, `standard`, `reduced` |
| `notify_request_updates` | boolean: email a teacher when their school request is decided |
| `notify_new_requests` | boolean: email an administrator about new requests |
| `show_photo` | boolean: let other users see your profile photo |

**`200 OK`** with the [User](#user). Security notices are always sent and have no setting.

### Profile photo

`POST /accounts/me/avatar` as `multipart/form-data` with the file in the field `photo`.
The type is read from the file's own bytes, never its name, and the image header must
give a real size. Stored under a random name. **`200 OK`** with the [User](#user).

**Errors:** `400` missing, not PNG/JPEG/WebP, or damaged; `413` larger than 2 MB.

`DELETE /accounts/me/avatar`. **`200 OK`** with the [User](#user).

`GET /avatars/{filename}` serves the image to its owner, or to any logged-in user if
the owner's `show_photo` is on; otherwise `404`. Sent with `Cache-Control: private,
no-cache`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'`.

---

## Schools and access requests

A teacher joins a school by sending a request that the school's administrators approve.
A teacher has at most one pending request, and a request is decided once even if two
administrators click at the same time.

### List schools

`GET /schools`

```json
[
  { "school_id": 1, "name": "Arbor Creek Middle School", "city": "Ann Arbor", "state": "MI" }
]
```

### List requests

`GET /school-requests`. Teachers get their own requests; administrators get the requests
to their school. Newest first. **`200 OK`** with a list of [School requests](#school-request).

### Ask to join a school

`POST /school-requests` (teachers without a school)

| Field | Type | Required | Notes |
|---|---|---|---|
| `school_id` | integer | yes | |
| `message` | string or null | no | Up to 500 characters, shown to the administrators |

**`201 Created`** with the [School request](#school-request). The school's administrators who
have `notify_new_requests` on are emailed.

**Errors:** `404 School not found.`, `409 You already belong to a school.`,
`409 You already have a pending request.`

### Approve or reject

`POST /school-requests/{request_id}/approve`, no body.

`POST /school-requests/{request_id}/reject`, optional body `{ "reason": "..." }` (up to
500 characters, shown to the teacher).

**`200 OK`** with the [School request](#school-request), including the teacher. Approving sets
the teacher's school. The teacher is emailed if `notify_request_updates` is on.

**Errors:** `404` not a request to your school, `409 This request was already decided.`,
`409 This teacher already has a school.`

---

## Classes

### List classes

`GET /classes`. The result depends on the role. All lists are ordered by first period,
then name, and every class includes its `meetings`.

| Role | Extra fields |
|---|---|
| Teacher (own classes) | `student_count`, `lesson_plan_count`, `unread_report_count` |
| Substitute (classes with an active code) | `teacher_name`, `school_name`, `lesson_plan_count` (`null` if plans are not shared), `shared`, `access_ends_at` |
| Admin (every class at the school) | `teacher_name`, `school_name`, `student_count` |

Teacher example:

```json
[
  {
    "class_uuid": "93f57d42-4b72-4529-8a02-6c9f7950dd9f",
    "name": "Mathematics 7",
    "room": "201",
    "meetings": [
      { "weekday": "mon", "period": 1, "start_time": "08:00", "end_time": "08:50" }
    ],
    "student_count": 18,
    "lesson_plan_count": 5,
    "unread_report_count": 0
  }
]
```

### Create a class

`POST /classes` (teacher with a school)

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | |
| `room` | string or null | no | |
| `meetings` | list of [Meeting](#meeting) | no | At most one per weekday |

```json
{
  "name": "Algebra I",
  "room": "201",
  "meetings": [
    { "weekday": "mon", "period": 2, "start_time": "09:00", "end_time": "09:50" },
    { "weekday": "wed", "period": 2 }
  ]
}
```

**`201 Created`**:

```json
{
  "class_uuid": "1c1f9d1e-0d5b-4c9e-9a63-2f0f8d6f4b11",
  "name": "Algebra I",
  "room": "201",
  "meetings": [
    { "weekday": "mon", "period": 2, "start_time": "09:00", "end_time": "09:50" },
    { "weekday": "wed", "period": 2, "start_time": null, "end_time": null }
  ]
}
```

**Errors:** `400` invalid field or meeting, `403` not a teacher or not approved by a school yet.

### Read a class

`GET /classes/{class_uuid}` (the owner, or a substitute with an active code)

A category that is **not shared is left out of the response**, so "not shared" can never
be confused with "empty". Reports are always included: the teacher gets all of them, a
substitute only their own.

```json
{
  "class": {
    "class_uuid": "93f57d42-4b72-4529-8a02-6c9f7950dd9f",
    "name": "Mathematics 7",
    "room": "201",
    "meetings": [],
    "teacher_name": "Jordan Lee",
    "school_name": "Arbor Creek Middle School"
  },
  "can_edit": true,
  "shared": { "lesson_plans": true, "notes": true, "roster": true, "seating_chart": true },
  "reports": [],
  "lesson_plans": [],
  "notes": [],
  "students": [],
  "seating_charts": []
}
```

| Key | Present when | Contents |
|---|---|---|
| `lesson_plans` | `shared.lesson_plans` | [Lesson plans](#lesson-plan), by date |
| `notes` | `shared.notes` | [Notes](#note), newest first |
| `students` | `shared.roster` | [Students](#student), by name |
| `seating_charts` | `shared.seating_chart` | [Seating charts](#seating-chart) |

**Errors:** `404 Class not found.` for anyone else, including a substitute whose code has
expired or was revoked.

### Update a class

`PATCH /classes/{class_uuid}` (owner) with any of `name`, `room`, `meetings`. Sending
`meetings` replaces the whole schedule. **`200 OK`** with the same shape as create.

### Delete a class

`DELETE /classes/{class_uuid}` (owner). **`204 No Content`**. Deletes the class with its
plans, notes, students, seating charts, and reports. Any access code left with no classes
is revoked.

---

## Lesson plans

Owner only. Anyone else gets `404`.

`POST /classes/{class_uuid}/lesson-plans`, all fields required:

```json
{
  "title": "Introduction to Fractions",
  "content": "Warm-up on page 42, then group work...",
  "lesson_date": "2026-12-08"
}
```

**`201 Created`** with the [Lesson plan](#lesson-plan).

`PATCH /classes/{class_uuid}/lesson-plans/{lesson_plan_id}` with any of the three fields.
**`200 OK`**; `updated_at` changes.

`DELETE /classes/{class_uuid}/lesson-plans/{lesson_plan_id}`. **`204 No Content`**.

**Errors:** `400` invalid field, `404 Lesson plan not found.`

## Classroom notes

Owner only. Routines, rules, and anything else a substitute should know.

`POST /classes/{class_uuid}/notes` with `title` and `content` (both required).
**`201 Created`** with the [Note](#note).

`PATCH /classes/{class_uuid}/notes/{note_id}` with either field. **`200 OK`**.

`DELETE /classes/{class_uuid}/notes/{note_id}`. **`204 No Content`**.

**Errors:** `400` invalid field, `404 Note not found.`

## Students

Owner only. Each student belongs to one class.

`POST /classes/{class_uuid}/students`

| Field | Type | Required | Notes |
|---|---|---|---|
| `fullname` | string | yes | |
| `support_needs` | list of strings | no | Any of `plan`, `medical`, `behavior`, `language`, `learning` |
| `support_note` | string or null | no | Details about the support needs |
| `note` | string or null | no | A general note, shown on the student's card |

| `support_needs` value | Meaning |
|---|---|
| `plan` | IEP or 504 plan |
| `medical` | Medical or allergy |
| `behavior` | Behavior support |
| `language` | English learner |
| `learning` | Learning support |

```json
{
  "fullname": "Ben Ortiz",
  "support_needs": ["medical"],
  "support_note": "EpiPen in the nurse's office.",
  "note": "Sits by the window."
}
```

**`201 Created`** with the [Student](#student). Needs are returned in the order above,
whatever order they were sent in.

`PATCH /classes/{class_uuid}/students/{student_id}` with any field. Sending
`support_needs` replaces the list. **`200 OK`**.

`DELETE /classes/{class_uuid}/students/{student_id}`. **`204 No Content`**; the student's
seats are removed from every chart.

**Errors:** `400` invalid field or unknown need, `404 Student not found in this class.`

## Seating charts

Owner only. A chart is a named grid of `row_count` × `column_count` seats.

`POST /classes/{class_uuid}/seating-charts`

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | |
| `row_count` | integer | yes | 1 to 100 |
| `column_count` | integer | yes | 1 to 100; rows × columns at most 1,000 |
| `assignments` | list | no | `{ "student_id", "row", "column" }`, 1-based |

```json
{
  "name": "Default",
  "row_count": 5,
  "column_count": 6,
  "assignments": [
    { "student_id": 12, "row": 1, "column": 1 },
    { "student_id": 14, "row": 1, "column": 2 }
  ]
}
```

Every seat must be inside the grid, no seat holds two students, no student has two
seats, and every student must belong to this class. **`201 Created`** with the
[Seating chart](#seating-chart).

`PATCH /classes/{class_uuid}/seating-charts/{chart_id}` with any field. Sending
`assignments` replaces every seat. Shrinking the grid without sending `assignments` is
refused if it would leave out an occupied seat. **`200 OK`**.

`DELETE /classes/{class_uuid}/seating-charts/{chart_id}`. **`204 No Content`**.

**Errors:** `400` invalid grid or seat, `404 Seating chart not found.`

---

## Substitute reports

After covering a class, a substitute leaves a report for the teacher. A substitute with
an active code can write reports and edit or delete their own while the access lasts.
The teacher reads every report, even after access ends, and can delete them. Nobody
else sees reports.

### List reports

`GET /classes/{class_uuid}/reports`. The teacher gets all reports; a substitute gets their
own. Newest `report_date` first. **`200 OK`** with a list of [Reports](#report).

### Write a report

`POST /classes/{class_uuid}/reports` (substitute with access)

| Field | Type | Required |
|---|---|---|
| `report_date` | date | yes |
| `summary` | string | yes |
| `covered` | string or null | no |
| `student_notes` | string or null | no |
| `follow_up` | string or null | no |

```json
{
  "report_date": "2026-12-08",
  "summary": "Good day overall. Finished the warm-up and most of the group work.",
  "covered": "Pages 42-44",
  "student_notes": "Maya helped hand out materials.",
  "follow_up": "Group 3 needs to finish problem 6."
}
```

**`201 Created`** with the [Report](#report). The teacher is emailed, and replies to that
email go to the substitute. An email failure is logged and does not undo the report.

**Errors:** `403 Reports are written by the substitute covering a class.` (the teacher),
`404` no access.

### Edit or delete a report

`PATCH /classes/{class_uuid}/reports/{report_id}` (the author, while access lasts) with
any field. **`200 OK`**.

`DELETE /classes/{class_uuid}/reports/{report_id}` (the teacher, or the author while
access lasts). **`204 No Content`**.

**Errors:** `404 Report not found.`, including someone else's report.

### Mark reports read

`POST /classes/{class_uuid}/reports/read` (owner), no body. **`204 No Content`**. Clears the
class's `unread_report_count`.

---

## Access codes

An access code is the only thing that gives a substitute access to a class. It names
the classes, the categories shared, and a time window. A code looks like `K7QMX-3HTRP`:
ten characters from an alphabet without the look-alikes `0`, `O`, `1`, and `I`. Codes
are case-insensitive and ignore spaces and hyphens when redeemed.

### Code status

| Status | Meaning |
|---|---|
| `unused` | Not redeemed yet, and `ends_at` has not passed |
| `scheduled` | Redeemed, but the window has not started |
| `active` | Redeemed and inside the window: the substitute has access |
| `expired` | `ends_at` has passed |
| `revoked` | The teacher turned it off |

### Generate a code

`POST /access-codes` (teacher with a school), all fields required:

| Field | Type | Notes |
|---|---|---|
| `class_uuids` | list of strings | At least one; all must be the teacher's own classes |
| `starts_at` | datetime | With a timezone |
| `ends_at` | datetime | After `starts_at`, and in the future |
| `shared` | object | Exactly `lesson_plans`, `notes`, `roster`, `seating_chart`, each a boolean |

At least one category must be shared, and sharing `seating_chart` requires sharing
`roster` (a chart without names would be useless).

```json
{
  "class_uuids": ["93f57d42-4b72-4529-8a02-6c9f7950dd9f"],
  "starts_at": "2026-12-08T07:00:00-05:00",
  "ends_at": "2026-12-08T15:30:00-05:00",
  "shared": { "lesson_plans": true, "notes": true, "roster": true, "seating_chart": false }
}
```

**`201 Created`** with the [Access code](#access-code).

**Errors:** `400` invalid window or categories, `403 You do not own every selected class.`

### List codes

`GET /access-codes`. Teachers get the codes they generated, newest first; substitutes get
the codes they redeemed. **`200 OK`** with a list of [Access codes](#access-code).

### Email a code

`POST /access-codes/{access_code_id}/share` (teacher) with `{ "email": "dana@example.org" }`.

Only `unused` codes can be shared. Once emailed, **only the account with that address can
redeem the code**, and only if the account had that address when the code was sent. The
address is saved only after the email is actually sent. **`200 OK`** with the
[Access code](#access-code).

**Errors:**

| Status | Message |
|---|---|
| `409` | `Only unused codes can be shared.` |
| `409` | `This code was used or revoked while the email was being sent.` |
| `422` | `Our email service refused this address, so nothing was sent...` (for example a placeholder domain) |
| `502` | `The email could not be sent...` (server or network problem) |

### Revoke a code

`POST /access-codes/{access_code_id}/revoke` (teacher), no body. Revoking twice is
harmless. **`200 OK`** with the [Access code](#access-code). Access ends on the
substitute's next request.

### Redeem a code

`POST /access-codes/redeem` (substitute) with `{ "code": "k7qmx 3htrp" }`.

Each code is redeemed once. Access begins at `starts_at`, so a code can be redeemed early.
**`200 OK`** with the [Access code](#access-code) as the substitute sees it.

**Errors:**

| Status | Message |
|---|---|
| `400` | `An access code is required.` |
| `403` | `This code has been revoked.` |
| `403` | `This code has expired.` |
| `403` | `This code no longer includes any classes.` |
| `403` | `This code was emailed before you changed your email address...` |
| `404` | `Invalid access code.` (also for a code emailed to someone else, so the two look the same) |
| `409` | `This code has already been used.` |
| `429` | `Too many incorrect codes. Try again in 15 minutes.` |

---

## Support

These endpoints work with or without a session.

### Support info

`GET /support`

```json
{
  "email": "support@margivelle.com",
  "user": { "fullname": "Jordan Lee", "email": "jordan.lee@example.com" }
}
```

`user` is `null` when logged out; the app uses it to fill in the form.

### Contact support

`POST /support`

| Field | Type | Required | Notes |
|---|---|---|---|
| `subject` | string | yes | Up to 200 characters |
| `message` | string | yes | Up to 5,000 characters |
| `name` | string | when logged out | Ignored when logged in |
| `email` | string | when logged out | Ignored when logged in |
| `website` | string | no | Hidden honeypot field; leave it empty |

When logged in, the message is sent as the account, with its role and id attached.
The message is emailed to the support address with `Reply-To` set to the sender.
**`204 No Content`**.

**Errors:** `429` too many messages this hour, `502` the email could not be sent (the
message then does not count against the limit).

---

## Objects

### User

The logged-in user's own account.

```json
{
  "user_id": 1,
  "fullname": "Jordan Lee",
  "email": "jordan.lee@example.com",
  "email_verified": true,
  "role": "teacher",
  "school": {
    "name": "Arbor Creek Middle School",
    "address": "100 School Lane",
    "city": "Ann Arbor",
    "state": "MI",
    "zip_code": "48104"
  },
  "avatar_url": "/api/v1/avatars/3f6c...e1.png",
  "created_at": "2026-09-01T12:00:00Z",
  "email_changed_at": null,
  "preferences": {
    "theme": "system",
    "text_size": "default",
    "contrast": "standard",
    "motion": "system"
  },
  "notifications": { "request_updates": true, "new_requests": true },
  "privacy": { "show_photo": true }
}
```

`school` is `null` for substitutes and for teachers who have not been approved yet.
`avatar_url` is `null` without a photo.

### Meeting

One weekday a class meets. `period` and the times are optional; give both times or neither.

```json
{ "weekday": "mon", "period": 1, "start_time": "08:00", "end_time": "08:50" }
```

### Lesson plan

```json
{
  "lesson_plan_id": 7,
  "title": "Introduction to Fractions",
  "content": "Warm-up on page 42, then group work...",
  "lesson_date": "2026-12-08",
  "created_at": "2026-12-05T20:14:00Z",
  "updated_at": "2026-12-05T20:14:00Z"
}
```

### Note

```json
{
  "note_id": 4,
  "title": "Bathroom passes",
  "content": "One student at a time; the pass hangs by the door.",
  "created_at": "2026-12-05T20:14:00Z",
  "updated_at": "2026-12-05T20:14:00Z"
}
```

### Student

```json
{
  "student_id": 12,
  "fullname": "Ben Ortiz",
  "support_needs": ["medical"],
  "support_note": "EpiPen in the nurse's office.",
  "note": "Sits by the window."
}
```

### Seating chart

```json
{
  "seating_chart_id": 2,
  "name": "Default",
  "row_count": 5,
  "column_count": 6,
  "assignments": [
    { "student_id": 12, "student_name": "Ben Ortiz", "row": 1, "column": 1 }
  ]
}
```

### Report

```json
{
  "report_id": 5,
  "author_name": "Dana Whitfield",
  "report_date": "2026-12-08",
  "summary": "Good day overall.",
  "covered": "Pages 42-44",
  "student_notes": null,
  "follow_up": null,
  "mine": false,
  "read": true,
  "created_at": "2026-12-08T20:40:00Z",
  "updated_at": "2026-12-08T20:40:00Z"
}
```

`mine` is `true` for the substitute who wrote it. `read` is whether the teacher has
opened the class's reports since it was written.

### School request

```json
{
  "request_id": 9,
  "school": { "school_id": 1, "name": "Arbor Creek Middle School" },
  "message": "I teach 7th grade math in Room 114.",
  "status": "pending",
  "created_at": "2026-12-05T18:00:00Z",
  "decided_at": null,
  "decision_reason": null,
  "teacher": {
    "fullname": "Elena Marsh",
    "email": "elena@example.org",
    "avatar_url": null
  }
}
```

`status` is `pending`, `approved`, or `rejected`. `teacher` is included only for
administrators. Neither side sees which administrator decided.

### Access code

As a teacher sees it:

```json
{
  "access_code_id": 21,
  "code": "K7QMX-3HTRP",
  "classes": [
    {
      "class_uuid": "93f57d42-4b72-4529-8a02-6c9f7950dd9f",
      "name": "Mathematics 7",
      "room": "201",
      "meetings": []
    }
  ],
  "starts_at": "2026-12-08T12:00:00Z",
  "ends_at": "2026-12-08T20:30:00Z",
  "shared": { "lesson_plans": true, "notes": true, "roster": true, "seating_chart": false },
  "status": "unused",
  "recipient_email": null,
  "substitute_name": null,
  "substitute_avatar_url": null,
  "created_at": "2026-12-07T21:05:00Z",
  "redeemed_at": null,
  "revoked_at": null
}
```

A substitute sees the same object without `code`, `recipient_email`, and
`substitute_avatar_url`, and with `teacher_name` added.

---

## Example session with curl

A cookie jar keeps the session between requests. These use the demo data from
`./bin/margivelle_db reset` on a local server.

```bash
API=http://localhost:8000/api/v1
JAR=$(mktemp)

# Log in as a demo teacher
curl -s -c "$JAR" -H "Content-Type: application/json" \
  -d '{"email": "jordan.lee@example.com", "password": "password123"}' \
  "$API/accounts/sessions"

# List their classes
curl -s -b "$JAR" "$API/classes"

# Generate a code for one class, sharing plans and notes for one day
curl -s -b "$JAR" -H "Content-Type: application/json" \
  -d '{
        "class_uuids": ["<class_uuid from the list>"],
        "starts_at": "2026-12-08T07:00:00-05:00",
        "ends_at": "2026-12-08T15:30:00-05:00",
        "shared": {"lesson_plans": true, "notes": true, "roster": false, "seating_chart": false}
      }' \
  "$API/access-codes"

# Log out
curl -s -b "$JAR" -X DELETE "$API/accounts/sessions"
```
