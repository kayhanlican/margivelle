# Browser Workflow Coverage

Statuses mean: **passed** = executed successfully; **failed** = executed and
reproduced a defect; **not tested** = not yet exercised in an interactive browser;
**deferred** = clearly unimplemented and intentionally outside this suite's
functional acceptance checks. Backend pytest coverage does not change a browser
workflow's status to passed.

## Initial executed scope

**Verified November 17, 2026:** 26 tests in headless Chrome 157: **23 passed,
3 failed**, with no pending or skipped cases. All nine seating-chart cases pass.
Failure entries remain failing tests; nothing is automatically fixed or skipped.
The completed run is `2026-11-17T22-34-55.757Z` under `artifacts/`.

**Simple-example follow-up:** all six cases in `simple_tests.cy.js` passed in a
separate run, `2026-11-18T00-33-24.601Z` (November 17 local time). They recheck
teacher login, incorrect-password feedback, lesson viewing, note persistence,
student movement, and cancellation with straightforward Given/When/Then steps.
The suite now contains 32 cases; the added six were verified separately rather
than claiming a new complete 32-case run. Their Appendix A descriptions are Tests
23–28 in [TEST_REPORT.md](../../TEST_REPORT.md).

| ID | Workflow | Status | Evidence / limit |
| --- | --- | --- | --- |
| C01 | Login/logout and correction of wrong credentials | Passed | Actual browser form, server session, and denied access after logout |
| C02 | Teacher-to-substitute handoff | Passed | Teacher writes a note, generates a code for selected classes, logs out; substitute redeems and reads it |
| C03 | Substitute read-only access and selected-class scoping | Passed | UI editing controls absent; direct edit request denied; unselected class not listed |
| C04 | Invalid code feedback and failed-redemption retry | Passed | Code remains in input; retry creates one membership |
| C05 | Future access window displayed without early classroom access | Passed | Upcoming status, no classroom card, direct API read denied |
| C06 | Post-redemption dashboard refresh failure | Failed | Bug 16: grant exists, but refresh failure is silently hidden behind a stale empty list |
| C07 | Note HTTP 500, connection outage, and validation failure recovery | Passed | Preserve text, show an error, allow retry, persist exactly one note |
| C08 | Lesson save and note-edit failure recovery | Passed | All entered fields retained and retry persists changes |
| C09 | Failed delete retry and cancellation of unsaved notes | Passed | Correct dialog role and database state verified on final run |
| C10 | Typing while a note save is pending | Failed | Bug 17: additional typing is accepted, then discarded when the earlier request completes |
| C11 | Seating-chart creation, reopening, moving, and clearing seats | Passed | Browser state and database assignments checked |
| C12 | Seating resize safety and capacity limit | Passed | Occupied seats block shrink until cleared; over-capacity grid cannot save |
| C13 | Seating creation failure retry and cancellation | Passed | Fields/assignments preserved; cancelled creation writes nothing |
| C14 | Existing seating-chart edit retry and chart deletion | Passed | Rejected edits preserve saved data; retry persists changes; deletion removes seats and retains students |
| C15 | Bookmarked classroom/direct navigation | Failed | Existing bug 1: server returns 404; no duplicate bug entry |

## Workflows not yet tested in the browser

- Public substitute signup, duplicate emails, and password-policy error feedback.
- Real expired/already-redeemed code feedback; two substitutes competing for a
  code in browser clients (backend concurrent redemption already has coverage).
- Grant expiration followed by a fresh classroom request/manual refresh.
- Access-code generation failure recovery and date-input validation feedback.
- Classroom creation and metadata-edit dialogs, plus the full roster UI workflow.
- Existing administrator read access and cross-school denial through browser UI.
- Initial page-load failures, session invalidation during editing, and background
  refresh failures unrelated to redemption.
- Keyboard focus, screen-reader behavior, modal focus trapping, and Escape flows.
- Mobile/narrow-screen layout, long content, large rosters, and large chart rendering.
- Timezone/daylight-saving behavior of browser date controls.
- Browser compatibility beyond this run's installed headless Chrome.
- Performance/load, production deployment, and broader security review.

## Deferred workflows

| IDs in feature inventory | Workflow | Status |
| --- | --- | --- |
| D01 | Teacher request submission, review, and activation | Deferred |
| D02–D03 | Administrator teacher/substitute staff management | Deferred |
| D04 | Assignment scheduling and management | Deferred |
| D05–D06 | Administrator school information and class directory | Deferred |
| D07–D08 | Administrator code management and product revocation controls | Deferred |
| D09 | Live administrator overview metrics | Deferred |
| D10 | Automatically hide already-loaded classroom information at expiration | Deferred |
| D11 | Detect outdated saves and ask before overwriting newer edits | Deferred |

See [DEFERRED_FEATURES.md](../../DEFERRED_FEATURES.md) for implementation evidence
and acceptance expectations. Do not turn these rows into skipped “passing” tests.
