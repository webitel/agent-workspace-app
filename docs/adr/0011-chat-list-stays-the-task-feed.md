# 11. The Snoozed tab and the tab indicators stay on the task feed

Date: 2026-10-29

## Коротко

- Вкладка Snoozed це задачі агента зі стрічки call-center, а не треди з чат-бекенду: без пагінації, пошук на клієнті.
- Лічильники обох вкладок рахують задачі, тому вони точні, хоч би що показував список.
- Кількість непрочитаних беремо з бекенду (ADR-0038).
- Чати вкладки Active віддає сервер, про це ADR-0046.

## Status

Accepted. Implemented by [WS-55](https://webitel.atlassian.net/browse/WS-55); the
backend side is [WS-54](https://webitel.atlassian.net/browse/WS-54). Which chats the
Active tab shows is [ADR-0046](0046-chat-list-pages-threads-by-cursor.md)'s. Which of
the agent's tasks are snoozed is
[ADR-0008](0008-snoozed-chats-split-the-task-feed.md)'s, and how what an item shows is
read is [ADR-0038](0038-chat-list-rows-from-sdk-thread-previews.md)'s.

## Context

The left panel has an Active and a Snoozed tab, each with a count of its chats. The
agent's chats are known from two places: the call-center task feed (`chatTaskList`),
which arrives whole from the socket, and the chat backend's `GET /v1/threads`, which
is read a page at a time and also holds internal chats, which have a thread and no
task.

The product owner's answer on WS-55 is that the panel holds **only active call-center
chats**, and that snoozed ones live on the Snoozed tab and nowhere else. Internal
chats are reached from the chats table.

## Decision

**The Snoozed tab's items are the agent's snoozed tasks**, all of them, with no
paging. A task is a call-center chat by definition, so internal chats are left out by
construction. Snoozed chats are few, and the feed has brought them already.

**The Snoozed tab is searched on the client**, by the client's username, name or
phone: every chat it holds is there, so a request would find nothing more.

**The tab indicators count tasks.** The feed is whole, so a tab's grey number is its
real chat count and the green one is the real number of unread chats, whatever the
search, the filter or the pages loaded so far leave showing.

**A chat's unread count is the backend's**, read for every chat of the feed
(ADR-0038), whether or not the list shows it. On the Snoozed tab the unread filter
switches to Active with the filter on (AC_02.02.04).

## Considered options

- **Counts from the loaded threads.** They grow as the agent scrolls, so they would
  not say how many chats there are. Rejected.
- **Unread worked out on the client** from the messages the app sees. A count
  that restarts from zero on every load reads as fact (ADR-0001). Rejected for the
  backend's own.

## Consequences

- An internal chat is in the chats table and not in the left panel, so the panel has
  no unread count for it by design.
- The Active count can be larger than the number of items on the tab: pages not
  loaded yet, or chats the server leaves out (ADR-0046, KI-80, KI-81).
- The unread count of every chat the agent has is read as soon as it is listed
  (ADR-0038). A call-center agent holds a bounded number of chats, which is why this
  is accepted.
