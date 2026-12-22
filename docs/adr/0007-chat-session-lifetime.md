# 7. A chat session lives while its chat is listed or a task backs its open window

Date: 2026-10-06

## Коротко

- Сесія чату живе, поки чат є в списку чатів або поки задача стоїть за його відкритим вікном. Коли немає ні того, ні іншого, сесію видаляємо.
- Сесія слідкує за сокетом, навіть коли вікно закрите. Показана знову, вона перечитує лише тред, не історію.
- Які сесії живуть, вирішує координатор `chats.ts`. `chat-session.ts` лише тримає реєстр.
- Відкрите: TD-8 (глибоке посилання на чат веде на список чатів).

## Status

Accepted. Implemented alongside [WS-63](https://webitel.atlassian.net/browse/WS-63).
Amended by [ADR-0037](./0037-chat-session-is-the-sdk-thread-timeline.md): a
session follows the socket and catches up through chat-web-sdk's thread
timeline, and its ticks move live. Amended by
[ADR-0010](./0010-closed-chats-are-left-threads.md): a window keeps a session
only while a task backs its thread. Amended by
[ADR-0038](./0038-chat-list-rows-from-sdk-thread-previews.md): the chat list
reads its rows from thread previews, not from each chat's history.

## Context

A chat's thread and message history live in a per-chat session store, created
when its window opens. Disposing it when the window closes would make
reopening a chat re-read the thread and its newest 30 messages and lose every
older page the agent had scrolled back to. Keeping it
past its window is only safe if
it stays current without one.

The chat list's last messages and unread counts live in a separate chat
previews store (ADR-0038), which does not read history.

## Decision

**A chat session exists while its chat is listed or a task backs its open
window**, and is disposed when neither holds. "Listed" is the chat list
(`chatTaskList`, accepted chats). A window alone does not keep a session: it
does so while a task in the feed backs its thread: an offered chat opened from
the offer card, which is not listed yet, lives as long as its window. A chat
whose task leaves the feed loses its session, and its window shows the Closed
chat (ADR-0010). Until the feed is ready every window keeps its session, as it
may still turn out to be active. Close window stays a view concern, as the
glossary has it.

Every live session follows the socket, open or not. A session shown again
re-reads its thread only — for members who joined meanwhile — not its history.

## Consequences

- The coordinator (`chats.ts`) decides which sessions live; `chat-session.ts`
  only keeps the registry and disposes what it is told to.
- Memory grows with the number of listed chats an agent has opened, bounded by
  the list.
- A retained session can only be as current as the socket. Catching up after
  the socket drops is the thread timeline's job (ADR-0037), not the session's
  lifetime's.

## Known gaps

A deep link to a chat lands on the chat list, so a window opens only for a chat
opened in this session, and every accepted chat with a task is listed. Ours to
fix, in [TECH_DEBT.md](../../TECH_DEBT.md): TD-8.
