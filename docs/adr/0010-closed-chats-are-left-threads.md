# 10. Closed chats are the threads the agent has left

Date: 2026-10-23

## Status

Accepted. The Closed tab is [WS-46](https://webitel.atlassian.net/browse/WS-46),
the Closed chat card [WS-100](https://webitel.atlassian.net/browse/WS-100), its
contact in the right panel [WS-88](https://webitel.atlassian.net/browse/WS-88); the
backend side is [WS-45](https://webitel.atlassian.net/browse/WS-45) and
[WS-96](https://webitel.atlassian.net/browse/WS-96).

## Context

Everything the app shows about a chat so far starts from the agent's call-center
**Task**: the chat list, the chat window, the top bar, the processing form. Once
post-processing ends the task is released and leaves the feed, and the app has
nothing left to hang the chat on.

The chat backend has its own answer. `GET /v1/threads/left` lists the caller's
closed **Membership periods**, one row each: `id` is the period and `thread_id`
the thread, `created_at` and `updated_at` are when the caller joined and left,
and the row carries the thread's variables, its channel, the queue the chat came
through in that period, and the members who wrote during it.
`GET /v1/threads/{id}/left_threads/messages` returns a thread's history limited
to the caller's closed periods, and takes the thread's id: by a period's id it
returns nothing.

The spec says "closed" for two different things: a chat whose interaction is
over but which still sits on the Active list (AC_02.03.05–06), and the history on
the Closed tab. See **Ended chat** and **Closed chat** in `CONTEXT.md`.

## Decision

**The Closed tab lists Membership periods; a Closed chat is a thread.** It is
read from the chat backend, not from the call center. The tab shows the periods
as the backend returns them, one row each, so a chat transferred back to the
agent is a row per period, each with the queue it came through that time. Rows
are not grouped by thread on the client: with paging by scroll, a thread's
periods can land on different pages, and the sort and the next page would no
longer agree. A row opens its thread, and the card is one per thread.

**A thread the agent is a member of again is not filtered out.** Its earlier
periods stay on the tab as the backend returns them. Opening one opens the
thread as an active chat, since the window treats a thread with a task that way.

**The chat window serves both, on the same `/chats/:threadId`.** A thread with no
task in the feed is shown as a Closed chat — but only after the feed's first
load, so a window already open in the app never flashes as closed. (A cold deep
link is a different case: it is sent back to `/chats` and opens no window, see
Consequences.) A thread that is
neither active nor left shows "not found". When the agent leaves the thread with
its window open, the window turns into the Closed chat card in place, and its
history is read again from the left-threads endpoint.

**A Closed chat has its own small store**, separate from the chat session: the
thread, history by cursor from `left_threads/messages`, and no socket. A former
member receives no events, and ADR-0007's session is defined by following the
socket. The store is keyed by the thread's id; the tab hands it the row's thread
under that id, not the period's.

**Two clients, as on the Active side.** The Closed tab is a datalist table on
`@webitel/api-services`, like the Active table. The card reads through
`@webitel/chat-web-sdk` (`createLeftThread`, `findLeftThread`), whose left
thread cannot send and whose messages cannot be marked read.

**A column shows what the period returns, and nothing approximated** (as in
ADR-0001):

- Started at and Ended at are the period's `created_at` and `updated_at`, and
  Duration is the time between them, counted on the client and sorted by the
  endpoint's `duration` key.
- Source is the period's channel: its logo by type and its name, in the same
  cell as on the Active tab. Queue is the period's queue.
- Message is the period's `last_msg` as the endpoint returns it, system
  messages included, so the agent's "Member removed" shows there until the
  backend returns the period's last content message.
- Name is the client's name, else their username where a person can read it,
  else their phone (AC_02.07.02). The client is the member whose contact was
  issued as neither `webitel` (agents) nor `bot`, so a transfer that leaves
  other agents among the members does not confuse it. A period lists only the
  members who wrote in it: where the client stayed silent, Name is empty.
- Source, Queue, Started at (the default, oldest first), Ended at and Duration
  sort, by the keys the endpoint takes. Name does not sort, and the tab's
  search field is shown but its text is not sent: the endpoint sorts and
  searches (`q`) by the thread's subject, which is not the client's name ("New
  thread" for a messenger's thread).

**The contact is the thread's, as it is now.** The right panel of a Closed
chat's window, and the Closed tab's panel opened from a row's Name, show the
CRM contact an operator picked for the thread (`crm_contact_id`). It is not the
period's: every row of a thread opens the same contact, and one another operator
picked after the agent left is the one shown. A thread with none, or contacts
hidden by the system setting, shows an Unknown contact. Both panels are
read-only (ADR-0012). The window's panel follows the route like any other
(ADR-0019) and waits for the thread, which carries the contact: until the card
has it, the window has no toggle and the panel stays empty. A Name left empty
by a silent client is not clickable.

**No Reopen.** The backend has no reopen; a "via" send is a different feature
and is not offered under that name. The Post-processing tab is shown disabled
until the backend returns submitted forms; Info shows the thread's variables and
says the task's are not available.

## Considered options

- **Closed chats from the call center** (closed tasks / attempt history). Not
  checked against the API. The history would still have to come from the chat
  backend, so the card would read two backends for one chat.
- **One row per thread, grouped on the client.** Matches "one Closed chat per
  thread", but a thread's periods arrive page by page, so a row could change
  under the agent as the next page loads, and no server-side sort would hold
  for the grouped rows.
- **One row per thread from the backend** (first join, last leave, the sum of
  the periods). Not what the endpoint returns, and a thread's periods can come
  through different queues, so a grouped row would have to pick one.
- **A separate route for the card** (`/chats/closed/:threadId`). It makes the
  mode explicit, but the open window would have to redirect when the agent leaves
  the thread, and an old link would land on the wrong card once membership
  changes.
- **A mode flag on the chat session store.** It would share the loading code, at
  the cost of a store whose lifetime rules (ADR-0007) do not apply to half of
  its instances.

## Consequences

- A chat the agent had several times is on the tab several times, and a period
  in which the client wrote nothing has no Name.
- Opening from the Closed tab hands the row's thread over and costs nothing. A
  Closed chat opened without its thread in hand — the window turning closed in
  place after the agent leaves — looks it up with `findLeftThread`, which pages
  `/threads/left` and matches a row's `id`, the period, so it does not find the
  thread by the thread's id. `/threads/left?ids=` takes thread ids and returns
  every period of those threads.
- Messages the client wrote between two of the agent's periods, or after the
  last, are not part of the Closed chat. That is the backend's choice, and the
  card does not mark where one period ends.
- A period in which the client wrote nothing has no Name to click on the
  Closed tab; its thread's contact is in the Closed chat window's panel.
- ADR-0007's "a deep-linked chat that was never listed lives as long as its
  window" now applies to active chats only. A window over a thread with no task
  keeps no chat session, and the Closed chat's store is dropped whenever its
  thread has a task again.
- "Feed ready" is taken to be the agent session being loaded, and that holds:
  `agentSession()` in webitel-sdk requests the agent's active tasks before it
  resolves, and `src/app/stores/workspace.ts` awaits it before
  `useChatsStore().initialize()`, while `main.ts` awaits the workspace before the
  app mounts. The feed is complete at startup, so `pending` is a guard users
  rarely see. It does stay in place for a session that has no agent (the
  workspace store only warns then), where the feed is never ready.
- The chats workspace still sends a URL for a chat not opened this session back
  to `/chats`, as it does for active chats, so a deep link or a refresh does not
  reach a Closed chat card. The Closed tab opens its rows from inside the app.
