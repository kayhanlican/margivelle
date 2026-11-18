# Test Failures and Further Bug-Hunting Plan

**Project:** Substitute Handoff  
**Evidence date:** November 17, 2026  
**Latest pytest run:** 215 cases; **188 passed, 27 failed**, no skipped cases.

**Latest complete Cypress run before simple examples:** 26 browser cases;
**23 passed, 3 failed**, no skipped cases.

**Simple-example follow-up:** six additional cases in `simple_tests.cy.js` all
passed in a separate run. No new bugs were found; the full 32-case suite has not
been rerun together.

**Status:** All findings remain unresolved. No application fixes were made.

## Current investigation status

The investigation has reproduced **17 distinct issue families**, with repeated
examples grouped together. **Twelve are reproduced product defects**, two are
test-infrastructure defects, and three remain qualified findings awaiting
rule/product-impact review (2, 3, and 4). None has been fixed. The product-defect
count excludes both infrastructure defects and those three qualified findings.
Some are low-frequency robustness boundaries or low-severity UI defects; the
entries state their practical limits and reproduction conditions.

| Issue | Finding | Evidence classification |
| --- | --- | --- |
| 1 | Classroom direct links return 404 | Reproduced routing defect |
| 2 | Class create/edit limits differ | Reproduced inconsistency; agree intended limits |
| 3 | Blank room normalization differs | Reproduced discrepancy; user impact unverified |
| 4 | Account APIs accept malformed emails | Reproduced acceptance; confirm email policy |
| 5 | API bypasses the signup UI's eight-character password minimum | Reproduced policy mismatch |
| 6 | Oversized integer input raises exceptions | Reproduced request-handling defect |
| 7 | UTC conversion overflows at year boundaries | Reproduced date-conversion defect |
| 8 | Subsecond window truncation produces HTTP 500 | Reproduced precision/storage defect |
| 9 | Error teardown commits partial authentication writes | Reproduced with controlled fault injection |
| 10 | Historical years lose padding and break ordering | Reproduced platform-dependent serialization defect |
| 11 | Teacher navigation links target absent sections | Reproduced using actual React-rendered markup |
| 12 | Combined runner references missing server script | Reproduced infrastructure configuration defect |
| 13 | Cypress seed task invokes missing database script | Reproduced task failure in a disposable copy |
| 14 | Unpaired Unicode surrogates raise encoding exceptions | Reproduced Unicode request-handling defect |
| 15 | Substitute help describes the working seating API as unconnected | Reproduced user-facing content defect |
| 16 | Redemption silently hides a failed dashboard refresh | Reproduced in a browser under an injected GET failure |
| 17 | Pending note save discards additional typing | Reproduced in a browser with a delayed save response |

For example, the three malformed signup email inputs count as one finding, the
three oversized-integer endpoint failures count as one, and the two partial-write
failures count as one. These are evidence-based groupings, not a completed
root-cause analysis of fixes.

## How the tests were executed

The tests use Flask's test client and a fresh temporary SQLite database for each
case. They load the real schema with independent fixture users and classes.
They do not reset or modify the demo database. Additional tests render the actual
React dashboards using installed Node/Babel/React dependencies and inspect their
markup. Another invokes the real Cypress seed task against a disposable copy.
The separate Cypress suite now executes the real application in headless Chrome
against a temporary database and temporary frontend build. Visual layout,
keyboard accessibility, mobile compatibility, and deferred workflows still need
their own coverage; see [the browser checklist](tests/cypress/COVERAGE.md).

Run the Python suite from the repository root:

```bash
env/bin/python -m pytest -q --tb=short
```

Run the separate isolated browser suite:

```bash
node tests/cypress/run.mjs
```

The verified complete browser run is
`tests/cypress/artifacts/2026-11-17T22-34-55.757Z/`: it contains `results.json`,
`server.log`, videos for all four specs, and screenshots of all three failures.
These local generated artifacts are ignored by Git. `artifacts/latest.json`
points to the latest completed run; a later invocation may replace that pointer.
The browser failures are existing issue 1 and new issues 16–17, not three new bugs.

Run only the failing exploratory cases with individual case names:

```bash
env/bin/python -m pytest -m exploratory -v --tb=short
```

The issue entries identify their test files. `exploratory` is a test marker,
not an expected-failure exemption: all failures remain visible and cause a
nonzero exit code. The full run's XML evidence was saved to
`/tmp/substitute-handoff-tests.xml`, with terminal output at
`/tmp/substitute-handoff-tests.log`; these are temporary local artifacts.
The 27 failing parameter cases group into the 15 entries below, rather than
representing 27 unique bugs. Ruff checks pass for the Python tests, and the Node
render helper passes its formatting check.

## 1. Classroom refresh and direct navigation return 404

**Associated test:** `test_classroom_deep_link_serves_application_shell`  
**Type:** System / routing integration  
**Failing cases:** 1  
**Status:** Reproduced defect; unresolved. Owner: unassigned.

**Test procedure:** Request the fixture classroom page directly at
`/classes/00000000-0000-4000-8000-000000000001`. This represents the request made
when refreshing a classroom URL or opening it in another tab.

**Expected:** HTTP 200 containing the React application shell, allowing React to
resolve the classroom page and enforce the appropriate signed-in state.

**Actual:** HTTP **404**. The test fails before checking the shell contents.

**Explanation:** React defines the classroom page, but Flask's app-shell routes
do not include `/classes/<uuid>`. Client-side navigation and direct page requests
therefore follow different paths. The test proves the server routing failure;
it does not execute React to verify client-side navigation.

**Impact:** Refreshing or sharing a classroom link can interrupt the workflow.

**Suggested remediation for later:** Add an appropriate app-shell route and keep
API authorization checks in place. No change has been made.

## 2. Class creation and editing apply different field limits

**Associated test:** `test_creation_and_editing_enforce_the_same_limits`  
**Parameters:** `period=21`; `room="x" * 101`  
**Type:** Integration / validation  
**Failing cases:** 2  
**Status:** Inconsistency reproduced; intended limits need agreement. Unresolved.
Owner: unassigned.

**Test procedure:** As the owning teacher, first attempt to create a class with
each value. Then PATCH an existing classroom using the same value.

**Expected by the test:** Both operations reject the value with HTTP 400, using
creation's documented rules: period 1–20 and room length at most 100 characters.
Rejected edits should preserve existing data.

**Actual:** Creation returns **400**, while editing returns **200** for both
inputs. Source inspection shows the edit validator allows any positive integer
period and room strings up to 200 characters, and the handler saves those values.
The test stops at the unexpected status assertion, before its preservation check.

**Explanation:** Creation and editing have separate validation functions with
different limits. This is one validation-consistency issue family, with two
independently reproducible examples.

**Impact:** Users can save values through editing that they cannot enter when
creating a class. The intended rules are unclear.

**Suggested remediation for later:** Agree the limits, then share validation
between creation and editing. Do not choose the stricter rule solely to make the
test pass.

## 3. Blank room values are stored inconsistently

**Associated test:** `test_blank_room_normalizes_consistently_on_edit`  
**Type:** Integration / data normalization  
**Failing cases:** 1  
**Status:** Inconsistency reproduced; product impact needs verification.
Unresolved. Owner: unassigned.

**Test procedure:** Create a class with `room=" "`, then edit an existing class
to the same whitespace-only value and read that classroom back.

**Expected by the test:** Both operations normalize an absent room to JSON `null`.

**Actual:** Creation returns `room: null`; reading the edited class returns
`room: ""`.

**Explanation:** Editing strips the whitespace but preserves the resulting empty
string. Creation converts that empty string to `None`/SQL NULL.

**Impact:** API consumers receive two representations of an absent room.
No incorrect display or downstream failure has yet been demonstrated; investigate
that before counting this as a substantial user-facing bug.

**Suggested remediation for later:** Choose one missing-value representation and
normalize both paths consistently.

## 4. Account APIs accept malformed email addresses

**Associated tests:**

- `test_signup_rejects_obviously_malformed_email`, using `not-an-email`,
  `@example.com`, and `person@`.
- `test_account_edit_rejects_obviously_malformed_email`.

**Type:** Integration / validation  
**Failing cases:** 4  
**Status:** Acceptance reproduced; confirm the required email policy. Unresolved.
Owner: unassigned.

**Test procedure:** Submit otherwise valid signup requests using each malformed
address. Separately, sign in as the teacher and PATCH that account's email to
`not-an-email`.

**Expected by the tests:** HTTP 400, no new account on invalid signup, and the
original account email preserved on an invalid edit.

**Actual:** Signup returns **201** for all three examples. Account editing returns
**200**. The tests fail at those status assertions; their later database/account
preservation assertions are not reached. Inspection of the API handlers confirms
that these success paths write the supplied addresses.

**Explanation:** Backend checks require nonempty strings but do not check email
structure. The signup UI uses an email input, which does not protect direct API
requests or other clients.

**Impact:** An account can contain an address that cannot serve as an email
contact. No email-delivery feature was exercised, so do not claim a failed
notification or recovery message from these tests.

**Suggested remediation for later:** Define an email policy and apply it on both
account creation and editing. Treat the three signup examples as one finding;
creation and editing may also reasonably share one report.

## 5. Signup API bypasses the UI's eight-character password minimum

**Associated tests:** `test_signup_rejects_whitespace_only_password` in
`tests/test_bug_probes.py` and
`test_api_enforces_the_signup_forms_eight_character_minimum` in
`tests/test_additional_bug_probes.py`.  
**Type:** Integration / validation  
**Failing cases:** 3  
**Status:** Reproduced browser/API policy mismatch; unresolved. Owner: unassigned.

**Test procedure:** POST a valid name and email with `password="   "` directly to
the signup API. Follow-up tests submit `"x"` and `"1234567"` as passwords.

**Expected:** HTTP 400 for passwords below eight characters. This expectation is
grounded in the signup form's `minLength={8}`, submission check, and visible
“Must be at least 8 characters” hint. Rejecting all-whitespace passwords of eight
or more characters remains a separate policy question and was not tested here.

**Actual:** HTTP **201** for all three inputs, indicating account creation succeeded.

**Explanation:** The API tests whether the password string is nonempty. Three
spaces or a single letter satisfy that check. The backend does not enforce the
minimum explicitly imposed by the signup UI.

**Impact:** Direct API clients can create accounts with passwords that the normal
signup form would reject. The current test does not attempt a subsequent login
with the whitespace-only password.

**Suggested remediation for later:** Agree and enforce the same password policy
on the server and client. Do not silently trim passwords during authentication.

## 6. Oversized integer inputs raise unhandled exceptions

**Associated test:**
`test_oversized_integer_input_is_rejected_without_server_exception`  
**Type:** Integration / robustness validation  
**Failing cases:** 3  
**Status:** Reproduced defects; unresolved. Owner: unassigned.

| Parameter | Request | Input |
| --- | --- | --- |
| `class_edit` | PATCH a teacher-owned classroom | `period = 2**100` |
| `student_enroll` | POST to that classroom's `/students` collection | `student_id = 2**100` |
| `code_create` | POST `/api/v1/access-codes` with a valid future window | `class_ids = [2**100]` |

Here `2**100` means the JSON integer `1267650600228229401496703205376`.

**Expected:** A controlled HTTP 400 response, rather than an unhandled exception.

**Actual in all three cases:**

```text
OverflowError: Python int too large to convert to SQLite INTEGER
```

**Explanation:** Python accepts integers larger than SQLite's integer range.
These paths validate type/positivity but allow a value that fails when bound to a
SQL statement. Existing SQLite-error handlers do not catch this `OverflowError`.

Flask's test mode propagates the exception to pytest. An HTTP 500 response in a
non-debug deployment is the expected consequence, but that deployment response
was not separately measured. The tests stop at the exception and do not establish
whether every affected request leaves the database unchanged.

**Impact:** Malformed client input interrupts request processing instead of
producing a useful validation response. No process crash or broader denial of
service was established.

**Suggested remediation for later:** Validate bounded integers before SQL binding
and verify rejected requests leave no partial writes. These three paths share
the same failure mechanism and are conservatively grouped together.

## 7. UTC normalization overflows on boundary-year timezone offsets

**Associated test:** `test_out_of_range_utc_conversion_returns_client_error` in
`tests/test_additional_bug_probes.py`. Two failing parameter cases, one issue.
**Type:** Integration / input robustness. **Status:** Reproduced, unresolved.
**Owner:** Unassigned.

**Reproduction:** As a teacher, POST an access-code request with a valid selected
class and either start timestamp `0001-01-01T00:00:00+01:00` or
`9999-12-31T23:59:59-01:00`. Use end `2099-01-02T00:00:00Z`.

**Expected:** HTTP 400 explaining that the instant is outside the supported range
(or otherwise invalid), without an unhandled exception or database writes.
**Actual:** `OverflowError: date value out of range` escapes from
`parsed.astimezone(UTC)` before normal request validation finishes.

**Cause:** Parsing succeeds in the local offset, but conversion crosses Python's
minimum or maximum year. The conversion sits outside the parser's exception
handler. This is a date arithmetic defect, separate from SQLite integer binding
in issue 6. Impact is an unhandled request failure; no wider outage was shown.
**Future action:** Reject unsupported UTC instants during validation. No fix made.

## 8. Subsecond access windows collapse and return HTTP 500

**Associated test:** `test_valid_subsecond_window_does_not_collapse_to_database_error`
in `tests/test_additional_bug_probes.py`. **Type:** Integration / precision
boundary. **Status:** Reproduced, unresolved. **Owner:** Unassigned.

**Reproduction:** POST a teacher-owned class with start
`2099-01-01T12:00:00.100000Z` and end `2099-01-01T12:00:00.900000Z`.
**Expected:** Either preserve the positive 0.8-second interval or explicitly
reject unsupported precision with HTTP 400. **Actual:** HTTP **500**, message
`Unable to generate access code.` The log shows a failed
`access_ends_at > access_starts_at` database check.

**Cause:** API validation compares full-precision datetimes, but database
serialization drops the fractions. Both values become `2099-01-01 12:00:00`.
The test demonstrates the error; it does not assert that subsecond windows must
be a supported product feature. **Future action:** Align accepted precision with
storage precision. No fix made.

## 9. Request teardown commits partial authentication changes after failure

**Associated tests:**
`test_failed_login_session_insert_does_not_delete_existing_session` and
`test_failed_signup_session_generation_leaves_no_orphaned_user` in
`tests/test_additional_bug_probes.py`. **Type:** Integration / fault injection /
transaction atomicity. **Status:** Reproduced, unresolved. **Owner:** Unassigned.

**Reproduction A:** Sign in successfully. In the disposable test database, install
a trigger that aborts the next session insertion. Attempt replacement login from
the same cookie jar. After the failure, query the database independently.
**Expected:** The unsuccessful replacement login rolls back deletion of the
original session. **Actual:** The original session record is gone.

**Reproduction B:** During signup, allow UUID generation for the password salt but
inject a failure generating the session UUID after the user insertion.
**Expected:** The incomplete signup leaves no account. **Actual:** A query after
request teardown finds the newly inserted account, despite the exception.

**Cause:** `model.close_db` commits whenever it closes the request connection,
including exception teardown. Authentication operations lacking complete
rollback coverage can therefore persist earlier writes. Both manifestations are
one transaction-lifecycle issue, not two unique bugs. The injected storage/UUID
failures are intentional test conditions; the unintended persisted data is the
defect. **Future action:** Make teardown and multi-write authentication operations
preserve atomicity under errors. No fix made.

## 10. Historical years lose padding and break timestamp ordering

**Associated tests:** `test_old_year_is_stored_in_sortable_four_digit_format` and
`test_sqlite_datetime_preserves_chronological_order_for_supported_years` in
`tests/test_additional_bug_probes.py`. **Type:** Unit / integration / serialization
boundary. **Status:** Reproduced on this platform, unresolved. **Owner:** Unassigned.

**Reproduction:** Convert `0999-01-01T00:00:00Z` with the existing serialization
helper, or create a code beginning then and ending `2099-01-01T00:00:00Z`.
**Expected:** Preserve four-digit year ordering, or reject historical start dates
with a controlled client error if the product restricts supported years.
**Actual:** The helper emits `999-01-01 00:00:00`. That string sorts after a 2026
timestamp. Creating the code returns HTTP **500** because the database sees the
2099 end as lexically earlier than the unpadded start.

**Cause:** This platform's `strftime('%Y')` does not pad years below 1000, although
the API parser accepts them and SQL relies on sortable timestamp text. This is
separate from fractional precision loss and timezone conversion overflow.
**Impact:** Low-frequency boundary input produces incorrect serialization and a
server error. **Future action:** Define the supported year range and guarantee
fixed-width serialization. No fix made.

## 11. Teacher dashboard navigation targets absent sections

**Associated test:** `test_teacher_navigation_links_have_real_destinations` in
`tests/test_navigation.py`. **Type:** UI markup / navigation integration.
**Status:** Reproduced, unresolved. **Owner:** Unassigned.

**Reproduction:** Render the actual `TeacherDashboard.jsx` component with React
and its router context, collect its sidebar fragment links, and check whether the
rendered page contains an element with each destination ID.

**Expected:** Each visible section link points to an existing section or uses a
working route/action. **Actual:** `Lesson Plans` links to `#lesson-plans`,
`Classroom Notes` to `#classroom-notes`, and `Seating Charts` to `#seating-charts`;
all three destination elements are absent. The other two dashboards pass the
same destination checks.

**Explanation:** The sidebar advertises section navigation without rendering
those sections. All three broken links are one navigation issue family. This
test executes the real React component through server-side rendering; it does
not execute effects or click handlers in a browser. Source inspection confirms
these links have no click handler and no matching section IDs.

**Impact:** Users selecting these items do not reach the advertised materials.
**Future action:** Connect the links to the appropriate classroom/resource
workflow or remove unavailable navigation. No fix made.

## 12. Combined test runner references a nonexistent server script

**Associated test:** `test_combined_runner_references_an_existing_start_command`
in `tests/test_runner_configuration.py`. **Type:** Infrastructure / configuration
validation. **Status:** Reproduced missing target, unresolved. **Owner:** Unassigned.

**Reproduction:** Parse the real `start-server-and-test` command from
`bin/substitute_handoff_test` and resolve its configured server executable.
**Expected:** A real executable script. **Actual:** The command targets
`./bin/substitute_handoffrun`, which does not exist. The available script is
`bin/substitute_handoff_run`.

**Impact:** The combined runner cannot launch its server after preceding checks
complete. The test does not claim that lint succeeds first, nor does it launch
the application or modify the script. **Future action:** Correct the configured
path and verify the complete runner after the bug-recording work. No fix made.

## 13. Cypress seed task invokes a nonexistent database script

**Associated test:** `test_cypress_seed_task_runs_against_disposable_database` in
`tests/test_runner_configuration.py`. **Type:** Infrastructure / task integration.
**Status:** Reproduced, unresolved. **Owner:** Unassigned.

**Reproduction:** Copy `bin/` and `sql/` to a temporary directory. Import the real
Cypress configuration, capture the task registered by `setupNodeEvents`, and call
its `seedDb` function with `PWD` pointing to the disposable copy.

**Expected:** Successful fixture initialization using an existing database script.
**Actual:** The real task rejects with **ENOENT**, reporting
`spawn <temporary-directory>/bin/chat485db ENOENT`.

**Explanation:** The task is configured for an old project's filename. This is
independent of issue 12: fixing server startup would still leave seeding broken.
**Impact:** Browser tests depending on `cy.task('seedDb')` cannot initialize their
data. No browser launch was needed to reproduce the task failure, and the demo
database was not reset. **Future action:** Correct the task executable and retain
isolated test database setup. No fix made.

## 14. Malformed Unicode strings cause unhandled encoding exceptions

**Associated test:**
`test_unpaired_unicode_surrogate_is_rejected_without_server_exception` in
`tests/test_additional_bug_probes.py`. Two failing cases, one issue family.
**Type:** Integration / malformed-input robustness. **Status:** Reproduced,
unresolved. **Owner:** Unassigned.

**Reproduction:** Send a JSON string containing an escaped unpaired high
surrogate, for example `"password\ud800"` as a signup password or
`"Malformed \ud800"` as a classroom-note title. These are raw JSON escape sequences;
ordinary text such as emoji is not the failing input.

**Expected:** A controlled client error for malformed Unicode, rather than an
unhandled exception. **Actual:** Both requests raise
`UnicodeEncodeError: 'utf-8' codec can't encode character '\ud800' ... surrogates not allowed`.
The signup error occurs while encoding the password for hashing; the note error
occurs while SQLite encodes the title.

**Explanation:** JSON decoding permits the escape into a Python string, and
current string validators do not reject or handle non-encodable surrogate code
points. This is distinct from integer range and datetime conversion failures.
The tests stop at the exception; the later no-write checks are not reached.
**Impact:** A malformed API request produces an unhandled error instead of useful
validation feedback. No broader service outage was established.
**Future action:** Handle invalid Unicode scalar sequences at the input boundary.
No fix made.

## 15. Substitute dashboard incorrectly says seating charts are unavailable

**Associated test:**
`test_substitute_resources_do_not_describe_working_seating_api_as_unavailable`
in `tests/test_navigation.py`. **Type:** API/UI integration / help-text accuracy.
**Status:** Reproduced, unresolved. **Severity:** Low. **Owner:** Unassigned.

**Reproduction:** Create a seating chart as its classroom's teacher, grant access
using a code, and retrieve the classroom as the substitute. Verify that the API
returns the chart. Render the real substitute dashboard and inspect its Resources
section.

**Expected:** The dashboard accurately describes the available seating charts,
for example by directing the substitute to open a shared classroom.
**Actual:** The substitute successfully reads the chart, but the dashboard says:
“Student seating arrangements will be available when the seating-chart API is
connected.”

**Explanation:** The user-facing help text was not updated when seating-chart
support became functional. This is separate from the teacher's broken sidebar
destinations: it is misleading copy on another dashboard, not a navigation target
failure. The test proves backend availability and inspects actual React-rendered
text; it does not click through the interactive classroom UI.
**Impact:** Substitutes may incorrectly assume available seating information is
not implemented. **Future action:** Update the guidance to match the available
workflow. No fix made.

## 16. Successful redemption silently hides a failed dashboard refresh

**Associated test:** `explains a dashboard refresh failure after successful redemption`
in `tests/cypress/e2e/handoff.cy.js`. **Type:** Cypress browser / network-failure
recovery. **Status:** Reproduced in headless Chrome, unresolved. **Owner:** Unassigned.

**Reproduction:** Sign in as a substitute and load the dashboard with no grants.
Redeem a valid teacher-created code, allowing the real POST to succeed. Make only
the subsequent GET `/api/v1/classes` return HTTP 500. Inspect the database and UI.

**Expected:** Preserve the successful redemption and clearly explain that the
classroom list could not refresh, with a usable retry path. A failed refresh
should not silently present the stale empty list as the current result.
**Actual:** The database has the new membership, but no error notice appears.
The page displays the successful access message alongside “No classrooms
currently available.” The test fails waiting for a visible error notice.

**Cause:** `loadDashboard(true)` catches failures without setting an error, and
redemption uses that silent refresh path. The normal Refresh button exists, but
the user is not told the displayed list is stale or that retry is needed.
**Impact:** A substitute can believe the redeemed code failed to grant classroom
access, despite successful server-side redemption. The deliberate GET failure is
the test condition; the missing feedback and misleading stale state are the bug.
**Future action:** Surface post-redemption refresh failures separately from the
redemption result. No application fix was made.

## 17. Edits typed during an in-flight note save are silently discarded

**Associated test:** `does not silently discard typing permitted while a save is pending`
in `tests/cypress/e2e/recovery.cy.js`. **Type:** Cypress browser / slow-network
data preservation. **Status:** Reproduced in headless Chrome, unresolved.
**Owner:** Unassigned.

**Reproduction:** Start creating a classroom note with content `Original draft`.
Send the real save request but delay delivery of its response by two seconds.
While the button says Saving, append ` with additional typing` in the still-enabled
content field. Let the original request finish.

**Expected:** Either prevent further editing while submission is pending, or
preserve/clearly account for text entered afterward. User-entered text should not
silently disappear when the earlier save finishes.
**Actual:** The content field accepts the appended text. The editor then closes,
and the displayed saved note contains only `Original draft`. The added text is
absent, with no notice or retained draft. The failure screenshot shows the saved
original content and the successful typing action preceding the response.

**Cause:** The regular classroom editor leaves its inputs enabled while saving.
The parent closes the editor after the earlier payload succeeds, discarding the
newer component state. This differs from the deferred two-tab conflict feature:
it loses input within one editor during one request. The seating-chart editor
already disables its fields while saving.
**Impact:** Slow requests can cause silent loss of newly typed instructions.
**Future action:** Preserve pending edits or prevent editing until the current
save completes. No application fix was made.

## Remaining test opportunities

The table below retains suggested follow-up areas. Clearly unimplemented teacher
request, admin-management, revocation, automatic-expiration hiding, and two-tab
conflict workflows are now explicitly **deferred**, per the user's scope decision;
see [DEFERRED_FEATURES.md](DEFERRED_FEATURES.md). Their absence is not being counted
as newly discovered bugs. The coverage checklist distinguishes deferred features
from implemented workflows that remain untested in a browser.

| Priority | Test area and proposed procedure | Success criteria / failure to capture |
| --- | --- | --- |
| 1 | **Teacher access requests:** Fill out and submit the request form; inspect network requests and whether an administrator can retrieve the request. The source explicitly says the form is not connected. | If this workflow is in scope, the request is saved and available for review. Capture the actual notice and lack of submission; do not describe a request as delivered. |
| 2 | **Administrator management:** Exercise each management workflow promised by the team's requirements. The dashboard contains “Coming soon” placeholders. | Required operations work and persist. A declared future feature is a scope gap only if it was required for this release. Group placeholder controls by the underlying missing feature. |
| 3 | **Withdraw substitute access:** Redeem a code, then attempt the intended teacher/admin revocation workflow. Refresh as the substitute and request the classroom API again. | The authorized owner can revoke a grant and subsequent reads are denied. Revocation fields are checked, but an API revocation endpoint is currently absent. Confirm the intended requirement. |
| 4 | **Network-failure recovery beyond the first suite:** Extend the passing note/lesson/chart/redemption recovery checks to roster changes and class creation. | Current coverage and the two newly found browser bugs are recorded above. These additional forms remain untested. |
| 5 | **Access expires while a page is open:** Open a classroom as a substitute with a short valid grant; after expiration, navigate and trigger fresh requests. | Fresh requests deny access and the UI explains the expired state. Previously rendered text alone is not evidence that the backend still permits access. |
| 6 | **Timezone and daylight-saving UI:** Create windows around clock changes and compare teacher input, API timestamps, and substitute display. | The displayed interval represents the intended instants; invalid/ambiguous local times are handled clearly. Existing tests cover UTC conversion, not browser date controls. |
| 7 | **Keyboard, modal, and mobile workflows:** Tab through login, code generation, classroom edits, and seating dialogs at narrow viewport widths. | Focus remains visible and usable, dialogs can be exited, and required controls are reachable. Capture specific reproducible problems, rather than a generic “accessibility issue.” |
| 8 | **Concurrent content edits:** Use two teacher browser tabs to edit the same note/chart; save conflicting changes. | Behavior matches the agreed conflict policy and users understand whether changes were overwritten. Last-write-wins is not automatically a defect without that policy. |
| 9 | **Resource mutation after read access:** With a valid substitute grant, directly PATCH/DELETE existing notes, students, and charts; try mismatched parent-class/item IDs as another teacher. | Writes are denied and all rows remain unchanged. Existing tests cover many permission cases, but not every role × resource × update/delete combination. |

Further bug hunting should prioritize implemented but untested workflows such
as roster editing, class creation, initial-load failures, and keyboard/mobile
behavior. Deferred teacher requests, administration, and revocation workflows
can receive acceptance tests after implementation. Do not count their known
absence, speculative failures, or repeated input examples as additional bugs.

## Preparing the Assignment 5 submission

For each accepted finding, record its associated test, reproducible steps,
expected and actual results, status, and the teammate responsible for addressing
it. The owner fields above remain unassigned because no team assignments were
provided. Suggested remediation is a future plan, not work already completed.

Assignment 5 also requires at least 10 diverse test descriptions with their
creators/runners and a summary of at most one page. This evidence report does not
replace those remaining submission sections.
