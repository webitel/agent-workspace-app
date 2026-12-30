# 16. The transfer popup's agents list is a ui-datalist table store, searched on the debounced event

Date: 2026-11-10

## Коротко

- Список агентів у попапі переведення — табличний стор `createTableStore` з `@webitel/ui-datalist`, як інші таблиці. Пошук не потрапляє в маршрут (`disablePersistence`).
- API-модуль повертає готові рядки `TransferAgentRow`. Самого агента в списку немає.
- Попап має одне поле пошуку і передає запит вкладкам лише на debounced-подію `search`. Кожна вкладка — окремий компонент зі своїм списком і вибраним рядком.
- Повторний клік по вибраному рядку знімає його вибір. Так працює кожна вкладка.
- Якщо вибраного рядка немає в новому списку, таблиці Agents, Queues, Users і Dialplans скидають вибір.
- Відома гонка: стор бере останню відповідь, що прийшла, а не відповідь на останній запит. Відкрите: TD-25, KI-49…KI-51.

## Status

Accepted. Implemented by [WS-95](https://webitel.atlassian.net/browse/WS-95).
The reset on unmount is superseded by
[ADR-0029](0029-transfer-tab-lists-keep-filters-on-unmount.md).

## Context

The transfer popup has one search field above four tabs (Agents, Queues, Users,
Dialplans). Each tab lists a different kind of destination, from a different
endpoint, and the agent picks one row to consult or blind-transfer to. Agents,
Queues (ADR-0027), Users (ADR-0028) and Dialplans (ADR-0044) each have a body of
their own. The chat transfer popup (ADR-0034) shows the same Agents
table.

Every table in the app already reads its list through `createTableStore` from
`@webitel/ui-datalist`. The popup differs from them in two ways: it is opened
and closed many times over one page, and its search is not a page-level
concern, so it must not show up in the route query of the page beneath.

## Decision

**The agents list is a `createTableStore`**, like the other tables, with
`disablePersistence` so its search stays out of the route. Its `apiModule` is
a module of its own (`ui/transfer/api/transferAgentsApiModule.ts`) and the store
only wires it to the headers and passes it the agent's own user id, which keeps
the API call apart from the store setup.

**The api module returns rows, not api models.** `getList` runs the response
through `applyTransform`, mapping each `EngineAgent` onto the module's own
`TransferAgentRow` (`toTransferAgentRows`), so the store's `dataList` is what
the table draws and no component adapts SDK objects. An agent without an `id`
is left out: the generated model marks `id` optional, and a row is selected and
transferred to by it.

**The agent themself is not listed**, by `notUserId`, which takes user ids; the
store passes the id from the user store, as an API module does not read stores.
Its status column reads two api fields (the agent status and the presence, for
DnD), so `user_presence_status` is requested on top of the header fields, and so
is `user`, whose id a chat is transferred to (ADR-0034).

**The popup owns the search; each tab body is its own table.** The popup keeps
`searchInput` (the field's text) apart from `searchQuery` (what the list
searches by) and moves the second on the search bar's debounced `search` event,
not on every `input`. A tab body takes `search` as a prop and owns its list and
its selected row (`v-model:selected-row-id`), so a tab body is added as a
component, with a `TRANSFER_MODES_BY_TAB` entry for the modes its rows allow.
The popup still branches by tab when a row is transferred to
(`requestTransferToRow`): a Queues row goes to `requestTransferToQueue`, a
Users row to `blindTransferToUser`, a Dialplans row to
`blindTransferToDialplan`, a consult to an Agents row is placed in the popup, and
anything else only emits `transfer`. A
Blind transfer to a typed number is placed in the popup too; a Consult to a typed number is the one
case that reaches that emit, and nothing listens to it (TD-25).

**The table sets the store up on mount and clears only its rows on unmount**
(ADR-0029). The store is
a singleton and the popup opens many times. Adding the `search` filter after
`setupStore` is the filter change the store's watcher reloads page 1 on, so a
mount loads once; `initialize` would load as well and race that watcher on a
remount.

**A second click on the selected row clears it**, on every tab. AC_13.07.10
describes it for Users only; behaving alike across tabs was chosen over a rule
the agent has to learn per tab.

**A selected row that leaves the list is no longer selected.** The old rows
stay on screen, and can be clicked, until the answer to a new search arrives,
so clearing the selection when the search starts is not enough: a call could go
to a row the agent no longer sees. The Agents, Queues, Users and Dialplans tables clear
`selectedRowId` once their `dataList` has no such row; a row picked while the
answer was pending stays selected if the new list still has it. The Agents
table does so in the chat transfer popup too. The Bots table there does not,
but that popup reads the picked row from the list, so a bot that is gone cannot
be transferred to.

## Considered options

- **A hand-written list** (own state, own paging) as the first Agents tab, with
  the table store left for later. Faster to write, but it would be the one table
  in the app not built from the store, and the other tabs would copy it.
  Rejected.
- **One table for every tab**, switching its api module. The tabs differ in
  columns, row cells and which transfer a row allows, so the table would branch
  on the tab. Rejected for a component per tab.
- **Request on every `input`.** Sends a request per character. Rejected for the
  debounced `search` event.

## Consequences

- The store applies the last answer to arrive, not the answer to the last
  request, so a slow answer to an older search can replace a newer one. The
  debounce makes it rare, it does not remove it. The fix belongs in
  `@webitel/ui-datalist`, not in this module, and is left open.
- The channel states of AC_13.07.04 (Busy, Offering, Waiting and the rest) are
  not shown yet: how they map to the status indicators is not settled, so a
  status the list does not know is left absent rather than shown as another one
  (ADR-0001).
- Every further tab inherits the same shape (an api module, a table store, a
  body component that takes `search`).

## Known gaps

Ours to fix, in [TECH_DEBT.md](../../TECH_DEBT.md): TD-25 (Consult is enabled
for a typed number, but only emits `transfer`, which the popup's one mount does
not handle, so the button does nothing). Open around this decision, in
[KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-49 (the last answer to arrive
wins), KI-50 (no channel states) and KI-51 (the status label beside `wt-badge`).
