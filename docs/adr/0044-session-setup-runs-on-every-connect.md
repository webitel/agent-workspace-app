# 44. What the app asks of the socket is asked again on every connect

Date: 2026-12-29

## Коротко

- Усе, що застосунок запитує через сокет (статус агента, задачі, дзвінки, DnD), зібрано в одному кроці `setUpSession`. Він виконується на старті й після кожного перепідключення.
- Спроби перепідключитися не обмежені: пауза між ними до 15 секунд, одна спроба триває до 10 секунд. Якщо сервер відхилив токен, спроби припиняються і відкривається сторінка входу.
- Під час обриву нічого не стираємо. Після перепідключення звіряємо задачі та дзвінки зі списком сервера. Незбережена форма обробки лишається.
- Попередній телефон (SIP) відключаємо, тому розмова через веб-телефон на перепідключенні завершується.
- Якщо частина `setUpSession` не вдалася при живому з'єднанні, повторюємо лише її, доки не вийде.
- Поки зв'язку немає, показуємо попап.
- Відкрите: KI-77, KI-78.

## Status

Accepted. [WS-258](https://webitel.atlassian.net/browse/WS-258).

## Context

A page stays open for days, and its socket drops now and then. Two things
outlive the socket and are wrong afterwards:

- **Subscriptions.** The server keeps them per connection, and the SDK drops
  every handler when a socket closes. Without a new `cc_agent_subscribe_status`
  the status shown never moves again, whatever the agent selects.
- **What was read once.** The SDK's `agentSession()` returns the agent it
  already has, so calling it again after a reconnect refreshes nothing. Tasks and
  calls that ended in the meantime stay on screen.

The SDK also leaves the requests of a closed socket pending forever, and creates
a new phone on every connect without disconnecting the previous one.

## Decision

**One setup for the first connect and for every reconnect.** `setUpSession` in
the workspace store makes every request that belongs to a connection. A new
subscription goes there. What lives as long as the page (watchers, the chats
socket, which reconnects by itself) is started once, by `startCoordinators`.
System settings are read again by the global handlers' own `AfterAuth` listener.

**A failed part of the setup is tried again** while the connection lives, with the
same pauses as the attempts: after a server restart the socket may be up before
the services behind it. Only a part that has already worked on this page is
repeated (`createSessionStep`). One that never did may be refused for good, for
example to a user without an agent.

**Attempts are not limited.** The pause doubles up to 15 seconds. An attempt that
is not through in 10 seconds is dropped for the next one. A refused token
(code 401) ends the attempts and leads to the login page: the answer would not
change. Each attempt takes the token from the storage, since the user may have
logged in again in another tab. Errors the SDK reports during an attempt are shown
only if it succeeds; otherwise they would repeat for as long as the outage lasts.

**Nothing is cleared on a drop.** The agent session is read aside and swapped in
at once, and calls are settled after `subscribe_call`. A task or a call the
server still has keeps its object, because state hangs on it: a processing form's
values (ADR-0004), the per-attempt stores, an outbound attempt's call. A form is
replaced only when the server has moved on to another one.

**Requests of a closed socket are rejected**, so a form being sent when the
socket dropped can be sent again.

**The previous phone is disconnected**, as in `cc-workspaces`, and removed from
the client, so a dial during an outage is refused at once. That ends a
conversation held on the web phone.

**A popup tells the agent**, the one from `cc-workspaces`: it comes back after a
failed attempt if the agent closed it, and goes by itself with the connection.

## Alternatives considered

**Clearing the tasks on a drop**, as `cc-workspaces` does. Simpler, but the
agent loses what they typed into a processing form.

**A new client on every reconnect**, also from `cc-workspaces`. Everything held by
reference (calls, tasks, stores keyed by them) would have to be rebuilt.

**A random spread of the attempts**, so that all agents do not come back at once
after a server restart. The team found it unnecessary.

## Consequences

`refreshAgentSession` builds tasks the way the SDK's `agentSession()` does, since
the SDK offers no way to read the session again (KI-77). A field the SDK starts
reading there has to be added here too.
