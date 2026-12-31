# 6. The Info tab merges the task's and the thread's variables, one row per key

Date: 2026-10-01

## Коротко

- Вкладка Info чату показує змінні задачі й змінні треду в одній таблиці, спершу змінні задачі.
- Ключ, що є в обох джерелах, показуємо один раз, зі значенням треду: експорт у схемі пише змінну в обидва місця.
- Змінні треду перечитуємо щоразу, коли агент повертається на вкладку: подій про їх зміну немає.
- Невдале читання лишає попередні рядки. 403 і 404 означають «змінних треду немає».

## Status

Accepted. Implemented alongside
[WS-50](https://webitel.atlassian.net/browse/WS-50) and
[WS-233](https://webitel.atlassian.net/browse/WS-233).

## Context

AC_03.02.06 describes the Info tab as "the variables that were passed", as one
Key/Value table. A chat keeps variables in two places that this app reads from
different layers:

- the call-center **task** (`task.variables`) — attached when the queue
  distributed the chat. It is on the SDK `Task` the window already holds,
  synchronous and reactive.
- the chat **thread** (`GET /v1/threads/{id}/variables`, through chat-web-sdk) —
  set by bots and flows over the life of the chat, as `{ value, setAt, setBy }`
  entries. It is REST only, with no socket event to say it changed.

The spec does not say which is meant, and the two are not the same set. They
overlap heavily, though: a flow's `export` writes a variable to both. The thread
may hold more, since several bots can work in it at once, while the task carries
only what came from the one that put the chat in the queue.

## Decision

**Both, in one table: the task's keys first, then the keys only the thread has.**

**A key present in both is one row, with the thread's value.** An exported
variable is one variable stored in two places, so showing both reads as a
mistake. A thread holds one value per key, so the only thing hidden is a task
value the thread has since replaced. The thread's value wins because it is
re-read on every visit to the tab, while the task's stays what it was at
distribution. Quick replies fill their placeholders from the same merged map
(`mergeChatVariables`), so the agent sees in the tab the value a reply gets.

**Thread variables are re-read every time the tab is returned to.** With no event
to subscribe to, the only way the table is current when the agent looks at it is
to ask then. The window keeps panels alive across tab switches, so this runs on
activation, not on mount. State lives in a per-chat variables store of its own
(variables, a loading flag, an error) rather than in the message-history session
store: it has its own read, its own change schedule and its own failure modes.
The session store owns its lifecycle, so disposing a session disposes it too.
Only the newest request may write, because tab switches can outpace the server.

**A failed read keeps what was shown.** The error is raised above the table with
a retry; the rows stay.

**403 and 404 are not failures.** A 404 means the thread has none. A 403 means
the agent's role cannot read them, which no retry fixes, and an error screen on
every chat would be worse than the task's variables alone. Both fall back to "no
thread variables"; the 403 is logged so it can be found.

## Alternatives considered

**Task variables only.** Simplest, nothing to load. It drops everything a bot or
flow set on the thread, which is much of what an agent opening the tab wants to
see.

**A row per source for a shared key.** It hides nothing if the two values
differ, but every exported variable shows twice.

**Task wins on a collision.** It would show the older value whenever a bot or a
flow changes the variable after distribution.

**Fetch once, with the history.** One request, but a long chat's tab goes stale
with nothing to tell the agent so.

## Consequences

Whether agent roles may read thread variables is not verified against a live
instance. If they cannot, the tab still works (task variables only) but never
shows thread ones, and nothing but a console warning says why. That is a backend
or role question, not one for this app.

The thread read costs one request per visit to the tab.

The strip is Chat, Info and Post-processing only. The DES-730 tabs after
Post-processing (Interaction, Contact, Iframe) are not in the MVP and stay
commented out in the window's tab list
([WS-234](https://webitel.atlassian.net/browse/WS-234)); restoring one is
uncommenting it once its content is built.
