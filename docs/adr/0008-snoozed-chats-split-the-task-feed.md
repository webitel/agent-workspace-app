# 8. Snoozed chats split the task feed by a set of thread ids

Date: 2026-10-22

## Коротко

- Вкладки Active і Snoozed беруть рядки зі стрічки задач. Їх ділить набір id відкладених (Snoozed) тредів.
- Набір читаємо з `GET /v1/threads?tags=snoozed` на старті та після перепідключення сокета. Між читаннями його оновлює `threadTagsChangedEvent`.
- Власний Snooze агента додає id одразу і забирає його, якщо запит не вдався.
- Вкладки не будуємо з тредів: для кожного рядка-треду знову довелося б шукати задачу, а дві вкладки гортали б, шукали й оновлювалися б по-різному.
- Відкладений тред без задачі ніде не показуємо.

## Status

Accepted. Implemented in [WS-57](https://webitel.atlassian.net/browse/WS-57);
the backend side is [WS-56](https://webitel.atlassian.net/browse/WS-56).

## Context

The chat list's rows are the agent's chat tasks from the call-center feed
(`chatTaskList`, webitel-sdk), not threads from the chat backend
([ADR-0011](0011-chat-list-stays-the-task-feed.md)).

Snoozing lives only in the chat backend: a personal `snoozed` tag on the thread,
set with `POST /v1/threads/{id}/snooze` and cleared by the backend itself when a
message the agent did not send arrives, or when the agent leaves the thread.
`GET /v1/threads` filters on it (`tags`, `exclude_tags`) and the chats socket
reports changes as `threadTagsChangedEvent`. The call-center engine knows
nothing of tags, so the tasks carry no trace of it.

The backend's suggestion — list the Active tab with `exclude_tags=snoozed` and
the Snoozed tab with `tags=snoozed` — assumes the list is built from threads.

## Decision

**Both tabs stay on the task feed, split by a set of snoozed thread ids.** The
set is read from `GET /v1/threads?tags=snoozed` (ids only, every page) when the
chats feature starts and again after the chats socket reconnects, and is kept
current between those reads by `threadTagsChangedEvent`. A task whose thread
is in the set is on the Snoozed tab; every other task is on the Active tab. The
agent's own Snooze adds the id at once and takes it back if the request fails.
Only a chat with a task offers Snooze; an internal chat has none.

A snoozed thread with no task in the feed is not shown anywhere: not listed
means not on the chat list, whatever the tag says.

## Considered options

- **Snoozed tab from `GET /v1/threads?tags=snoozed`.** Its rows would be
  threads, not tasks, so the Chat preview, opening a chat and ending it would
  each need the task looked up again — and the two tabs would page, search and
  refresh differently.
- **Ask each listed thread for its tags.** One request per listed chat for what
  one list request answers.

## Consequences

- The `tags` diff in `POST /v1/updates` is not used; the reseed after a reconnect
  covers the same gap.
- Paging on scroll exists only inside the id read. Both tabs show every listed
  chat (ADR-0011).
- The `tags` / `fields` search params, `snooze` and the tags-changed socket
  event come from `@webitel/chat-web-sdk`.
