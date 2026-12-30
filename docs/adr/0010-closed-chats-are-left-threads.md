# 10. Closed chats are the threads the agent has left

Date: 2026-10-23

## Коротко

- Закритий чат (Closed chat) — тред, з якого агент вийшов. Його читаємо з чат-бекенду (`/v1/threads/left`), не з call-center. Один тред — один закритий чат.
- Вікно чату показує закритий чат на тому самому маршруті `/chats/:threadId`, коли за тредом немає задачі. Якщо задача чату зникає, поки агент дивиться на нього, вікно закривається і агент переходить до активних чатів (`/chats`). Виняток: закритий чат, який агенту знову запропонували і який він не прийняв, лишається на екрані закритим.
- Закритий чат має власний невеликий стор без сокета: колишній учасник не отримує подій.
- Чого бекенд не повертає (початок, кінець, тривалість, останнє повідомлення), не показуємо і не вигадуємо. Reopen немає.
- Відкрите: TD-9, KI-19, KI-20, KI-22, KI-25, KI-26.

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

The chat backend has its own answer: `GET /v1/threads/left` lists the threads the
caller has left, and `GET /v1/threads/{id}/left_threads/messages` returns their
history limited to the caller's closed **Membership periods**.
A left thread carries members, variables, its channel
and a queue (WS-96), but nothing about when the agent joined or left.

The spec says "closed" for two different things: a chat whose interaction is
over but which still sits on the Active list (AC_02.03.05–06), and the history on
the Closed tab. See **Ended chat** and **Closed chat** in `CONTEXT.md`.

## Decision

**A Closed chat is a thread the agent has left, one per thread.** It is read from
the chat backend, not from the call center. A thread the agent has rejoined is an
active chat only and is dropped from the Closed list.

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
thread from `/threads/left`, history by cursor from `left_threads/messages`, and
no socket. A former member receives no events, and ADR-0007's session is defined
by following the socket.

**Two clients, as on the Active side.** The Closed tab is a datalist table on
`@webitel/api-services`, like the Active table. The card reads through
`@webitel/chat-web-sdk` (`findLeftThread`, which asks `searchLeft` by `ids`, and the
left thread's `fetchMessageHistory`), which returns a thread that cannot send
and messages that cannot be marked read.

**What the backend does not return is left out, not approximated** (as in
ADR-0001): no Started/Ended/Duration from `thread.created_at`, no Message
from `thread.last_msg`, Duration not sortable, search hidden until it exists.
Source and Queue come from the thread's `channel` and `queue` (WS-96), and
only they sort, as the endpoint does. The client is the member whose contact the
chat backend issued as
neither `webitel` (agents) nor `bot` (WS-96), so a transfer that leaves other
agents in the thread does not confuse it.

**No Reopen.** The backend has no reopen; a "via" send is a different feature
and is not offered under that name. The Post-processing tab is shown disabled
until the backend returns submitted forms; Info shows the thread's variables and
says the task's are not available.

## Considered options

- **Closed chats from the call center** (closed tasks / attempt history). Not
  checked against the API — an attempt at least knows its queue — but a chat
  transferred back and forth is several
  attempts — several rows for one conversation — and the history would still
  have to come from the chat backend.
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
[KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-19 (no Started, Ended, Duration or
Message), KI-20 (the Closed tab has no search), KI-22 (the Post-processing tab
is always disabled), KI-25 (only the agent's own periods, with no mark between
them) and KI-26 (a Closed chat cannot be reopened).
