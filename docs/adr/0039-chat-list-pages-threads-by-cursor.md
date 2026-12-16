# 39. The chat list pages the agent's threads by cursor, and shows those with a task

Date: 2026-12-14

## Status

Accepted. Implemented by [WS-55](https://webitel.atlassian.net/browse/WS-55); the
backend side is [WMSG-515](https://webitel.atlassian.net/browse/WMSG-515).
Supersedes, for the Active tab, [ADR-0011](0011-chat-list-stays-the-task-feed.md)'s
client-side search with no paging and its rejection of rows from
`GET /v1/threads`; the rest of ADR-0011 stands, and so does
[ADR-0008](0008-snoozed-chats-split-the-task-feed.md).

## Context

WS-55 asks for the Active tab to page on scroll (AC_02.01.02). ADR-0011 rejected
rows from `GET /v1/threads`: the product owner wants no internal chats in the left
panel, and a page filtered down to the chats with a task shows fewer rows than it
read, so counts and paging were inexact. `GET /v1/threads` also paged by offset,
so a chat leaving the result made the next page skip one; WMSG-515 replaced that
with a cursor (`next_cursor { id, value }`) that pins where a page stopped.

This record keeps what the product owner asked for and narrows what is inexact:
internal chats stay out (a row needs a task), the tab indicators still count the
task feed, so they stay exact, and only how full a page is varies; a short page
leaves the end of the list in view, and the next one is read. The product owner's
answer on WS-55 (2026-10-29) still holds: the Active tab has only active
call-center chats, and snoozed ones live on the Snoozed tab alone.

## Decision

**The Active tab's pages come from `GET /v1/threads`**, newest last message
first, snoozed threads excluded, read by cursor. The pages say which threads
are loaded; the order the rows show is the previews' (below).

**A row is a loaded thread the agent has a task for.** Internal chats have no task
and are left out, so a page can show fewer rows than it read; the end of the list
then stays in view and the next page is read.

**chat-web-sdk's thread previews keep the order between pages**
([ADR-0038](0038-chat-list-rows-from-sdk-thread-previews.md)), newest last
message first, as the backend sorts it: a thread with a new message moves up,
from a page not loaded yet too, so the rows are the previews' order down to the
last loaded thread, and all of it once the last page is in, so a chat that
joined the tab since shows too; under a search, only the found threads. A chat
whose task leaves the feed leaves the list. A newly accepted chat and a chat back from
Snoozed take their place by their last message, not on top: the previews cannot
move a thread up without a message yet, a gap left to chat-web-sdk rather than
worked around here.

**Search and the unread filter are the server's** (`q`, `unread`); changing either
reads the list again from its first page. Under the unread filter, a chat read
since its page came is hidden at once rather than left until the next read. The
Snoozed tab is not paged (WS-57) and is still searched on the client.

**A page brings only thread ids.** A row is drawn from its task, and its last
message and unread count are the previews', which read every listed chat by id
and follow the socket (ADR-0038). After a reconnect the previews read their
threads again themselves; the list reads its first page again only for what the
server's search or unread filter finds.

**The tabs and the search stay put; only the rows scroll**, so the end of the list
is watched inside the area that scrolls.

## Considered options

- **Keep the list the whole task feed** (ADR-0011). No paging, which WS-55 asks for.
- **A window over the feed.** Pages nothing on the server, and leaves the search
  and the unread filter on the client.

## Consequences

- The tab indicators count the task feed, so the Active count stays exact; the
  unread count covers every active chat, as the previews read them all. The
  backend's thread counters count internal chats too, so they are not used.
- A page full of internal chats costs a request that adds no row.
- A listed thread the previews have not read yet is not in their order, so its
  row shows once that read answers.
- A failed page keeps the rows shown and reads no more until the next reload; a
  failed reload keeps the rows it would have replaced.
- A thread that moved up can come again on a later page and is kept once; only
  the newest reload's pages land, so a page read for an older search or filter
  is dropped.
