# 21. The Offline and Self-assigned tabs are datalist tables over socket lists: Offline is read a page at a time and not polled, Self-assigned shows the SDK's own live array, and each tab's count comes from the socket too

Date: 2026-11-13

## Коротко

- Вкладки Offline і Self-assigned — табличні стори ui-datalist над списками із сокета. REST для них немає.
- Offline читаємо через адаптер, сторінка за сторінкою, лише на дію агента. Таймером не опитуємо.
- Self-assigned тримає сам масив SDK `agent.waitingListCalls`, не копію. Тому таблиця оновлюється з кожною подією сокета.
- Копія або map над `dataList` для Self-assigned тихо заморозить таблицю.
- Сірий індикатор біля вкладки рахує всі записи, пошук на нього не впливає. Self-assigned бере кількість із SDK, вона оновлюється з сокета.
- Offline рахує бекенд (`total`) окремим запитом без пошуку. Читаємо його при відкритті розділу, при зміні сесії агента, при переході на вкладку Offline (разом зі списком) і після дзвінка учаснику. На Missed індикатора немає.
- Відкрите: KI-60 (список і лічильник Offline застарівають), KI-70 (невідомо, чи бекенд обмежує `total`).

## Status

Accepted. Implemented in
[WS-34](https://webitel.atlassian.net/browse/WS-34) (US_12.02, Offline) and
[WS-39](https://webitel.atlassian.net/browse/WS-39) (US_12.03, Self-assigned).
The tab indicators are
[WS-127](https://webitel.atlassian.net/browse/WS-127) (US_12.06).
What their rows do (calling, intercepting, the panel) is ADR-0014 and
ADR-0015; this record covers how the lists are read.

## Context

The Calls section's tables are `@webitel/ui-datalist` table stores, like
History and Missed: headers, sort, search, column resize and reorder, and
paging on scroll. Missed reads REST.

Neither of the other two lists has a REST endpoint. Both come over the agent's
websocket session (webitel-sdk), and in two different shapes:

- **Offline members** are a request and a reply: `agent.offlineMembers(q, page,
  perPage, sort, fields)` (`cc_fetch_offline_members`). The backend pages, sorts
  and searches. It matches `q` exactly. The SDK types a member only as `{ id:
  number; [key: string]: any }`. Since webitel-sdk 26.4.47 the reply also
  carries `total`, the members on all pages under the same `q`, but only when
  `fields` holds `'total'` (WAIP-158: the count costs the backend a pass over
  every member, so only a client that shows it asks).
  Nothing tells the app when the list changes.
- **Self-assigned calls** are pushed. The SDK keeps them in
  `agent.waitingListCalls` and pages, sorts and searches them itself:
  `setWaitingCallsQuery({ q, size, sort })` sets the query,
  `loadMoreWaitingCalls()` shows the next page, `hasMoreWaitingCalls` says
  whether there is one. It rewrites `waitingListCalls` in place (`splice`),
  never replacing the array. `waitingCallsAllCount` is the number of every
  waiting call it holds, before its search and paging, recounted on each push.

US_12.06 puts a grey count beside the Self-assigned and Offline tabs' names,
shown at all times, and none beside Missed.

`cc-workspaces` re-read the offline members every 15 seconds.

## Decision

**Both tabs are datalist table stores**, so they look and behave like the
other tables: the same headers, sorting, search, column persistence and
action panel. Each store gets an `apiModule` whose `getList` adapts the
store's params to the socket call.

**Offline: an adapter, read on demand, never polled.**
`offlineMembersApiModule` maps `search`, `page`, `size` and `sort` onto
`agent.offlineMembers`, adds the `*` wildcard (`starToSearch`) because the
backend matches `q` exactly, and recases the reply. The member's shape is
described in the app (`OfflineMember`) from the real reply. The table appends
pages on scroll. The list is read when the tab opens, on scroll, on a change
of sort or search, and after the agent calls a member (ADR-0014), and at no
other time.

**Self-assigned: the store holds the SDK's array itself.** `getList` passes
the store's search, size and sort to `setWaitingCallsQuery` and returns
`agent.waitingListCalls`, the very array, not a copy. The SDK keeps that array
current from the socket, so the table follows every push with no reload.
Next pages come from `loadMoreWaitingCalls()`, not from the store's
`appendToDataList`. The sortable columns' `field`s are the SDK's sort fields,
since the SDK does the sorting. The table loads the list again when the agent
session appears or changes.

**Wait time is not a running clock.** It shows `wait` as the SDK holds it.

**Each tab's count is every record, whatever the search leaves showing**, as
the chat list's grey Tab indicator is. The page draws it through a tab slot of
`page-wrapper`, with the same `wt-badge-new` as the chat list. It is hidden
until a count is known, and shows 0 once it is.

- *Self-assigned* reads `agent.waitingCallsAllCount`. The agent is reactive,
  so the count follows every push with no request.
- *Offline* asks the backend on its own: `getOfflineMembersTotal` sends an
  empty `q`, one row per page and `fields: ['total']`, and the rows are not
  used. A small store (`useOfflineMembersTotalStore`) keeps the answer, since
  the page shows it and the table changes it. The count is read when the Calls
  section opens or the agent id changes (a read without a session clears it),
  when the agent moves to the Offline tab, and after the agent calls a member,
  without holding the row's loader. The Offline table mounts again and re-reads
  its list on every move to its tab, so the count is read with it; leaving the
  tab reads nothing, and a page opened straight on Offline reads the count once.
  Overlapping reads keep the latest one, and a failed read keeps the last
  count.

## Considered options

- **Re-reading the offline members on a timer**, as `cc-workspaces` did every
  15 seconds, with every loaded page re-read in one request to keep
  the scroll. Rejected: no other table in the central area
  refreshes on a timer, and a table that appends pages would have to re-read
  all of them each time to stay correct.
- **Copying `waitingListCalls` into the store**, as a REST reply would be.
  The copy stops following the socket: the SDK splices the original, and the
  store's copy never hears of it.
- **Counting the Offline rows the table has loaded.** Wrong as soon as there
  is a second page, and it would change with the search.
- **Asking for `total` with the table's own page.** One request fewer, but
  that `total` is under the table's search, while the indicator counts every
  member, and the table does not read its first page while the agent is on
  another tab.
- **Reading the count when the Offline table mounts**, beside its list. It
  sits next to the table's own read after a call, but a page opened straight
  on Offline would read the count twice (the agent id's read and the table's),
  and each read costs the backend a pass over every member. Rejected for a
  page-level read as the tab opens, which is not immediate. That read relies on
  the table mounting again on each visit; a `keep-alive` around it would break
  it.
- **A separate API module for Self-assigned**, as Offline has. Rejected:
  there is nothing to adapt beyond passing the query on, so the
  `getList` lives in the store.

## Consequences

- The Offline list can be out of date: a member another agent called stays on
  screen until the list is read again. If the queue refuses a call to such a
  member, ADR-0014 only logs it.
- Self-assigned rows change under the agent while they look at them, as calls
  are taken or arrive.
- The Offline count can be out of date in the same way as the list, and the
  two can disagree: they are read by separate requests.
- `agent.offlineMembers` keeps its last reply on the agent
  (`_listOfflineMembers`), and the count's one-row reply replaces it. Nothing in
  the app reads that field; the SDK only removes a member from it on
  `hide_member`.
- The Self-assigned store's `next` is not used: the table asks the SDK
  (`hasMoreWaitingCalls`) whether there is more.
- Anything that copies or maps `dataList` for Self-assigned (a transform, a
  spread) silently freezes the table. Map in the template or in cells instead.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-60
(the Offline list and its count go stale), KI-70 (whether the backend caps the
Offline count is not known).
