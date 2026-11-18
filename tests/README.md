# Running the test suites

The independent [Cypress browser suite](cypress/README.md) now runs with
`node tests/cypress/run.mjs`. It uses a separate local server, disposable database,
and disposable frontend build. Its coverage and deferred/untested workflows are
tracked in [cypress/COVERAGE.md](cypress/COVERAGE.md).

The commands below run the pytest suite; they do not launch the browser suite.

For six simple Given/When/Then backend examples without Cypress or a running
server, use:

```bash
env/bin/python -m pytest tests/test_simple_backend.py -v
```

These cover login, incorrect passwords, class creation, note persistence,
substitute edit denial, and logout. All six passed in their dedicated run. Their
Appendix A tables are Tests 29–34 at the bottom of [TEST_REPORT.md](../TEST_REPORT.md).
They are also discovered automatically by the full pytest command below.

From the repository root, using the existing Python environment:

```bash
# Everything, including unresolved bug probes (nonzero exit when bugs reproduce)
env/bin/python -m pytest -q --tb=short

# Baseline checks, excluding exploratory product expectations
env/bin/python -m pytest -m 'not exploratory' -q

# Reproduce only the bug-hunting probes, with readable case names
env/bin/python -m pytest -m exploratory -v --tb=short

# Save machine-readable results for a run
env/bin/python -m pytest --junitxml=/tmp/substitute-handoff-tests.xml

# Python-only checks, without Node-dependent markup or runner checks
env/bin/python -m pytest -m 'not frontend and not infrastructure' -q
```

`pytest.ini` limits discovery to `tests/`. No new dependencies were added. The
full suite now also needs the project's installed Node dependencies: the frontend
checks render real React components with Babel, and the infrastructure checks
invoke the configured Cypress seed task in a disposable copy. No server, Webpack
build, interactive browser, or network connection is needed. Use the Python-only
command above when Node dependencies are unavailable.

Each test gets a new SQLite file under pytest's temporary directory. Fixtures load
the real `sql/schema.sql` with six users, two schools, three classes, and three
students. The application database configuration is restored after each test.
Tests never load, reset, or modify `var/substitute_handoff.sqlite3` or redeem demo
codes. Authentication uses real login requests and separate cookie jars.

## Coverage

| File | Behaviors checked |
| --- | --- |
| `test_validation.py` | UTC conversion, malformed timestamps, class field limits, grid limits, seat entries, material fields and dates |
| `test_auth.py` | Signup, password storage, login, cookie settings, duplicate emails, malformed payloads, session rotation, logout/replay, account isolation |
| `test_classrooms.py` | Anonymous and cross-user permissions, school boundaries, numeric/UUID reads, class creation, materials CRUD, roster isolation, dependent deletion |
| `test_seating.py` | Invalid assignments, duplicate seats/students, enrollment, resize, seat swaps, clearing/deletion, resource scoping, transaction rollback |
| `test_access_codes.py` | Full API handoff, selected-class access, role restrictions, future/expired/revoked windows, one-use codes, concurrent redemption, transaction rollback |
| `test_bug_probes.py` | Route refresh, inconsistent create/edit rules, malformed credentials, oversized integers |
| `test_additional_bug_probes.py` | UTC overflow, fractional-window truncation, authentication partial commits, historical-year ordering, UI/API password mismatch, malformed Unicode |
| `test_navigation.py` | Real React-rendered sidebar destinations and seating-chart help text compared with working API data |
| `test_runner_configuration.py` | Existing server-script reference and actual Cypress seed-task invocation in a disposable copy |

Rollback tests inject a SQLite trigger into the temporary database to force a
failure after earlier writes. A passing test means the API returned its expected
error and restored the original data; that deliberately injected error is not a
new product bug. Concurrent redemption uses two independent clients and verifies
exactly one winner, with no partial grants to the loser.

Time-window tests use current-relative windows and update fixture timestamps
directly instead of waiting. They check both the membership and access-code
windows independently, including expiry at SQLite's current timestamp. They do
not simulate a browser session waiting across a deadline or daylight-saving UI.

## First reproduced failures

This section records the initial 12 failing cases. The expanded investigation
and complete current inventory are in [TESTING_BUG_FINDINGS.md](../TESTING_BUG_FINDINGS.md).
That sheet groups repeated examples and separates product, infrastructure, and
qualified policy findings.

All failures remain visible: no `xfail`, skips, or application fixes were added.
The `exploratory` marker separates proposed product expectations from baseline
checks. Review the intended email/password policy and create/edit rules before
classifying those failures as confirmed requirements violations.

| Probe | Expected | Observed |
| --- | --- | --- |
| Classroom deep link | HTTP 200 with app shell | HTTP 404 |
| Edit period to 21 | Reject, consistent with creation | HTTP 200; value saved |
| Edit room to 101 characters | Reject, consistent with creation | HTTP 200; value saved |
| Edit room to whitespace | Normalize to null, consistent with creation | Empty string saved |
| Signup with `not-an-email`, `@example.com`, or `person@` | HTTP 400; no account | HTTP 201; account created (three cases) |
| Edit account email to `not-an-email` | HTTP 400; original email preserved | HTTP 200; malformed email saved |
| Signup with a whitespace-only password | HTTP 400 | HTTP 201 |
| Edit period to `2**100` | Controlled HTTP 400 | Unhandled `OverflowError` |
| Enroll student ID `2**100` | Controlled HTTP 400 | Unhandled `OverflowError` |
| Create code for class ID `2**100` | Controlled HTTP 400 | Unhandled `OverflowError` |

These are 12 failing cases across 10 scenarios, with shared underlying causes.
The three signup email examples should ordinarily form one bug report. The three
integer failures may also share a fix. Do not equate case count with distinct bugs.
Flask's `TESTING=True` makes unhandled exceptions propagate into pytest, exposing
their traceback instead of returning a generic server-error response.

To reproduce one failure, copy its pytest node ID from the output:

```bash
env/bin/python -m pytest tests/test_bug_probes.py::test_classroom_deep_link_serves_application_shell -v
```

## Remaining manual coverage

The suite now executes React through server-side rendering, but does not run
effects/click handlers in a browser or assess visual usability. For Assignment 5,
also exercise keyboard/mobile navigation, teacher request submission, administrator
management controls, error messages after failed requests, and browser behavior
across access expiration. Record steps, expected/actual behavior, and screenshots
for any failures. Application-shell route checks alone do not prove React renders.

The pre-existing combined runner and original Cypress seed task still reference
nonexistent scripts. Use the direct pytest commands above or the separate isolated
browser launcher. Those infrastructure bugs have been left unchanged as requested.
