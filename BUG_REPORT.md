# Assignment 5 — Bug Reports

**Project:** Substitute Handoff

**Evidence date:** November 17, 2026

This report follows the five fields in Appendix B of
[Assignment 5](<assignment_documents/05 - Testing and Debugging Report.pdf>).
The 17 reports retain the numbering and evidence in
[TESTING_BUG_FINDINGS.md](TESTING_BUG_FINDINGS.md). Repeated parameter cases and
related symptoms are grouped rather than counted as separate bugs.

Reports 2–4 require confirmation of intended rules or product impact. Reports
12–13 concern test infrastructure. The remaining 12 are reproduced product
defects. All remain unresolved; the plans below describe proposed future work,
not fixes already made. Owners are unassigned because team responsibilities have
not been supplied. Clearly unimplemented
[deferred workflows](DEFERRED_FEATURES.md) are excluded.

## Bug Report 1

| Field | Details |
| --- | --- |
| Bug Name | Classroom bookmarks and refresh requests return 404 |
| Associated Test | `test_classroom_deep_link_serves_application_shell` in [test_bug_probes.py](tests/test_bug_probes.py); Cypress case `loads a bookmarked classroom URL instead of a server 404 [existing bug 1]` in [auth-navigation.cy.js](tests/cypress/e2e/auth-navigation.cy.js). |
| Description | Directly requesting a valid classroom page at `/classes/<uuid>` returns HTTP 404 instead of the React application shell. This was found with a Flask request test and reproduced in headless Chrome while signed in. React defines the page, but Flask does not serve its shell at that URL. Users cannot reliably refresh or open bookmarked classroom pages. |
| Bug Status | **Unresolved.** Plan: add the appropriate app-shell route while retaining API permission checks, then rerun direct-navigation and refresh tests. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 2

| Field | Details |
| --- | --- |
| Bug Name | Class creation and editing enforce different limits |
| Associated Test | `test_creation_and_editing_enforce_the_same_limits`, with period 21 and a 101-character room name, in [test_bug_probes.py](tests/test_bug_probes.py). |
| Description | The owning teacher's class-creation requests reject period 21 and a 101-character room name with HTTP 400, but editing an existing class accepts the same values with HTTP 200. Separate creation and editing validators enforce different limits. The two examples are grouped as one validation-consistency finding. |
| Bug Status | **Unresolved; intended rules need confirmation.** Plan: agree period and room-length limits, apply consistent validation to both operations, and verify rejected edits preserve existing data. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 3

| Field | Details |
| --- | --- |
| Bug Name | Blank classroom rooms have inconsistent stored values |
| Associated Test | `test_blank_room_normalizes_consistently_on_edit` in [test_bug_probes.py](tests/test_bug_probes.py). |
| Description | Creating a class with a whitespace-only room normalizes the value to JSON `null`. Editing an existing class to the same input instead stores and returns an empty string. The test creates, edits, and reads the records to identify this discrepancy. A user-visible consequence has not yet been demonstrated. |
| Bug Status | **Unresolved; product impact needs review.** Plan: confirm the intended representation of an absent room, investigate dependent UI/API behavior, and normalize both write paths if consistency is required. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 4

| Field | Details |
| --- | --- |
| Bug Name | Account creation and editing accept malformed emails |
| Associated Test | `test_signup_rejects_obviously_malformed_email` and `test_account_edit_rejects_obviously_malformed_email` in [test_bug_probes.py](tests/test_bug_probes.py). |
| Description | Direct signup requests using `not-an-email`, `@example.com`, and `person@` return HTTP 201. Editing an account email to `not-an-email` returns HTTP 200. Backend checks require nonempty strings but do not validate email structure. The tests stop at the unexpected success responses; handler inspection confirms the success paths write these values. No email-delivery failure was tested. |
| Bug Status | **Unresolved; required email policy needs confirmation.** Plan: define accepted email structure and enforce it for account creation and editing. Verify invalid requests do not create accounts or replace valid addresses. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 5

| Field | Details |
| --- | --- |
| Bug Name | Signup API bypasses the advertised password minimum |
| Associated Test | `test_signup_rejects_whitespace_only_password` in [test_bug_probes.py](tests/test_bug_probes.py); `test_api_enforces_the_signup_forms_eight_character_minimum` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). |
| Description | The signup UI requires at least eight characters, but direct API requests with one character, seven characters, or three spaces create accounts with HTTP 201. The API checks only that the password is a nonempty string. This lets API clients bypass an explicit rule shown and enforced by the signup form. An eight-or-more-character whitespace-only password was not tested. |
| Bug Status | **Unresolved.** Plan: enforce the agreed password policy on the server as well as the client, then test minimum-length boundaries. Do not silently trim passwords during authentication. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 6

| Field | Details |
| --- | --- |
| Bug Name | Oversized integer inputs cause unhandled database-binding errors |
| Associated Test | `test_oversized_integer_input_is_rejected_without_server_exception`, covering class editing, student enrollment, and code creation, in [test_bug_probes.py](tests/test_bug_probes.py). |
| Description | Supplying `2**100` as a classroom period, student ID, or selected class ID raises `OverflowError: Python int too large to convert to SQLite INTEGER`. Type and positivity checks allow the value through to SQL binding. Flask test mode exposes the exception instead of returning a controlled client error. The three affected endpoints are grouped as one integer-range issue. |
| Bug Status | **Unresolved.** Plan: validate supported integer bounds before SQL binding, return an appropriate client error, and verify rejected requests leave no partial changes. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 7

| Field | Details |
| --- | --- |
| Bug Name | Timezone conversion overflows at supported year boundaries |
| Associated Test | `test_out_of_range_utc_conversion_returns_client_error` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). |
| Description | Access-code requests containing start timestamps `0001-01-01T00:00:00+01:00` or `9999-12-31T23:59:59-01:00` raise `OverflowError: date value out of range`. Parsing succeeds, but UTC conversion crosses Python's supported year range. The conversion occurs outside the parser's exception handler, so the API does not return a controlled HTTP 400 response. Both boundary examples represent one date-conversion issue. |
| Bug Status | **Unresolved.** Plan: handle conversion failures and reject unsupported UTC instants before subsequent validation or database operations. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 8

| Field | Details |
| --- | --- |
| Bug Name | Subsecond access windows collapse and produce HTTP 500 |
| Associated Test | `test_valid_subsecond_window_does_not_collapse_to_database_error` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). |
| Description | A code window from `2099-01-01T12:00:00.100000Z` to `2099-01-01T12:00:00.900000Z` passes the positive-interval check, but serialization drops fractional seconds. Both stored timestamps become identical, violating the database's end-after-start constraint and producing HTTP 500. The defect is the server error: unsupported precision could instead be explicitly rejected with HTTP 400. |
| Bug Status | **Unresolved.** Plan: align accepted timestamp precision with storage precision; either preserve the interval or reject unsupported precision before insertion. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 9

| Field | Details |
| --- | --- |
| Bug Name | Failed authentication requests commit partial changes |
| Associated Test | `test_failed_login_session_insert_does_not_delete_existing_session` and `test_failed_signup_session_generation_leaves_no_orphaned_user` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). |
| Description | Controlled fault injection exposes two partial commits. Aborting a replacement login's session insertion leaves the original session deleted. Interrupting signup after user insertion but before session-ID generation leaves an account behind. Independent database queries confirm these states after request teardown. The connection teardown commits despite request exceptions. The injected failures are test conditions; persisting incomplete operations is the defect. |
| Bug Status | **Unresolved.** Plan: make authentication writes atomic and ensure error teardown rolls back incomplete transactions. Rerun both failure-injection cases to verify sessions and accounts are preserved or removed appropriately. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 10

| Field | Details |
| --- | --- |
| Bug Name | Historical years lose padding and break timestamp ordering |
| Associated Test | `test_old_year_is_stored_in_sortable_four_digit_format` and `test_sqlite_datetime_preserves_chronological_order_for_supported_years` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). |
| Description | On the tested platform, serializing year 0999 produces `999-01-01 00:00:00`. That string sorts after a 2026 timestamp, reversing chronological order. Creating a code beginning in 0999 and ending in 2099 consequently returns HTTP 500 from a database constraint. The API accepts the historical input, but its platform-dependent year formatting does not preserve sortable timestamp text. |
| Bug Status | **Unresolved.** Plan: define supported years and guarantee fixed-width year serialization, or reject unsupported years with a client error. Verify chronological ordering on supported platforms. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 11

| Field | Details |
| --- | --- |
| Bug Name | Teacher sidebar links point to missing sections |
| Associated Test | `test_teacher_navigation_links_have_real_destinations` in [test_navigation.py](tests/test_navigation.py). |
| Description | Rendering the real teacher dashboard and checking fragment destinations reveals that Lesson Plans, Classroom Notes, and Seating Charts link to absent IDs. The links have no click handlers that provide alternate navigation. The same destination checks pass for the other dashboards. This was identified through React-rendered markup and source inspection, not browser clicking. The three links form one navigation issue. |
| Bug Status | **Unresolved.** Plan: connect the links to the appropriate existing classroom/resource workflow or remove unavailable navigation. Verify each retained destination is reachable. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 12

| Field | Details |
| --- | --- |
| Bug Name | Original combined test runner targets a missing server script |
| Associated Test | `test_combined_runner_references_an_existing_start_command` in [test_runner_configuration.py](tests/test_runner_configuration.py). |
| Description | Parsing the original runner's startup command shows that it references nonexistent `./bin/substitute_handoffrun`; the available script is `bin/substitute_handoff_run`. Its server-launch step cannot work after preceding checks finish. The test verifies the missing executable reference without starting the application or assuming earlier lint checks pass. This is a test-infrastructure defect. |
| Bug Status | **Unresolved.** Plan: correct the original runner reference and verify its complete execution. The separate isolated Cypress launcher does not fix this original script. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 13

| Field | Details |
| --- | --- |
| Bug Name | Original Cypress seed task invokes a missing database script |
| Associated Test | `test_cypress_seed_task_runs_against_disposable_database` in [test_runner_configuration.py](tests/test_runner_configuration.py). |
| Description | Invoking the real original `seedDb` task against a disposable copy fails with `ENOENT` because it tries to execute `bin/chat485db`, which does not exist. Browser tests using that task cannot initialize their fixtures. This was reproduced without resetting demo data. It is independent of the missing server-script reference in report 12 and is a test-infrastructure defect. |
| Bug Status | **Unresolved.** Plan: correct the original task's database-script reference and verify isolated fixture initialization. The new Cypress suite uses separate fixture tooling and leaves this original task unchanged. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 14

| Field | Details |
| --- | --- |
| Bug Name | Malformed Unicode strings trigger unhandled encoding exceptions |
| Associated Test | `test_unpaired_unicode_surrogate_is_rejected_without_server_exception` in [test_additional_bug_probes.py](tests/test_additional_bug_probes.py). |
| Description | JSON strings containing an escaped unpaired high surrogate, such as `"password\ud800"` or `"Malformed \ud800"`, pass decoding and string validation. Signup then raises `UnicodeEncodeError` while encoding the password for hashing; note creation raises the same exception while SQLite encodes the title. The API should reject malformed Unicode with a client error. Ordinary valid emoji are not the failing input. |
| Bug Status | **Unresolved.** Plan: validate or safely reject non-encodable Unicode sequences at the request boundary, then verify the affected operations return controlled errors without unintended writes. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 15

| Field | Details |
| --- | --- |
| Bug Name | Substitute help incorrectly describes seating charts as unavailable |
| Associated Test | `test_substitute_resources_do_not_describe_working_seating_api_as_unavailable` in [test_navigation.py](tests/test_navigation.py). |
| Description | The test creates a seating chart, grants substitute access, and successfully retrieves that chart as the substitute. However, the real React-rendered substitute dashboard says seating arrangements will become available when the seating-chart API is connected. This outdated guidance can discourage users from opening information that already works. The test checks API availability and rendered text rather than clicking through the browser UI. |
| Bug Status | **Unresolved; low severity.** Plan: update the Resources guidance to describe the implemented classroom seating-chart workflow accurately, then verify the displayed instructions. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 16

| Field | Details |
| --- | --- |
| Bug Name | Successful redemption hides a failed classroom-list refresh |
| Associated Test | Cypress case `explains a dashboard refresh failure after successful redemption` in [handoff.cy.js](tests/cypress/e2e/handoff.cy.js). |
| Description | In headless Chrome, the substitute successfully redeems a code through the real API. Only the subsequent classroom-list GET is made to return HTTP 500. The database contains the new membership, but the page silently retains its empty list and shows no refresh error. A success message appears alongside “No classrooms currently available.” The injected GET failure is the test condition; missing feedback and misleading stale state are the defect. |
| Bug Status | **Unresolved.** Plan: report post-redemption refresh failures separately from redemption success, identify stale displayed data, and provide a clear retry path. Preserve the grant already created. |
| Bug assigned to | Unassigned — team member to be assigned. |

## Bug Report 17

| Field | Details |
| --- | --- |
| Bug Name | A pending note save discards additional typing |
| Associated Test | Cypress case `does not silently discard typing permitted while a save is pending` in [recovery.cy.js](tests/cypress/e2e/recovery.cy.js). |
| Description | Start saving a note containing `Original draft` and delay delivery of the real response by two seconds. While Saving is displayed, the still-enabled content field accepts ` with additional typing`. Once the earlier request succeeds, the editor closes and displays only the original draft. The later text is neither saved nor retained as a draft, and no warning appears. This reproduces single-editor data loss, separate from the deferred two-tab conflict feature. |
| Bug Status | **Unresolved.** Plan: prevent further editing during submission or retain and clearly account for edits entered afterward. Verify the full user-entered text remains saved or available as a draft. |
| Bug assigned to | Unassigned — team member to be assigned. |
