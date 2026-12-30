# 8. Snoozed chats split the task feed by a set of thread ids

Date: 2026-10-22

## Коротко

- Набір id відкладених (Snoozed) тредів ділить задачі агента між вкладками Active і Snoozed. Які з активних чатів показано, вирішує сервер (ADR-0046).
- Набір читаємо з `GET /v1/threads?tags=snoozed` на старті та після перепідключення сокета. Між читаннями його оновлює `threadTagsChangedEvent`.
- Власний Snooze агента додає id одразу і забирає його, якщо запит не вдався.
- Вкладку Snoozed не будуємо з тредів: відкладених чатів мало, і їхні задачі вже є на клієнті.
- Відкладений тред без задачі ніде не показуємо.

## Status

Accepted. Implemented in [WS-57](https://webitel.atlassian.net/browse/WS-57);
the backend side is [WS-56](https://webitel.atlassian.net/browse/WS-56). The Active
tab's list is the server's since
[ADR-0046](0046-chat-list-pages-threads-by-cursor.md); the split below still says
which chats are active: for the tab's count, and for adding or removing one.

## Context

The agent's chats are their chat tasks from the call-center feed (`chatTaskList`,
webitel-sdk). The Snoozed tab and both tabs' counts are built from them
([ADR-0011](0011-chat-list-stays-the-task-feed.md)); the Active tab shows threads from
the chat backend (ADR-0046).

Snoozing lives only in the chat backend: a personal `snoozed` tag on the thread,
set with `POST /v1/threads/{id}/snooze` and cleared by the backend itself when a
message the agent did not send arrives, or when the agent leaves the thread.
`GET /v1/threads` filters on it (`tags`, `exclude_tags`) and the chats socket
reports changes as `threadTagsChangedEvent`. The call-center engine knows
nothing of tags, so the tasks carry no trace of it.

The backend suggests listing the Active tab with `exclude_tags=snoozed` and the
Snoozed tab with `tags=snoozed`. The Active tab's pages do so (ADR-0046); this record
is about which of the agent's tasks are snoozed.

## Decision

**The agent's tasks are split by a set of snoozed thread ids.** The
set is read from `GET /v1/threads?tags=snoozed` (ids only, every page) when the
chats feature starts and again after the chats socket reconnects, and is kept
current between those reads by `threadTagsChangedEvent`. A task whose thread
is in the set is on the Snoozed tab; every other task is an active chat, counted on
the Active tab and shown there as ADR-0046 says. The agent's own Snooze adds the id
at once and takes it back if the request fails.
Only a chat with a task offers Snooze; an internal chat has none.

A snoozed thread with no task in the feed is not shown anywhere: not listed
means not on the chat list, whatever the tag says.

## Considered options

- **Snoozed tab from `GET /v1/threads?tags=snoozed`**, a page at a time like the
  Active tab. Snoozed chats are few and their tasks are on the client already, so
  paging would add requests and save nothing.
- **Ask each listed thread for its tags.** One request per listed chat for what
  one list request answers.

## Consequences

- The `tags` diff in `POST /v1/updates` is not used; the reseed after a reconnect
  covers the same gap.
- The Snoozed tab shows every snoozed chat; for it, paging exists only inside
  the id read. The Active tab is paged on scroll (ADR-0046).
- The `tags` / `fields` search params, `snooze` and the tags-changed socket
  event come from `@webitel/chat-web-sdk`.
