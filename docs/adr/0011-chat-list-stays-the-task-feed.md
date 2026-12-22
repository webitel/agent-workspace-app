# 11. The chat list stays the task feed

Date: 2026-10-29

## Коротко

- Рядки списку чатів — це задачі агента зі стрічки call-center, а не треди з чат-бекенду. Тому внутрішніх чатів у списку немає.
- Пошук іде по задачах на клієнті. Пагінації немає: стрічка приходить цілою.
- Кількість непрочитаних беремо з бекенду (ADR-0038). Лічильники вкладок точні.
- Відкрите: KI-17 (специфікація просить пагінацію під час прокрутки).

## Status

Accepted. Implemented by [WS-55](https://webitel.atlassian.net/browse/WS-55); the
backend side is [WS-54](https://webitel.atlassian.net/browse/WS-54). Its decision
that the list is searched on the client with no paging, and its rejection of rows
from `GET /v1/threads`, are superseded for the Active tab by
[ADR-0039](0039-chat-list-pages-threads-by-cursor.md); the rest stands. Builds on
[ADR-0008](0008-snoozed-chats-split-the-task-feed.md), which it leaves standing.
How a row's last message and unread count are read is
[ADR-0038](0038-chat-list-rows-from-sdk-thread-previews.md).

## Context

WS-55 asks for the left panel's Active tab to page on scroll, search by name and
narrow to unread chats. The chat backend answers each of those for its own
thread list: `GET /v1/threads` pages (`page`, `size`, `next`), searches (`q`) and
filters on unread (`unread=true`), and each thread carries `unreadCount`. The
chats table in the central panel reads from that endpoint.

That raised the question this record settles: should the left panel be built from
those threads instead of the call-center task feed (`chatTaskList`)?

The product owner's answer on WS-55
is that the left Active panel holds **only active call-center chats**, and that
snoozed ones live on the Snoozed tab and nowhere else. A thread list also holds
internal chats, which have a thread and no task. They are reached from the chats
table, not from the left panel.

## Decision

**The chat list's rows stay the agent's tasks**, split into Active and Snoozed as
ADR-0008 has it. A task is a call-center chat by definition, so internal chats
are left out by construction rather than by a filter that has to be kept right.

**A row's unread count is the backend's**, read from the thread list for the
listed threads (ADR-0038). The unread filter narrows the Active tab to chats
with unread messages; on the Snoozed tab it switches to Active with the filter
on (AC_02.02.04).

**Search is over the tasks, on the client, and there is no paging.** The task feed
arrives whole from the call-center socket, so the list shows every chat in it and
narrows by a search on the client's name or username. Paging belongs to the chats
table in the central panel, whose rows are read from REST a page at a time.

**The previews follow every chat the agent has**, whether or not the search or
the filter hides it, so its last message and count stay current.

**The tab indicators stay exact.** The task feed is whole, so a tab's grey number
is its real chat count and the green one is the real number of unread chats,
whatever the search or the filter leaves showing.

## Considered options

- **Rows from `GET /v1/threads`.** It lists internal chats in
  the left panel, which the product owner rules out, and filtering the threads
  down to those that have a task by hand leaves each page part hidden, so counts
  and paging are inexact. It also changes what a chat with no task opens as.
  Rejected.
- **Unread worked out on the client** from the messages the app sees. A count
  that restarts from zero on every load reads as fact (ADR-0001). Rejected for the
  backend's own.
- **A window over the feed** (twenty chats, growing on scroll), to bound the
  history requests. The feed is whole, so paging it
  only hides chats the agent has, and the call-center list is not paged.
  Rejected.

## Consequences

- A chat the agent can see in the chats table but not in the left panel (an
  internal one) has no unread count in the panel by design.
- The list reads every chat the agent has, as soon as it is listed (ADR-0038). A
  call-center agent holds a bounded number of chats, which is why this is
  accepted.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-17
(no paging on scroll, though AC_02.01.02 asks for it).
