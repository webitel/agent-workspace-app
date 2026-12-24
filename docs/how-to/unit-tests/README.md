# Unit tests

How we decide what to test and how to write it. For where unit tests live and how
they are named, see "Test file naming" in [CONTEXT.md](../../../CONTEXT.md). For
Playwright, see the [e2e guide](../e2e/README.md).

```sh
npm run test:unit
```

Rules have stable IDs, so a review can refer to them. A deleted rule leaves a gap.

The rules apply to new and changed tests. Do not rewrite existing tests only to match
them. When a failed test itself has to change, its whole file is reviewed (TEST-17).

## What to test

### TEST-01 Start from what can go wrong

List the risks before writing a test, not the functions to cover. Go through three
groups: failure (a request fails, no microphone, no access), delay (an answer comes
after the user moved on), coincidence (a double click, two events at once).

- ❌ "`toggleHold` has no test yet"
- ✅ "A second click while the first hold request is in flight must not flip the call back"

### TEST-02 Test what is costly to break and hard to notice

First cover deliberate decisions, rare coincidences and SDK quirks; then the ordinary
scenario. Do not test spacing, CSS classes, or that Vue or a library works. A class is
worth a check only when it carries meaning, such as the colour of an agent's status.

- ❌ a snapshot of the whole component
- ✅ `still answers when another call refuses to hold`

### TEST-03 A bug fix comes with a test that fails without it

Add a test that reproduces the bug, and see it fail on the code without the fix. This
proves the cause is understood and keeps the bug from coming back unnoticed.
The test is needed before the merge; it can be written after the fix is checked in the
browser.

### TEST-04 No decision, no test

When it is not settled what should happen, ask the BA or the backend first. Do not fix
accidental behaviour in place with a test. When the behaviour is settled and only the
data format is not confirmed, write the test and mark the format (TEST-13).

- ❌ `logs a warning when mute fails`, while nobody decided whether the agent should know

## Wording

### TEST-05 The name states one promise

Name the behaviour so that it is clear without the code. One test holds one promise;
several `expect`s are fine when they all serve it.

- ❌ `works correctly`, `calls updateList`
- ✅ `keeps the unread filter when the next page loads`

### TEST-06 Check exactly what the name promises

Words like "before", "only", "once", "without" and "keeps" need a check of their own.

- ❌ "holds the call before answering another" checks only that both `hold` and `answer` ran
- ✅ it also compares `mock.invocationCallOrder[0]` of `hold` and `answer`

## Checks

### TEST-07 Check what the user gets or loses

Check the outcome that matters to the user, not a sign of it.

- ❌ after the contact reloads, the form is on screen
- ✅ after the contact reloads, the number typed into the form is still there

### TEST-08 Follow the user's path

When the promise starts with a user action, start the test from that action. Calling
the inner function directly misses a broken link between the two.

- ❌ "hangs up the call behind the declined offer" calls `callsStore.hangup('call-1')`
- ✅ it calls `offersStore.decline('call-1')`, as the card does

### TEST-09 Prove the starting state

When the expected value equals the initial one, first check that the state was
different. Otherwise the test passes even if nothing ever happened.

- ❌ the call ends → `expect(isCallInProgress).toBe(false)`, which is also the default
- ✅ `expect(isCallInProgress).toBe(true)` → the call ends → `toBe(false)`

### TEST-10 Prove that nothing happened

A test that something does not happen needs two checks: the situation did occur, and
the unwanted effect is absent.

- ❌ "does not surface a failed read" → `expect(wrapper.exists()).toBe(true)`, always true
- ✅ `expect(markRead).toHaveBeenCalled()` and `expect(mockEmit).not.toHaveBeenCalled()`

### TEST-11 Match partially only what does not matter

`objectContaining` and `toMatchObject` hide the fields they do not name. Name every
field whose loss would be a bug.

- ❌ `answer` called with `objectContaining({ audio: true })`: a lost `disableStun` passes
- ✅ `toHaveBeenCalledWith({ audio: true, disableStun: true })`

## Mocks and data

### TEST-12 What is mocked is tested elsewhere

Mock the borders first: server, socket, SDK, time. Mock an own module only when it has
tests of its own. After moving a file, check the `vi.mock` paths: a wrong path raises
no error, the mock just stops working.

- ❌ the badge test replaces the counter, and no test shows that the real one always reads 3

### TEST-13 Know where an expected value comes from

Take it from documentation, a real server answer or a requirement, not from our own
code: then the code and the test are wrong together. Mark a format the backend has not
confirmed in the test too, with `KNOWN-ISSUE(KI-n)` and an entry in
[KNOWN_ISSUES.md](../../../KNOWN_ISSUES.md).

## Trusting the result

### TEST-14 Make sure the test can fail

Required for every new test: break the code it protects for a moment, run the test,
then restore the code. A test that stays green protects nothing. For a bug fix, run it
on the code without the fix (TEST-03).

### TEST-16 Green unit tests do not prove the feature works

They check our half of the agreement with the server. Check a feature that depends on
the backend at least once against a live one. For UI, check it in the browser first,
then write the tests. When the server answers wrongly, do not work around it in the
app: report it and record it in [KNOWN_ISSUES.md](../../../KNOWN_ISSUES.md).

## When a test fails

### TEST-15 Find out why before changing anything

First decide whether the test is still worth having: what does it promise, and does
anyone need that promise? Then act on the cause:

- The code broke the promise → the test did its job. Fix the code, leave the test and
  its file alone, and tell the developer what it caught (TEST-18).
- The promise changed on purpose → change the test and its name.
- Only the structure of the code changed → the test is tied to the implementation,
  rewrite it.
- The test protects nothing, or another test covers it → remove it.

Never paste the new value just to make it green.

### TEST-17 One failed test: review its whole file

When the failed test itself has to change:

1. Check every test in the file against the rules above: is it worth having?
2. Draw a conclusion about the file as a whole: which risks it really protects from,
   and which it misses. Name every gap in the conclusion itself, even when the file is
   good overall, and if you broke the code on purpose to check the tests, say how many
   of those breaks they caught.
3. Propose the improvements as a diff and wait for the developer's approval: remove
   tests that protect nothing, rewrite weak ones, add the missing ones. Leave good
   tests as they are.
4. Apply the approved changes and describe them for the developer (TEST-18).

Put changes to tests that did not fail in a separate commit. When tests have to change
in 10 or more files, agree with the developer which files to review in full.

### TEST-18 Tell the developer what happened

Do it when a test caught a bug, and after adding, changing or removing tests in an
existing file, whether or not a test failed. A new test file needs no table. Write it
in the reply to the developer and in the PR description, never in the code.

**The test did its job.** Say so plainly, so that it does not look like a broken test:

> ✅ The test did its job. `call-card.test.ts`: "keeps the call when hangup fails" caught
> that a failed hangup removed the call from the screen. Fixed in the code, the test is
> unchanged.

**The tests were changed.** Give the conclusion about the file, then a row for every
added, changed or removed test. Explain the problem in full: what the test did, and
which bug it would have missed.

> `call-card.test.ts` protects ending a call, but missed a failed hold.

| Test | What is wrong with it | What it checks now |
|---|---|---|
| "ends the call" | It expected `isCallInProgress` to be `false` after the call ended, but `false` is also the default. The test passed even if the call had never started, so it would have missed a broken hangup (TEST-09) | The call is in progress first (`true`), and only then ended (`false`) |
| "renders" | It only checked that the component exists, which is always true. No bug in the card could make it fail (TEST-10) | Removed: "ends the call" already shows that the card works |
| "keeps the call active when hold fails" | It was missing: nothing checked what the agent sees when the hold request fails (TEST-01) | A failed hold leaves the call shown as active |
