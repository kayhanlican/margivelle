# Features Awaiting Implementation and Deferred Workflows

**Reviewed:** November 17, 2026  
**Decision:** Clearly unimplemented features are deferred workflows for later
development. Their absence alone will not be reported as a newly discovered bug
or included as a failing functional test in the first Cypress suite.

This inventory reflects the current source code. It is not a claim that every
implemented feature has passed browser testing. No implementation or Cypress
suite work was performed to prepare this document.

## Deferred teacher and administrator workflows

| ID | Feature awaiting implementation | Current evidence | Work needed before functional testing |
| --- | --- | --- | --- |
| D01 | Teacher access-request submission, review, and activation | `RequestAccessPage.jsx` contains a backend-connection TODO. Submission only displays an unavailable-feature notice. The API and schema have no teacher-request workflow. | Persist requests, provide an administrator review workflow, and define how approved teachers receive accounts. The page's advertised verification/activation steps are not implemented. |
| D02 | Administrator teacher-account and school-membership management | The admin Teachers card has no staff list and its Add Teacher button is disabled. Public signup creates substitutes only. | Provide authorized teacher listing/creation and the intended school-membership operations, then connect the admin UI. Seeded teacher accounts already support the teacher workflows. |
| D03 | Administrator substitute-staff management | The admin Substitutes card has no staff list and its Add Substitute button is disabled. | Define school association/invitation behavior and connect the staff-management UI and API. Public substitute self-signup is already implemented and is not deferred. |
| D04 | Substitute assignment scheduling and management | Create Assignment is disabled; the page explicitly says assignment data will appear once its API is connected. `substitute_assignments` and `assignment_classes` exist in the schema, but there are no scheduling endpoints. | Define assignment operations and validation, add APIs, and connect creation/listing and any agreed update/cancellation flows. Redeeming an access code is a separate, implemented workflow. |
| D05 | Administrator school-information view and management | The School Information card is marked Coming soon; no school-management API is registered. | Connect a school-detail view and define which fields administrators may edit. Existing school metadata shown elsewhere is not evidence that admin management is complete. |
| D06 | Administrator class directory | The Class Directory card is marked Coming soon. The existing classes API already supports school-scoped admin reads, but this dashboard does not render that directory. | Connect the existing read API to a usable directory and classroom navigation. Do not defer testing existing API school permissions. |
| D07 | Administrator access-code management interface | Manage Access Codes is disabled. Current code endpoints cover teacher creation and substitute redemption/history, not an administrator management workflow. | Define administrator permissions and connect the required listing/detail/actions. Existing teacher code generation and substitute redemption remain in scope for testing. |
| D08 | Early revocation of classroom grants through the product | Authorization already checks revocation fields, but there is no revocation endpoint or UI action for teachers/admins. | Define who may revoke which grants, implement the action, and provide feedback. Existing backend checks against revoked fixture data can still be tested. |
| D09 | Live administrator dashboard statistics | Total Teachers, Substitutes, Assignments, and Total Classes display literal em dashes. The admin dashboard has no statistics-loading request. | Define count semantics and connect school-scoped data to the overview cards. Treat these placeholder metrics as deferred implementation, not four separate bugs. |

## Newly agreed behaviors that also need implementation

These requirements were agreed during Cypress planning. They are recorded
separately from the older admin/request placeholders. Their absence is deferred
implementation under the current scope decision, rather than an automatically
counted bug in an existing feature.

| ID | Agreed behavior | Current implementation gap | Future acceptance criteria |
| --- | --- | --- | --- |
| D10 | Automatically hide classroom information when substitute access expires | Backend reads enforce time windows. `ClassroomPage.jsx` loads on navigation/manual refresh; it has no expiration-triggered clearing of already-loaded data. The substitute dashboard's periodic refresh does not implement this behavior on the open classroom page. | At expiration, hide classroom information and explain that access ended, without requiring a click or manual refresh. Continue to deny subsequent protected requests. Agree the timing tolerance when implementing. |
| D11 | Ask before overwriting newer edits from another tab | Current classroom/material update handlers do not check a submitted revision or expected version. The editors have no stale-save conflict prompt. Some records have `updated_at`, but that alone does not enforce conflict handling. | Detect an outdated save before writing; ask whether to overwrite the newer version. Declining preserves the newer version and rejects the outdated save. Accepting performs the intended overwrite without silently bypassing another intervening update. |

## Implemented workflows remain eligible for testing

The initial Cypress scope remains:

- Teacher-to-substitute handoff using classroom materials and access codes.
- Failed-save recovery: preserve input, show an error, and allow retry.
- Seating-chart creation, assignment, editing, and persistence.

The teacher request/admin placeholders above do not defer authentication, public
substitute signup, existing classroom APIs, teacher-owned editing, substitute
read access, or existing permission checks. Working seating-chart functionality
is not deferred just because old dashboard copy incorrectly calls its API
unconnected; that misleading copy remains an existing bug-sheet finding.

Failures in implemented behavior remain bugs to investigate and record. A loading
button that is temporarily disabled during a request does not make its feature
unimplemented. Unexecuted workflows must be tracked as **not tested**, distinct
from **deferred implementation**, **passed**, and **failed**.

## Approved Cypress setup and execution boundary

**Setup A is selected:** a separate test server, a disposable database, and a
separate test-only Cypress configuration/launcher. Demo data and the existing
recorded runner bugs must remain unchanged. Discovery of bugs does not authorize
application fixes.

**Building the Cypress suite was explicitly authorized in the subsequent user
instruction.** The isolated launcher, configuration, and browser tests are now
being implemented under setup A. This does not authorize application bug fixes
or implementation of deferred features.

The [browser coverage checklist](tests/cypress/COVERAGE.md) records the first three
workflows, remaining untested workflows, and these deferred items. Deferred items
remain visible without being disguised as passing tests.

## Source references

- [Teacher access-request form](substitute_handoff/js/pages/RequestAccessPage.jsx)
- [Administrator dashboard](substitute_handoff/js/pages/AdminDashboard.jsx)
- [Classroom page and editors](substitute_handoff/js/pages/ClassroomPage.jsx)
- [Substitute dashboard](substitute_handoff/js/pages/SubstituteDashboard.jsx)
- [Authentication API](substitute_handoff/api/auth.py)
- [Class list, school permissions, and statistics](substitute_handoff/api/classes.py)
- [Classroom update handlers](substitute_handoff/api/classroom.py)
- [Access-code API](substitute_handoff/api/access_codes.py)
- [Database schema](sql/schema.sql)
- [Existing bug sheet](TESTING_BUG_FINDINGS.md)
