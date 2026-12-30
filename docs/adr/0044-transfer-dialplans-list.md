# 44. The transfer popup lists only dialplans that allow a transfer, and hands the call over by a raw socket request

Date: 2026-12-30

## Коротко

- Список діапланів у попапі переведення — `createTableStore`, як черги (ADR-0027). У списку лише діаплани з дозволом «Allow transfer»: на інші бекенд не переводить.
- Рядок показує іконку, назву й опис. Доступна лише BLIND.
- SDK не має методу для переводу на діаплан. Застосунок сам надсилає запит `call_bt_dialplan` через сокет, як cc-workspaces.
- Після прийнятого переводу кнопки лишаються заблокованими, як для номера.
- Вимкнені діаплани теж є в списку.
- Відкрите: KI-49, KI-77, KI-78.

## Status

Accepted. Implemented by [WS-274](https://webitel.atlassian.net/browse/WS-274),
a subtask of [WS-95](https://webitel.atlassian.net/browse/WS-95).

## Context

The Dialplans tab (AC_13.07.07) lists dialplans with an icon, a name and a
description, searched by name. A selected row can only be blind-transferred to
(AC_13.07.11). It is the last of the popup's four tabs to get a body.

A dialplan has an "Allow transfer" setting in Admin. The acceptance criteria do
not mention it. The backend refuses a transfer to a dialplan without it, and
cc-workspaces lists only the dialplans that have it.

The SDK's `Call` has `blindTransfer` for a number and `blindTransferQueue` for a
queue, and nothing for a dialplan.

## Decision

**The list is a `createTableStore` over `DialplansAPI.getList`**, with the same
shape, loading, search and selection as the Queues tab (ADR-0016, ADR-0027,
ADR-0029). `transferDialplansApiModule` always sends `allowTransfer: true`, so
the agent is not offered a dialplan the backend would refuse. A dialplan without
an `id` is left out, as a row is transferred to by it.

**The transfer is the socket request `call_bt_dialplan`** with the call's `id`
and a numeric `dialplan_id`, sent through the socket client's `request`. The raw
request is isolated in one function, `requestBlindTransferToDialplan` in
`features/calls/api/`; `blindTransferToDialplan` in the call transfers store
checks the call and reports a failure, as for the other transfers. It is the request
cc-workspaces sends. The backend finds the dialplan's schema itself.

**An accepted transfer keeps the buttons locked** until the call leaves the
list, through the same `submitBlindTransfer` as a typed number and a user's
extension, so a second click cannot send the transfer again.

## Considered options

- **Dial the dialplan like a number**, with `blindTransfer`. Rejected: a
  dialplan has a pattern, which is a regular expression, not a number to dial.
- **Wait for an SDK method.** Rejected: the backend already takes the request
  and cc-workspaces already sends it. If the SDK gets a method, only
  `requestBlindTransferToDialplan` changes.
- **Leave disabled dialplans out in the app.** Rejected for now: the endpoint
  cannot filter by `disabled`, so pages would come out shorter than asked for,
  and the acceptance criteria do not say to hide them.

## Consequences

- The action name and its fields are written in the app, not typed by the SDK,
  so a change on the backend is not caught by the type check.
- A disabled dialplan is listed like any other. To hide or mark one in the app,
  request `disabled` in `fields` first: `DialplansAPI.getList` fills in `false`
  for a row that comes without it.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-49
(a transfer list shows the last answer to arrive, not the latest), KI-77 (the
transfer popup lists disabled dialplans) and KI-78 (a transfer to a dialplan is
not checked on a live call).
