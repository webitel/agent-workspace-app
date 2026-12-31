# 10. Closed chats are the threads the agent has left

Date: 2026-10-23

## Коротко

- Закритий чат (Closed chat) — тред, з якого агент вийшов. Його читаємо з чат-бекенду (`/v1/threads/left`), не з call-center. Один тред — один закритий чат, але на вкладці Closed він має окремий рядок на кожен захід агента.
- Вікно чату показує закритий чат на тому самому маршруті `/chats/:threadId`, коли за тредом немає задачі. Якщо задача чату зникає, поки агент дивиться на нього, вікно закривається і агент переходить до активних чатів (`/chats`). Виняток: закритий чат, який агенту знову запропонували і який він не прийняв, лишається на екрані закритим.
- Закритий чат має власний невеликий стор без сокета: колишній учасник не отримує подій.
- Початок, кінець, тривалість, черга й останнє повідомлення в рядку стосуються саме цього заходу. Чого бекенд не повертає, не показуємо і не вигадуємо. Reopen немає.
- Колонка Name показує ім'я CRM-контакту треду, як і на вкладці Active (ADR-0040). Без нього — ім'я в месенджері, далі читабельний username, далі телефон. Сортування й пошук ідуть за іменем у месенджері.
- Відкрите: TD-9, KI-22, KI-25, KI-26, KI-65, KI-69, KI-82.

## Status

Accepted. Implemented in [WS-46](https://webitel.atlassian.net/browse/WS-46)
(Closed tab) and [WS-100](https://webitel.atlassian.net/browse/WS-100) (Closed
chat card), as one stack; the backend side is
[WS-45](https://webitel.atlassian.net/browse/WS-45) and
[WS-96](https://webitel.atlassian.net/browse/WS-96).

## Context

Everything else the app shows about a chat starts from the agent's call-center
**Task**: the chat list, the chat window, the top bar, the processing form. Once
post-processing ends the task is released and leaves the feed, and the app has
nothing left to hang the chat on.

The chat backend has its own answer. `GET /v1/threads/left` lists the caller's
closed **Membership periods**, one row each: `id` is the period and `thread_id`
the thread, `created_at` and `updated_at` are when the caller joined and left,
and the row carries the thread's variables, its channel, its members and the
queue the chat came through in that period.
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
longer agree. A row opens its thread, and the card is one per thread; its top bar
shows the queue of the row opened last.

**A thread with a task in the feed is not filtered out.** The agent's closed
periods stay on the tab as the backend returns them, whatever the thread's state
now. While the feed holds a task for the thread, opening its row does not show
the Closed chat card, as the window goes by the task:

- the agent accepted the chat again: the live chat;
- the chat is offered to the agent and not accepted yet: the preview of the
  offered chat, read-only;
- the agent has left the thread, but its task is not finished: the ended chat,
  read-only, with the post-processing form if the task has one.

Once the task leaves the feed, the row opens the Closed chat card again. The
client does not drop such rows: it would leave holes in a page the backend has
already counted, and the periods did end.

**The chat window serves both, on the same `/chats/:threadId`.** A thread with no
task in the feed is shown as a Closed chat — but only after the feed's first
load, so a window already open in the app never flashes as closed. (A cold deep
link opens its window the same way, see Consequences.) A thread that is
neither active nor left shows "not found". "Not found" and a failed read offer
Retry.

**An active chat's window closes with its task.** When the task leaves the feed
with the chat on screen, whatever the reason (the form sent, its deadline passed,
no post-processing, a transfer, an offer declined or gone to another agent), the
agent goes to the active chats (`/chats`), and the chat is opened as a Closed
chat from the Closed tab or its URL. A chat released off screen moves nobody.
A Closed chat on screen that is offered to the agent again and not accepted goes
back to its Closed chat card: the agent was reading it, and never took the offer.

**A Closed chat has its own small store**, separate from the chat session: the
thread, history by cursor from `left_threads/messages`, and no socket. A former
member receives no events, and ADR-0007's session is defined by following the
socket. The store is keyed by the thread's id; the tab hands it the row's thread
under that id, not the period's.

**The tab and the card both read through `@webitel/chat-web-sdk`.** The Closed
tab is a datalist table over `searchLeft`. The card uses `findLeftThread`, which
asks `searchLeft` by `ids`, and the left thread's `fetchMessageHistory`. A left
thread cannot send, and its messages cannot be marked read. Its `id` is the
thread and its `membershipId` the period, which keys the row.

**A column shows what the period returns, and nothing approximated** (as in
ADR-0001):

- Started at and Ended at are the period's `created_at` and `updated_at`, and
  Duration is the time between them, counted on the client and sorted by the
  endpoint's `duration` key.
- Source is the period's channel: its logo by type and its name, in the same
  cell as on the Active tab. Queue is the period's queue.
- Message is the last ordinary message of the period. When nobody wrote during
  it, the endpoint's `last_msg` is a system one ("Member removed") and the cell
  stays empty.
- Name is the name of the CRM contact picked for the thread, loaded for the
  whole page in one request before it is shown, as on the Active tab
  (ADR-0040). Without one, or when it does not come back, it is the client's
  messenger name, else their username where a person can read it, else their
  phone. The client is the member whose contact was
  issued as neither `webitel` (agents) nor `bot`, so a transfer that leaves
  other agents among the members does not confuse it.
- Name, Source, Queue, Started at (the default, oldest first), Ended at and
  Duration sort, by the keys the endpoint takes. The search and the Name sort
  go by the client's name in the messenger, which the endpoint works out; it
  has no CRM names.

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
  mode explicit, but an old link would land on the wrong card once membership
  changes.
- **Turn the open window into the Closed chat card when its task leaves.** The
  agent keeps the history in view, but a chat they are done with looks like it
  never closed, and the read can run before the backend has recorded the leave.
- **A mode flag on the chat session store.** It would share the loading code, at
  the cost of a store whose lifetime rules (ADR-0007) do not apply to half of
  its instances.

## Consequences

- A chat the agent had several times is on the tab several times.
- A Closed chat opened without its thread in hand (a URL) costs one
  `/threads/left?ids=` request. Opening from the Closed tab hands the row's
  thread over and costs nothing.
- Messages the client wrote between two of the agent's periods, or after the
  last, are not part of the Closed chat. That is the backend's choice, and the
  card does not mark where one period ends.
- Name and Source columns and the card's contact icon (Е7,
  [WS-88](https://webitel.atlassian.net/browse/WS-88)) are not linked to the
  contact mini-card here.
- A window over a thread with no task keeps no chat session, and the Closed
  chat's store is dropped whenever its thread has a task again.
- "Feed ready" is taken to be the agent session being loaded, and that holds:
  `agentSession()` in webitel-sdk requests the agent's active tasks before it
  resolves, and `src/app/stores/workspace.ts` awaits it before
  `useChatsStore().initialize()`, while `main.ts` awaits the workspace before the
  app mounts. The feed is complete at startup, so `pending` is a guard users
  rarely see. It does stay in place for a session that has no agent (the
  workspace store only warns then), where the feed is never ready.
- A URL for a chat not opened this session (a deep link, a refresh) opens its
  window, and the feed decides between active and Closed, as for a row opened
  from the Closed tab.

## Known gaps

Ours to fix, in [TECH_DEBT.md](../../TECH_DEBT.md): TD-9 (without an agent
session a chat window loads forever). Open around this decision, in
[KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-22 (the Post-processing tab is always
disabled), KI-25 (only the agent's own periods, with no mark between them),
KI-26 (a Closed chat cannot be reopened), KI-65 (the search and the Name sort go
by the messenger name, not the CRM one), KI-69 (the messenger name comes before
the username, where AC_02.07.02 has the username) and KI-82 (Ended at and
Duration likely include post-processing, where AC_02.07.01 leaves it out).
