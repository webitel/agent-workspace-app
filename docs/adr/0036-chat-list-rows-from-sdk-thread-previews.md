# 36. The chat list's rows read chat-web-sdk's thread previews

Date: 2026-12-09

## Status

Accepted. Implemented in [WS-218](https://webitel.atlassian.net/browse/WS-218).
Amends [ADR-0011](./0011-chat-list-stays-the-task-feed.md): how a row's last
message and unread count are read. Its main decision, that the rows are the
agent's tasks, stands.

## Context

A chat list row shows its chat's last message and, once the backend gives one,
its unread count. The chat previews store read ten history messages per listed
chat, kept the newest from the chats socket, and read them all again after a
reconnect. Unread was never filled: the backend count was planned through a
separate `unread=true` read (ADR-0011) and, before that, through a socket event
that the backend does not send.

ADR-0011 left one option open: hold every chat's last message from one read of
the threads by `ids`, for the day one history request per chat is too many.
chat-web-sdk 0.0.25 now has thread previews (`createThreadPreviews`). Seeded
with threads as `fetchThreads` returns them, they hold each thread's newest
message (`lastMsg`) and the agent's unread count (`unreadCount`). They follow
the chats socket: a new message raises the count unless the agent wrote it,
edits and deletions change the newest message, and a read moves the count down,
from this window or the agent's other devices (`MessageStatus`). After a
reconnect, or when the browser tab is shown again, they read their threads again.

## Decision

**The previews store wraps one thread previews instance**, built once the chats
socket exists and again once the agent's account is known, which tells the
agent's own messages apart.

**The listed chats are read by id**, those not read yet in one
`fetchThreads({ ids })`, whenever the list changes. That one read gives each row
its last message and unread count. The list is still the task feed: the store
shows only threads the list holds, though the previews hear of every thread
the agent is in.

**A system notice is never a row's last message**, as before: when the previews'
newest message is one, the row keeps the message before it. A chat whose newest
message, when it is first read, is a system notice shows none until someone
writes.

**A read drops the count at once.** A chat session's timeline is given the
previews, and tells them when it read the thread.

**The chats nav badge counts the listed chats with unread messages.** It was a
placeholder of 5.

## Consequences

- The list costs one request for all newly listed chats instead of one history
  request each, and no request on reconnect beyond the previews' own.
- The unread count, the unread filter and the Active tab's green indicator now
  work on what the backend counts. They stay hidden until the first read answers.
- Another device reading a chat is heard of from the socket, when it sends
  `MessageStatus` for the agent.
- The coordinator no longer passes socket messages to the previews nor reads
  them again on reconnect; `useChatsSocket` no longer fans out `ThreadMessage`.
