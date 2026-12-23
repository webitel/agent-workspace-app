# 43. PrimeVue is pinned to 4.5.4

Date: 2026-12-23

## Коротко

- PrimeVue зафіксовано на версії 4.5.4 через `overrides` у `package.json`.
- Причина: у 4.5.5 дата з часом, введена вручну в дейтпікер, не зберігається.
- Оновлення до 4.5.5 поверне цей баг, тому перед зміною версії треба перевірити дейтпікер.
- Ціна рішення: виправлення безпеки PrimeVue самі не прийдуть, за ними треба стежити (KI-70).
- PrimeVue 5 баг не має, але потребує комерційної ліцензії.

## Status

Accepted by the team.
[WS-243](https://webitel.atlassian.net/browse/WS-243).

## Context

The app does not depend on PrimeVue directly: `@webitel/ui-sdk` does, as
`^4.5.4`, and builds its `wt-*` components on it. This app's lock file held
4.5.5, while `cc-workspaces`, on the same ui-sdk, held 4.5.4, so the same
`wt-datepicker` worked there and not here.

In 4.5.5 the date picker's `populateTime` calls `ampm.toLowerCase()`. A 24-hour
time has no am/pm part, so the call throws. `onInput` swallows the error, the
model keeps its old value, and the blur writes that value back over what the
agent typed. Every `wt-datepicker` with `show-time` is affected, whether its
popup is open or not; a value picked in the popup does not go through the
parser and is kept.

## Decision

**`"primevue": "4.5.4"` in `overrides`**, an exact version, so neither
`npm run libs:up` nor a regenerated lock file moves it.

`processing-form-datetimepicker.test.ts` mounts the real picker and types a
time into it. It fails on 4.5.5, so a version that brings the bug back is
caught before it is merged.

**Changing the version**, for a security fix or anything else:

1. Change it in `overrides` and run `npm install`.
2. Check that `node_modules/primevue` is at the root, not inside
   `@webitel/ui-sdk`: `vite.config.ts` pre-bundles `primevue/*` from there
   (WS-209).
3. Run that test. If it fails, the version still has the bug, and the picker
   needs a fix of its own, in ui-sdk, before the update.

## Alternatives considered

**A fix in ui-sdk's `wt-datepicker`**, patching `populateTime` or parsing the
text itself. It would allow 4.5.5, at the price of our own code around a
PrimeVue internal. It is the way to go if a 4.x fix is needed and still carries
the bug.

**PrimeVue 5.** 5.0.6 has the parser fixed, but version 5 is no longer MIT: it
needs a commercial licence for a company over its community limits, and it is a
major update of the whole ui-sdk.

**Only the lock file on 4.5.4**, as in `cc-workspaces`. The next update of
the dependencies would bring 4.5.5 back unnoticed.

## Known gaps

- PrimeVue's security fixes have to be watched for by hand, and the pin
  protects this app only (KI-70).
