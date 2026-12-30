# 46. The chat list shows the threads the server returned, paged by cursor

Date: 2026-12-14

## Коротко

- Вкладка Active читає треди агента сторінками за курсором і довантажує їх під час прокрутки.
- У списку лише чати, які повернув сервер або додала подія із сокета: нове повідомлення чи новий активний чат. Інакше помилка сервера була б непомітною.
- Item списку малюється з даних треду, а не задачі. Задача каже лише, коли чат з'явився на вкладці і коли зник; за задачами рахуються й лічильники вкладок.
- Порядок чатів у списку тримають thread previews з chat-web-sdk: за останнім змістовним повідомленням, найновіші зверху.
- Пошук і фільтр непрочитаних виконує сервер. Вкладка Snoozed без пагінації, пошук у ній на клієнті.
- Відкрите: KI-80, KI-81, TD-35.

## Status

Accepted. Implemented by [WS-55](https://webitel.atlassian.net/browse/WS-55); the
backend side is [WMSG-515](https://webitel.atlassian.net/browse/WMSG-515).
The Snoozed tab and the tab indicators are
[ADR-0011](0011-chat-list-stays-the-task-feed.md)'s, the split into tabs is
[ADR-0008](0008-snoozed-chats-split-the-task-feed.md)'s.

## Context

WS-55 asks for the Active tab to page on scroll (AC_02.01.02). The call-center task
feed arrives whole and has no pages; the chat backend's `GET /v1/threads` has them.

The product owner's answer on WS-55 (2026-10-29) is that the Active tab has only
active call-center chats, and snoozed ones live on the Snoozed tab alone. A thread
list also holds internal chats, and leaving them out on the client would make a page
show fewer items than it read. So the server leaves them out (`queued`).

A chat can leave the result while the agent scrolls. Paged by offset, the next page
would then skip one; a cursor (`next_cursor { id, value }`) pins where a page stopped.

## Decision

**The Active tab's pages come from `GET /v1/threads`**, sorted by `last_msg_at`,
newest first, only threads from a call-center queue (`queued`), snoozed ones
excluded, read by cursor. A page that does not fill the panel leaves the end of
the list in view, and the next page is read.

**The list shows what the server returned, and nothing it did not.** Which chats
belong on the tab is the server's to decide, so the list does not work it out again
from the task feed. If it filled the gaps itself, a wrong answer would look right:
an empty page would still show every chat, and nobody would notice the error.

**A socket event adds a chat whose page is not loaded yet**, because the agent has
to see it now, not after scrolling to it. Two events do: a new message in an active
chat, and a chat joining the tab (accepted, transferred to the agent, back from
Snoozed). A system notice does not: it does not move a chat up either. The socket
brings messages of internal and snoozed chats too, so a message adds only a chat
the agent has an active task for. The added chats are kept apart from the pages' ones, so a reload
replaces only the pages and does not lose a chat accepted while it was reading.
Under a search they are not shown: the list is what the server found.

**A chat leaves the list when its task ends or the agent snoozes it**, at once,
without a read: the task feed and the snoozed set tell it. So a chat the agent has
left stays through post-processing, but only until the list is read again: the
server leaves it out (KI-81).

**An item is drawn from the thread, not the task**: the client's name from `members`,
the queue from `queue`, both held by the previews. The task's own thread is a
snapshot from when the chat was distributed, and two sources for one item could
disagree. So a thread only heard of from the socket has no item until it is read.

**The items go by the last content message, newest first.** Of the two orders the
product asked for ([demo feedback, 2026-07-28][demo]) this is the one that needs no
sort icon; the other, longest waiting first, comes with the icon, which is not MVP
(US_02.01). A newly accepted chat takes its place by the same rule: the story says
only that it appears on the tab (AC_06.01.02), and one rule gives the same order
after a page reload.

**chat-web-sdk's thread previews keep that order**
([ADR-0038](0038-chat-list-rows-from-sdk-thread-previews.md)), because they follow
the socket and a page does not. They give the order only: they hold internal chats
and pages not loaded yet too.

**Search and the unread filter are the server's** (`q`, `unread`); changing either
reads the list again from its first page. The search goes by the other participants'
names only (`qScope`): by default the server also matches the agent's own name, so
typing it would find every chat. Under the unread filter, a chat read
since its page came is hidden at once rather than left until the next read. The
Snoozed tab is not paged (WS-57) and is still searched on the client.

**A page brings what its items show.** It is read with chat-web-sdk's
`THREAD_PREVIEW_FIELDS` and handed to the previews, so the items show with their
page. With only ids the list would stay empty until the previews' own read
answered, and its end, in view, would ask for page after page. The previews still
read every listed chat by id, for the unread count over all active chats, and
follow the socket (ADR-0038). After a reconnect the previews read their
threads again themselves; the list reads again from its first page too, for what
the server's search or unread filter finds by then.

**The tabs and the search stay put; only the items scroll**, so the end of the list
is watched inside the area that scrolls.

## Considered options

- **Keep the list the whole task feed.** No paging, which WS-55 asks for.
- **A window over the feed.** Pages nothing on the server, and leaves the search
  and the unread filter on the client.
- **Show every thread above the last loaded one, and all of them after the last
  page.** Needs no events, but shows chats the server did not return: one old chat
  on the first page opens almost the whole list, and an empty answer opens all of it.
- **Any action moves a chat up.** The product complains of the opposite already:
  chats the agent has just answered stay above those waiting for an answer.

## Consequences

- The tab indicators count the task feed, so the Active count stays exact; the
  unread count covers every active chat, as the previews read them all. The
  backend's thread counters count internal chats too, so they are not used.
- The chats of the first pages are read twice on start: by the page and by id.
- A thread the server has returned already is skipped when a page brings it: the page
  may be older than a read, and would bring the unread count back.
- A page asked for just before a chat was finished or snoozed can still bring it: it
  then shows until the next reload.
- The pages are sorted by `last_msg_at`, the items by the last content message. If
  the backend counts system notices in `last_msg_at` (not confirmed), a thread of
  the next page can land among the items already shown instead of below them.
- An error in the server's filter shows in the panel at once, while the Active
  indicator, which counts tasks, does not change (KI-80).
- A failed page keeps the items shown and reads no more until the next reload; a
  failed reload keeps the items it would have replaced. The agent is not told of
  either (TD-35).
- A thread that moved up can come again on a later page and is kept once; only
  the newest reload's pages land, so a page read for an older search or filter
  is dropped.

[demo]: https://webitel.atlassian.net/wiki/spaces/WPR/pages/1858961441
