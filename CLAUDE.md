# Agent Workspace

## Unit tests

- Read `docs/how-to/unit-tests/README.md` and follow it before you add or change a unit
  test, fix a bug, or deal with a failed test.
- A bug fix comes with a test that fails without the fix (TEST-03).
- When a test fails, do not edit it straight away. Find the cause first (TEST-15):
  - the code is wrong → fix the code, leave the test, and tell the developer that the
    test did its job and what it caught;
  - the test has to change → check every test in its file, draw a conclusion about the
    file as a whole, propose the improvements as a diff, and apply them after the
    developer approves (TEST-17).
- After adding, changing or removing tests in an existing file, report it in your reply
  and in the PR description as a table: test, what is wrong with it (in full), what it
  checks now (TEST-18). Never put this report in the code.
- When reviewing changes, check the new and changed tests against these rules and refer
  to the rules by ID, for example TEST-09.
