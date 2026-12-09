# 35. A chat session is chat-web-sdk's thread timeline

Date: 2026-12-09

## Status

Accepted. Implemented in [WS-218](https://webitel.atlassian.net/browse/WS-218).
Amends [ADR-0007](./0007-chat-session-lifetime.md): what keeps a live session
current.

## Context

The chat session store (`chat-session.ts`) kept its own copy of a thread's
messages. It merged the history pages with the messages the coordinator routed
to it from the chats socket, and after a dropped socket the coordinator told
every session to read its newest page again. History and socket messages
landed in one list in two shapes: REST strings for `seq` and time, numbers
from the socket, and no `fileId` on socket images. Edits, deletions,
reactions and read positions from the socket were not applied at all, so a
session's ticks moved only when the thread was read again.

chat-web-sdk 0.0.25 has a thread timeline (`createThreadTimeline`) that does
all of this for one thread. It subscribes to the socket before its first page,
pages back, applies every socket event of the thread, sends optimistically,
acks delivery, and catches up after a reconnect. Its messages come in one
shape, `ChatMessage`, which ui-chats v2 now takes.

## Decision

**A chat session wraps one thread timeline.** `load` reads the thread, then
creates a timeline over it and the app's chats socket and loads the newest
page. The store mirrors the timeline's snapshot (messages, read positions, if
there is older history) into Vue. Sending, paging and reading go through the
timeline. Disposing the session disposes the timeline, which unsubscribes it.

The coordinator no longer routes socket messages to sessions or catches them up
on reconnect. A session's lifetime (ADR-0007) is unchanged: while its chat is
listed or has a window.

A failed send is taken off the screen again and rejects, so the composer keeps
the text, as before. The timeline can retry or discard a failed message, but
the UI to do it waits on design (DES-782).

A closed (left) chat has no timeline: its history is read from the left-thread
endpoint and converted with `toChatMessage`.

## Consequences

- `mergeMessages`, the catch-up generation counter and the reconnect loop are
  gone; their behaviour is chat-web-sdk's and tested there.
- Delivery and read ticks move live from `MessageStatus` events. A session
  shown again re-reads the thread only for its members.
- The session needs the chats socket to exist before it loads; `load` fails
  without one.
- Edited and deleted messages show as such once ui-chats renders them (the
  "edited" label already does).
- The unit tests drive the real timeline over a fake socket client
  (`src/features/chats/__tests__/helpers/fakeChatsSocketClient.ts`), shaped
  like the SDK's: every subscriber is called, each has its own unsubscribe.
