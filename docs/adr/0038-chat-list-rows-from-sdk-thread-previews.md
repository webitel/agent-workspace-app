# 38. The chat list's rows read chat-web-sdk's thread previews

Date: 2026-12-09

## Status

Accepted ([WS-218](https://webitel.atlassian.net/browse/WS-218)).
Builds on [ADR-0011](./0011-chat-list-stays-the-task-feed.md), whose rows are
the agent's tasks; this record says how a row's last message and unread count
are read. ADR-0011's paging and search are superseded by
[ADR-0039](./0039-chat-list-pages-threads-by-cursor.md), which pages the rows and
shows them in these previews' order.

## Context

A chat list row shows its chat's last message and the agent's unread count.
The rows are the agent's tasks (ADR-0011); each needs the thread's newest
message and count, kept current while the list is open.

Options considered:

1. **Read history per listed chat** and keep the newest from the chats socket,
   reading all again after a reconnect. One request per chat, and no unread
   count: the backend gives it only on the thread.
2. **One read of the listed threads by `ids`**, kept current by chat-web-sdk's thread previews (`createThreadPreviews`).
   Seeded with threads as `fetchThreads` returns them, they hold each thread's
   newest message (`lastMsg`) and the agent's unread count (`unreadCount`).
   They follow the chats socket: a new message raises the count unless the
   agent wrote it, edits and deletions change the newest message, and a read
   moves the count down, from this window or the agent's other devices
   (`MessageStatus`). After a reconnect, or when the browser tab is shown
   again, they read their threads again.

## Decision

Option 2.

**The previews store wraps one thread previews instance**, built once the chats
socket exists. It is told who the agent is, which tells their own messages
apart: their chat account's contact, or before it answers the webitel contact
whose subject is their user id, which is the same contact.

**The listed chats are read by id**, those the previews do not hold yet, in
`fetchThreads({ ids })` pages of 100 (the most the API answers), whenever the
list changes. That read gives each row its last message and unread count. A
chat the answer leaves out, or a page that fails, is read again on the next
change of the list. A chat that leaves the list and returns is not read again:
the previews kept following it. The list is the task feed: the store reads the
chats store's listed threads itself, and only the list's rows ask it for a
thread, though the previews hear of every thread the agent is in.

**A row's last message is the thread's newest**, whatever it is: a system notice
(a member joined, the chat was transferred) shows its time and no text.

**A read drops the count at once.** A chat session's timeline is given the
previews, and tells them when it read the thread.

**The chats nav badge counts what the Active tab's green indicator counts**: the
active chats with unread messages. A snoozed chat waits on the Snoozed tab and
does not call the agent back. No chat counts as unread while it is not known
who the agent is: the previews could not tell their messages from the
client's.

## Consequences

- The list costs one request per 100 newly listed chats, and no request on
  reconnect beyond the previews' own.
- The unread count, the unread filter and the Active tab's green indicator work
  on what the backend counts. They stay hidden until the first read answers:
  before then "nothing is unread" would be a gap, not a fact, and the filter
  would empty the list for no reason. An empty answer is an answer.
- Another device reading a chat is heard of from the socket, when it sends
  `MessageStatus` for the agent.
- The coordinator does not pass socket messages to the previews nor read them
  again on reconnect; `useChatsSocket` does not fan out `ThreadMessage`.
