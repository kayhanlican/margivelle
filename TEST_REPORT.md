# Assignment 5 — Test Descriptions

**Project:** Substitute Handoff

**Evidence date:** November 17, 2026

The following tables use all five fields from Appendix A of
[Assignment 5](<assignment_documents/05 - Testing and Debugging Report.pdf>).
The first **22 test descriptions cover all 17 findings** referenced in
[BUG_REPORT.md](BUG_REPORT.md). Two final sections add **six simple browser tests
and six simple backend tests**, bringing this document to **34 test descriptions**. Parameter
variations are listed within their description rather than presented as
unrelated tests.

The recorded runs contain 27 failing pytest parameter cases and three failing
Cypress cases associated with these reports. Twelve additional passing-workflow
examples are described in the final two sections; other passing tests from the larger suites
are outside this document's scope. Recorded results
below are historical observations, not a claim that the tests were rerun when
this document was created. No application defects were fixed.

Tests linked to bug reports 2–4 use expectations requiring confirmation of the
intended rules or product impact. Their observed discrepancies are preserved
without presenting those expectations as settled requirements. Clearly
unimplemented [deferred workflows](DEFERRED_FEATURES.md) are excluded.

Tests were created through Codex-assisted development using the team's project
and requirements. A responsible team member must still be assigned to run and
verify each test; no names have been invented.

## Test 01 — Classroom Page Routing

| Field | Details |
| --- | --- |
| Test Name | Direct classroom page requests serve the application shell |
| Type (circle at least one) | Integration; System |
| Description | Check Flask's handling of a valid `/classes/<uuid>` page URL, representing a bookmark or refresh request. Request the fixture classroom page and inspect the status and returned shell. Implementation: `test_classroom_deep_link_serves_application_shell` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **1**. Recorded result: **Failed**, because the server returns HTTP 404 before shell inspection. |
| Results that dictate success | The request returns HTTP 200 and includes the application shell needed to mount the React classroom page. Protected classroom data continues to be governed by API authorization. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 02 — Bookmarked Classroom in a Browser

| Field | Details |
| --- | --- |
| Test Name | A signed-in teacher can open a bookmarked classroom URL |
| Type (circle at least one) | System; UI/UX |
| Description | Authenticate as the fixture teacher, open the classroom URL directly in headless Chrome, and check for the classroom heading. This reproduces the routing problem through an actual browser rather than only an HTTP test client. Implementation: Cypress case `loads a bookmarked classroom URL instead of a server 404 [existing bug 1]` in [auth-navigation.cy.js](tests/cypress/e2e/auth-navigation.cy.js). Associated bug: **1**. Recorded result: **Failed**; the classroom heading never appears on the server's 404 page. |
| Results that dictate success | Direct navigation loads the teacher's Math classroom and displays its heading. The page must work without first navigating from the dashboard. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 03 — Consistent Class Field Limits

| Field | Details |
| --- | --- |
| Test Name | Class creation and editing enforce consistent field limits |
| Type (circle at least one) | Integration; Validation |
| Description | As the owning teacher, try creating a class with period 21 and, separately, a 101-character room name. Submit the same values when editing an existing class and compare the outcomes and saved data. Implementation: `test_creation_and_editing_enforce_the_same_limits` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **2**. Recorded result: **Both cases failed**: creation rejects the values, while editing accepts them. The intended shared limits require team agreement. |
| Results that dictate success | Under the current test expectation, both operations reject the out-of-limit values with HTTP 400 and leave the existing class unchanged. If the team agrees different limits, update the acceptance rule consistently for both operations before evaluating the test. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 04 — Blank Room Normalization

| Field | Details |
| --- | --- |
| Test Name | Blank classroom rooms have a consistent representation |
| Type (circle at least one) | Integration; Validation |
| Description | Create a class with a whitespace-only room, edit another class to the same input, and read the edited class back. Compare how an absent room is represented. Implementation: `test_blank_room_normalizes_consistently_on_edit` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **3**. Recorded result: **Failed**: creation uses `null`, while editing returns an empty string. User-visible impact remains unverified. |
| Results that dictate success | Both paths normalize the blank input to the team's agreed missing-value representation. The current test expects `null` for both creation and subsequent classroom reads. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 05 — Malformed Email at Signup

| Field | Details |
| --- | --- |
| Test Name | Signup rejects malformed email addresses |
| Type (circle at least one) | Integration; Validation |
| Description | Submit otherwise valid signup requests using `not-an-email`, `@example.com`, and `person@`. Check the response and whether the number of accounts changes. Implementation: `test_signup_rejects_obviously_malformed_email` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **4**. Recorded result: **All three cases failed**, returning HTTP 201 instead of the proposed rejection. The team must confirm the required email policy. |
| Results that dictate success | Each address is rejected with HTTP 400 and no account is created, provided that the team adopts the email-structure expectation expressed by this test. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 06 — Malformed Email During Account Editing

| Field | Details |
| --- | --- |
| Test Name | Account editing rejects malformed email addresses |
| Type (circle at least one) | Integration; Validation |
| Description | Sign in as the teacher and attempt to replace that account's valid email with `not-an-email`. Check the response and read the account afterward to verify preservation of its original address. Implementation: `test_account_edit_rejects_obviously_malformed_email` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **4**. Recorded result: **Failed**, because the edit returns HTTP 200. The later preservation assertion is not reached. |
| Results that dictate success | Under the proposed email policy, the edit returns HTTP 400 and the account still contains its original valid address. The accepted email policy must be consistent with signup. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 07 — Whitespace-Only Signup Password

| Field | Details |
| --- | --- |
| Test Name | Signup rejects a three-space password |
| Type (circle at least one) | Integration; Validation |
| Description | Submit a signup request with a valid name and email but a password containing exactly three spaces. This bypasses browser validation to test the server's own rule enforcement. Implementation: `test_signup_rejects_whitespace_only_password` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **5**. Recorded result: **Failed**, returning HTTP 201. This input is below the UI's eight-character minimum; the test does not settle policy for eight or more spaces. |
| Results that dictate success | The API rejects the three-character password with HTTP 400 rather than creating an account. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 08 — Password Minimum Across Entry Points

| Field | Details |
| --- | --- |
| Test Name | The signup API enforces the form's eight-character minimum |
| Type (circle at least one) | Integration; Validation |
| Description | Submit direct signup requests with passwords `x` and `1234567`. Compare acceptance with the explicit minimum length advertised and enforced by the signup form. Implementation: `test_api_enforces_the_signup_forms_eight_character_minimum` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **5**. Recorded result: **Both cases failed**, returning HTTP 201. |
| Results that dictate success | The API returns HTTP 400 for both one- and seven-character passwords, enforcing the same minimum as the existing signup form. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 09 — Oversized Integer Requests

| Field | Details |
| --- | --- |
| Test Name | Oversized integers produce controlled validation errors |
| Type (circle at least one) | Integration; Validation |
| Description | Submit `2**100` as a classroom period, student enrollment ID, and selected class ID for code creation. Test whether input validation prevents a value outside SQLite's integer range from reaching database binding. Implementation: `test_oversized_integer_input_is_rejected_without_server_exception` in [test_bug_probes.py](tests/test_bug_probes.py). Associated bug: **6**. Recorded result: **All three cases failed** with unhandled `OverflowError` exceptions. |
| Results that dictate success | Each endpoint rejects the oversized input with HTTP 400, without an unhandled server exception. This test does not independently establish rollback behavior after every failure. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 10 — UTC Conversion at Year Boundaries

| Field | Details |
| --- | --- |
| Test Name | Out-of-range UTC instants are rejected safely |
| Type (circle at least one) | Integration; Validation |
| Description | Create access-code requests with start timestamps `0001-01-01T00:00:00+01:00` and `9999-12-31T23:59:59-01:00`, a valid class, and end `2099-01-02T00:00:00Z`. Exercise timezone conversion across the supported year boundaries. Implementation: `test_out_of_range_utc_conversion_returns_client_error` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **7**. Recorded result: **Both cases failed** with `OverflowError: date value out of range`. |
| Results that dictate success | Both invalid requests return HTTP 400 rather than an unhandled exception, and no access-code record is inserted. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 11 — Subsecond Access-Window Precision

| Field | Details |
| --- | --- |
| Test Name | Positive subsecond windows do not become database errors |
| Type (circle at least one) | Integration; Validation |
| Description | Request a code from `2099-01-01T12:00:00.100000Z` through `2099-01-01T12:00:00.900000Z`. Check whether API validation and database storage handle the positive interval consistently. Implementation: `test_valid_subsecond_window_does_not_collapse_to_database_error` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **8**. Recorded result: **Failed**, returning HTTP 500 after fractional seconds are dropped. |
| Results that dictate success | Either return HTTP 201 with a stored end later than the stored start, or explicitly reject unsupported precision with HTTP 400. An unexpected server error is a failure; subsecond support itself is not mandatory for this test. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 12 — Replacement Login Atomicity

| Field | Details |
| --- | --- |
| Test Name | A failed replacement login preserves the existing session |
| Type (circle at least one) | Integration |
| Description | Sign in successfully, install a temporary-database trigger that aborts session insertion, and attempt a replacement login from the same client. After the injected failure, independently query the original session and request current-session information. Implementation: `test_failed_login_session_insert_does_not_delete_existing_session` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **9**. Recorded result: **Failed**: the original session has been deleted. The injected storage failure is deliberate; the partial commit is the defect. |
| Results that dictate success | The original session record remains after the failed replacement operation, and the original client can still retrieve its current session with HTTP 200. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 13 — Signup Atomicity

| Field | Details |
| --- | --- |
| Test Name | Interrupted signup leaves no half-created account |
| Type (circle at least one) | Integration |
| Description | During signup, allow UUID generation for the password salt, then inject a failure generating the session ID after account insertion. Confirm the failure point was reached and query the database after request teardown. Implementation: `test_failed_signup_session_generation_leaves_no_orphaned_user` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **9**. Recorded result: **Failed**: the new account remains despite the interrupted operation. |
| Results that dictate success | The injected failure occurs after account insertion, but teardown leaves no account for the test email. The operation must not commit an incomplete signup. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 14 — Historical-Year Access-Code Requests

| Field | Details |
| --- | --- |
| Test Name | Accepted historical starts retain four-digit year formatting |
| Type (circle at least one) | Integration; Validation |
| Description | Request a code beginning `0999-01-01T00:00:00Z` and ending `2099-01-01T00:00:00Z`. If accepted, inspect the stored start timestamp for its leading zero. The test permits an explicit client rejection if the product restricts supported years. Implementation: `test_old_year_is_stored_in_sortable_four_digit_format` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **10**. Recorded result: **Failed**, returning HTTP 500 before the formatting check. |
| Results that dictate success | Return either HTTP 400 for an unsupported historical start or HTTP 201 with a stored timestamp beginning `0999-`. The request must not cause an unexpected server error. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 15 — Timestamp Ordering Unit Test

| Field | Details |
| --- | --- |
| Test Name | Timestamp serialization preserves chronological ordering |
| Type (circle at least one) | Unit; Validation |
| Description | Parse year-0999 and year-2026 UTC timestamps, confirm their datetime order, then compare the strings returned by the serialization helper. This isolates the formatting behavior from HTTP and database operations. Implementation: `test_sqlite_datetime_preserves_chronological_order_for_supported_years` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **10**. Recorded result: **Failed** on the tested platform: the unpadded `999-...` output sorts after `2026-...`. |
| Results that dictate success | An earlier supported datetime also produces a lexically earlier serialized timestamp, so database text comparison preserves the same chronological order. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 16 — Teacher Sidebar Destinations

| Field | Details |
| --- | --- |
| Test Name | Teacher dashboard section links have real destinations |
| Type (circle at least one) | Integration; UI/UX |
| Description | Render the actual teacher dashboard with React and router context, collect sidebar fragment links, and check that each target ID exists in the resulting markup. Implementation: `test_teacher_navigation_links_have_real_destinations` in [test_navigation.py](tests/test_navigation.py). Associated bug: **11**. Recorded result: **Failed** for Lesson Plans, Classroom Notes, and Seating Charts. This is a rendered-markup test, not a browser click or visual-layout test. |
| Results that dictate success | Every rendered sidebar section link points to an existing destination element. The list of missing fragment destinations is empty. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 17 — Original Runner Startup Reference

| Field | Details |
| --- | --- |
| Test Name | The combined runner references an existing executable server script |
| Type (circle at least one) | Validation |
| Description | Parse the actual server command passed to `start-server-and-test` in the original combined runner. Resolve the referenced script and check that it exists and is executable. Implementation: `test_combined_runner_references_an_existing_start_command` in [test_runner_configuration.py](tests/test_runner_configuration.py). Associated bug: **12**. Recorded result: **Failed**: `./bin/substitute_handoffrun` does not exist. This validates infrastructure configuration without starting the server. |
| Results that dictate success | The configured server command resolves to a real executable file. Passing this check alone does not establish that preceding lint checks or the full runner succeed. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 18 — Original Cypress Database Seeding

| Field | Details |
| --- | --- |
| Test Name | The original Cypress seed task initializes disposable fixture data |
| Type (circle at least one) | Integration; Validation |
| Description | Copy database scripts and SQL into a disposable directory, import the original Cypress configuration, capture its registered `seedDb` task, and call the actual task with its working-directory setting pointing to that copy. Implementation: `test_cypress_seed_task_runs_against_disposable_database` in [test_runner_configuration.py](tests/test_runner_configuration.py). Associated bug: **13**. Recorded result: **Failed** with `ENOENT` for the missing `bin/chat485db` script. |
| Results that dictate success | The configured task completes successfully and creates the expected SQLite database inside the disposable copy. It must not reset the demo database. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 19 — Malformed Unicode Input

| Field | Details |
| --- | --- |
| Test Name | Unpaired Unicode surrogates produce controlled client errors |
| Type (circle at least one) | Integration; Validation |
| Description | Submit JSON strings containing an escaped unpaired high surrogate in two locations: a signup password and a classroom-note title. Check whether the application rejects malformed Unicode before hashing or SQL encoding. Implementation: `test_unpaired_unicode_surrogate_is_rejected_without_server_exception` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). Associated bug: **14**. Recorded result: **Both cases failed** with unhandled `UnicodeEncodeError` exceptions. Valid Unicode such as emoji is not the malformed input being tested. |
| Results that dictate success | Both requests return HTTP 400 without an unhandled encoding exception. No account for the probe email or classroom note is created. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 20 — Seating-Chart Guidance Accuracy

| Field | Details |
| --- | --- |
| Test Name | Substitute help accurately describes available seating charts |
| Type (circle at least one) | Integration; UI/UX |
| Description | Create a chart as a teacher, grant access, and verify that a substitute can retrieve it through the real classroom API. Render the actual substitute dashboard and inspect its Resources text for a claim that charts must wait for the API to be connected. Implementation: `test_substitute_resources_do_not_describe_working_seating_api_as_unavailable` in [test_navigation.py](tests/test_navigation.py). Associated bug: **15**. Recorded result: **Failed**: chart retrieval succeeds, but the outdated unavailable-feature statement remains. |
| Results that dictate success | The setup chart is accessible to the authorized substitute, and the rendered Resources guidance does not claim that its working API is unconnected. This does not establish interactive chart navigation or visual usability. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 21 — Post-Redemption Refresh Failure

| Field | Details |
| --- | --- |
| Test Name | Successful redemption surfaces a failed classroom-list refresh |
| Type (circle at least one) | Integration; System; UI/UX |
| Description | In headless Chrome, load a substitute dashboard with no grants and redeem a valid teacher-created code through the real API. Fail only the following classroom-list GET with HTTP 500. Verify the membership exists, check for visible error feedback, then attempt refresh recovery. Implementation: Cypress case `explains a dashboard refresh failure after successful redemption` in [handoff.cy.js](tests/cypress/e2e/handoff.cy.js). Associated bug: **16**. Recorded result: **Failed** at the missing-error assertion; subsequent recovery steps are not reached. |
| Results that dictate success | The grant remains created, a visible error explains that the classroom list failed to refresh, and retrying Refresh displays the granted Math classroom. Successful redemption must not be silently presented with an unexplained stale empty list. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test 22 — Typing During a Pending Save

| Field | Details |
| --- | --- |
| Test Name | A pending save does not discard subsequently entered text |
| Type (circle at least one) | System; UI/UX |
| Description | Create a note containing `Original draft`, send the real save request, and delay its response by two seconds. While Saving is displayed, inspect whether further editing is permitted. If permitted, append ` with additional typing`, let the response arrive, and look for the full text in saved content or a retained draft. Implementation: Cypress case `does not silently discard typing permitted while a save is pending` in [recovery.cy.js](tests/cypress/e2e/recovery.cy.js). Associated bug: **17**. Recorded result: **Failed**: the field accepts the extra text, but the editor closes and discards it. |
| Results that dictate success | Either the field prevents further editing during submission, or all subsequently entered text remains saved or available in the editor as a draft after completion. The test accepts either approach and does not require implementing the deferred two-tab conflict workflow. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Test-to-Bug Cross-Reference

| Bug report | Test descriptions |
| --- | --- |
| 1 | 01, 02 |
| 2 | 03 |
| 3 | 04 |
| 4 | 05, 06 |
| 5 | 07, 08 |
| 6 | 09 |
| 7 | 10 |
| 8 | 11 |
| 9 | 12, 13 |
| 10 | 14, 15 |
| 11 | 16 |
| 12 | 17 |
| 13 | 18 |
| 14 | 19 |
| 15 | 20 |
| 16 | 21 |
| 17 | 22 |

## Simple Passing UI/UX Tests

These six straightforward examples are implemented together in
[simple_tests.cy.js](tests/cypress/e2e/simple_tests.cy.js). Each test has Given,
When, and Then comments and starts with a fresh disposable database. The teacher
account is `teacher1@example.com`, with fixture password `password123`; the Math
classroom contains the Seed Lesson, Seed Note, and enrolled Student One.

Run just these examples with:

```bash
node tests/cypress/run.mjs --spec=tests/cypress/e2e/simple_tests.cy.js
```

**Verified result:** all six tests **passed** in headless Chrome 157, with zero
failures or skipped tests. The run's results and video are saved locally under
`tests/cypress/artifacts/2026-11-18T00-33-24.601Z/` (November 17 in the project's
America/New_York timezone). These examples describe normal working behavior and
do not add new bug reports.

### Test 23 — Teacher Login

| Field | Details |
| --- | --- |
| Test Name | Teacher login: valid credentials open the teacher dashboard |
| Type (circle at least one) | System; UI/UX |
| Description | 1. Open the login page.<br>2. Enter `teacher1@example.com` and `password123`.<br>3. Click Log In.<br>4. Check the dashboard and welcome message. Implementation: `Teacher login: valid credentials open the teacher dashboard` in the simple test file. |
| Results that dictate success | The browser opens `/dashboard` and displays `Welcome, Teacher One!`. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 24 — Incorrect Password

| Field | Details |
| --- | --- |
| Test Name | Incorrect password: an error appears and the email is kept |
| Type (circle at least one) | System; Validation; UI/UX |
| Description | 1. Open the login page.<br>2. Enter the teacher's valid email and an incorrect password.<br>3. Click Log In.<br>4. Check the error and the remaining form contents. Implementation: `Incorrect password: an error appears and the email is kept` in the simple test file. |
| Results that dictate success | `Wrong email or password` is visible, the browser remains on `/login`, the teacher's email remains entered, and Log In is enabled for another attempt. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 25 — View a Lesson Plan

| Field | Details |
| --- | --- |
| Test Name | View a lesson plan: the saved title and instructions appear |
| Type (circle at least one) | System; UI/UX |
| Description | 1. Authenticate as the teacher.<br>2. Open Math from the dashboard.<br>3. Select Lesson Plans.<br>4. Read the saved lesson. Authentication is supplied as test setup; classroom navigation and lesson display use the browser. Implementation: `View a lesson plan: the saved title and instructions appear` in the simple test file. |
| Results that dictate success | The page visibly displays the title `Seed Lesson` and its instructions, `Read chapter one`. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 26 — Create a Classroom Note

| Field | Details |
| --- | --- |
| Test Name | Create a classroom note: the saved note remains after reopening |
| Type (circle at least one) | Integration; System; UI/UX |
| Description | 1. Authenticate as the teacher and open Math.<br>2. Select Classroom Notes and click Add Note.<br>3. Enter title `Simple classroom note` and content `Please use the blue folder.`.<br>4. Save, leave the classroom, and reopen Classroom Notes from the dashboard.<br>5. Read the saved note. Implementation: `Create a classroom note: the saved note remains after reopening` in the simple test file. |
| Results that dictate success | Saving closes the editor. The same title and content remain visible after leaving and reopening the classroom, confirming persistence beyond the editor's temporary state. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 27 — Move a Seated Student

| Field | Details |
| --- | --- |
| Test Name | Move a seated student: the student appears only in the new seat |
| Type (circle at least one) | Integration; System; UI/UX |
| Description | 1. Authenticate as the teacher and open Math's Seating Charts.<br>2. Create a named chart with two rows and two columns.<br>3. Assign Student One to row 1, column 1.<br>4. Assign that same student to row 2, column 2.<br>5. Save and inspect both seats. Implementation: `Move a seated student: the student appears only in the new seat` in the simple test file. |
| Results that dictate success | After saving, row 1, column 1 is empty; row 2, column 2 displays Student One; and exactly one displayed seat contains that student. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 28 — Cancel a New Note

| Field | Details |
| --- | --- |
| Test Name | Cancel a new note: the unsaved note does not appear |
| Type (circle at least one) | System; UI/UX |
| Description | 1. Authenticate as the teacher and open Math's Classroom Notes.<br>2. Start a note titled `Cancelled simple note`, with content `This text must not be saved.`.<br>3. Click Cancel.<br>4. Leave, reopen the classroom, and select Classroom Notes.<br>5. Confirm existing notes load and the cancelled draft is absent. Implementation: `Cancel a new note: the unsaved note does not appear` in the simple test file. |
| Results that dictate success | Cancel closes the editor. On reopening, Seed Note is visible, but neither the cancelled note's title nor its content appears. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

## Simple Passing Backend Tests — No Cypress

These six readable Given/When/Then tests are implemented together in
[test_simple_backend.py](tests/test_simple_backend.py). They send API requests
through Flask's in-process test client and check responses, saved data, and
session behavior. They do not use Cypress, JavaScript, a browser, or a separately
running server. Each receives a fresh temporary SQLite database through the
existing [fixtures](tests/conftest.py); demo data is not changed.

Fixture accounts include Teacher One (`teacher1@example.com`) and Sub One
(`sub1@example.com`), both with test password `password123`. Math is owned by
Teacher One. Backend fixture classrooms start without notes, so the note test
creates its own data rather than relying on the browser fixtures.

Run only these backend examples with:

```bash
env/bin/python -m pytest tests/test_simple_backend.py -v
```

**Verified result:** all six tests **passed**, with no failures or skipped cases.
Ruff lint and formatting checks also passed. Machine-readable results were saved
to `/tmp/substitute-handoff-simple-backend.xml`. No new bugs were found, and no
application code was changed.

### Test 29 — Backend Teacher Login

| Field | Details |
| --- | --- |
| Test Name | Backend login: valid credentials create the teacher's session |
| Type (circle at least one) | Integration |
| Description | 1. Start with an anonymous test client and the existing teacher account.<br>2. Send the valid email and password to the login API.<br>3. Request the current session.<br>4. Check the returned user's name and role. Implementation: `test_simple_teacher_login` in the simple backend test file. Recorded result: **Passed**. |
| Results that dictate success | Login returns HTTP 200. The subsequent current-session request also returns HTTP 200 and identifies `Teacher One` with role `teacher`. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 30 — Backend Incorrect Password

| Field | Details |
| --- | --- |
| Test Name | Backend login: an incorrect password does not create a session |
| Type (circle at least one) | Integration; Validation |
| Description | 1. Start with an anonymous client.<br>2. Submit the teacher's valid email with an incorrect password.<br>3. Check the error response and session cookie.<br>4. Attempt to retrieve the current session. Implementation: `test_simple_incorrect_password` in the simple backend test file. Recorded result: **Passed**. |
| Results that dictate success | Login returns HTTP 403 with `Wrong email or password`. No session cookie is issued, and the current-session request is denied with HTTP 403. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 31 — Backend Class Creation

| Field | Details |
| --- | --- |
| Test Name | Backend class creation: a teacher can save and retrieve a classroom |
| Type (circle at least one) | Integration |
| Description | 1. Authenticate as Teacher One.<br>2. Create `Simple Backend Class` with period 4 and room `104` through the classes API.<br>3. Take the UUID returned by creation.<br>4. Retrieve the new classroom in a separate API request. Implementation: `test_simple_create_class` in the simple backend test file. Recorded result: **Passed**. |
| Results that dictate success | Creation returns HTTP 201. Retrieval returns HTTP 200 with the same name, period, and room, and `permissions.can_edit` is true for the creating teacher. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 32 — Backend Note Persistence

| Field | Details |
| --- | --- |
| Test Name | Backend note saving: a later request returns the saved content |
| Type (circle at least one) | Integration |
| Description | 1. Authenticate as the owner of Math.<br>2. Create a note titled `Simple backend note` with content `Use the blue folder.`.<br>3. Request the classroom in a separate read.<br>4. Compare its notes with the creation response. Implementation: `test_simple_save_classroom_note` in the simple backend test file. Recorded result: **Passed**. |
| Results that dictate success | Creation returns HTTP 201 and the classroom read returns HTTP 200. Exactly one note is present, with the submitted title and content and the same note ID returned at creation. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 33 — Backend Substitute Edit Denial

| Field | Details |
| --- | --- |
| Test Name | Backend permissions: a substitute cannot rename the teacher's class |
| Type (circle at least one) | Integration; Validation |
| Description | 1. Authenticate as Sub One.<br>2. Directly request a change to the teacher-owned Math classroom's name.<br>3. Authenticate a separate client as Teacher One.<br>4. Read the classroom to check whether its original name was preserved. This example uses the substitute's initial fixture state, without a redeemed grant. Implementation: `test_simple_substitute_cannot_edit_class` in the simple backend test file. Recorded result: **Passed**. |
| Results that dictate success | The substitute's edit returns HTTP 403. The teacher can still retrieve the classroom with HTTP 200, and its name remains `Math`. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |

### Test 34 — Backend Logout

| Field | Details |
| --- | --- |
| Test Name | Backend logout: the session is removed and further access is denied |
| Type (circle at least one) | Integration |
| Description | 1. Authenticate as Teacher One and record the current session ID.<br>2. Call the logout API.<br>3. Check that the cookie and matching database session are removed.<br>4. Attempt to retrieve the current session again. Implementation: `test_simple_logout` in the simple backend test file. Recorded result: **Passed**. |
| Results that dictate success | Logout returns HTTP 204, the session cookie is absent, and the original session ID has no database record. A subsequent current-session request returns HTTP 403. |
| Test assigned to | Created by: Codex-assisted development. Responsible for running and verifying: **Unassigned — team member to be assigned.** |
