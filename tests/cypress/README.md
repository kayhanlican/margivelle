# Isolated Cypress Browser Tests

Run from the repository root after installing the project's existing Python and
Node dependencies:

```bash
node tests/cypress/run.mjs
```

The previous complete run, before adding the simple examples, had **26 cases:
23 passed and 3 failed**, with no skips. The failures reproduce existing bug 1
and new bugs 16–17. The six new simple examples were run separately and **all six
passed**. The current suite contains 32 cases; a complete 32-case run has not been
performed. A nonzero exit status remains expected when running the known-failing
cases while those application bugs are unresolved.

The launcher uses `env/bin/python` by default and runs installed Chrome headlessly.
To use another Python environment, set `HANDOFF_TEST_PYTHON` to its interpreter.
The Cypress binary must already be installed, along with its operating-system
dependencies. A local server and browser process must be permitted by the runtime.

Run one spec when investigating a failure:

```bash
node tests/cypress/run.mjs --spec=tests/cypress/e2e/recovery.cy.js
```

Run only the six simple, human-readable examples:

```bash
node tests/cypress/run.mjs --spec=tests/cypress/e2e/simple_tests.cy.js
```

## What the launcher does

1. Creates a unique, marked workspace under the operating system's temporary
   directory. Fixture actions refuse the repository, demo directory, unmarked
   directories, and a database symlink pointing outside that workspace.
2. Copies static assets and builds the current frontend into that workspace.
   It does not overwrite the application's generated JavaScript bundle.
3. Creates fixtures from the real schema, then starts the unmodified Flask
   application with a test-only database/static path and an available loopback
   port. The development server at port 8000 is not reused.
4. Runs the separate `isolated.config.mjs`. Every test starts with a database
   reset and Cypress browser isolation. Real authentication and normal API
   mutations are used; request interception deliberately simulates failures.
5. Saves result JSON, failure screenshots, videos, and server logs in
   `tests/cypress/artifacts/<run timestamp>/`. `artifacts/latest.json` identifies
   the latest completed run. These generated files are ignored by Git.
6. Stops the test server, checks that the demo database's contents have the same
   hash as before the run, and removes the temporary workspace after normal
   completion, including test failures. Interruptions may leave temporary files
   for inspection; the launcher terminates its server on SIGINT/SIGTERM.

Fixture SQL is restricted to fixed reset/snapshot actions; browser tests cannot
submit arbitrary SQL through a task. Six test accounts span teachers, substitutes,
and administrators in two schools. Three classrooms, three students, a lesson,
and a note provide an independent starting point. Fixture credentials are
nonproduction test data.

## Specs and expectations

| Spec | Coverage |
| --- | --- |
| `auth-navigation.cy.js` | Actual login/logout UI, incorrect-password recovery, and a bookmarked classroom URL |
| `handoff.cy.js` | Real teacher/substitute handoff, selected-class scope, read-only controls/API enforcement, invalid-code feedback, redemption retry, future windows, and post-redemption refresh failure |
| `recovery.cy.js` | Note HTTP/network/validation failures, lesson retry, note-edit preservation, delete retry, cancellation, and edits entered while a save is pending |
| `seating.cy.js` | Chart creation and persistence, student movement, clearing, occupied-grid resizing, capacity validation, failed creation/edit retries, cancellation, and deletion |
| `simple_tests.cy.js` | Six Given/When/Then examples: teacher login, incorrect password, lesson viewing, note persistence, moving a student, and cancelling a note |

The save tests check visible form state and fixture database contents. A passing
failure-recovery test requires a real retry to persist exactly one intended item.
The network-outage test blocks all browser connection retries until the test
explicitly restores service. A deliberately injected HTTP 500 is a test condition,
not itself a product bug.

The slow-save test accepts either preventing further editing or retaining text
entered after the request started. It does not require one particular UI design.
The current application permits those edits and then loses them; that failure
remains visible.

No retries, skips, expected-failure wrappers, global exception suppression,
application-route mocks, or production fixes hide known bugs. The bookmarked URL
test intentionally reproduces existing bug 1. Newly confirmed product failures
are recorded in [the bug sheet](../../TESTING_BUG_FINDINGS.md).

The original `cypress.config.js` and `bin/substitute_handoff_test` remain unchanged
with their recorded path bugs. Use this launcher, rather than `npx cypress run`
with the original configuration.

## Tracking incomplete coverage

See [COVERAGE.md](COVERAGE.md) for executed, failed, untested, and deferred
workflows. Clearly unimplemented features in
[DEFERRED_FEATURES.md](../../DEFERRED_FEATURES.md) are tracked as deferred; they
are not counted as passing tests or newly discovered bugs. Automatic hiding at
expiration and two-tab overwrite confirmation are included in that deferral.

For fixture-isolation checks without launching a browser:

```bash
env/bin/python -m pytest tests/test_cypress_isolation.py -q
```

These tests verify rejection of unsafe paths and that reset restores fixture
data. The existing pytest suite is independent of the browser run.

The configuration and failure simulation follow Cypress's official
[configuration reference](https://docs.cypress.io/app/references/configuration)
and [network interception reference](https://docs.cypress.io/api/commands/intercept).
