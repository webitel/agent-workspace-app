# 39. Reporting: a call from a queue with post-processing and no form reports on its own tab

Date: 2026-12-10

## Коротко

- Дзвінок з черги з постобробкою, але без схеми форми, показує на вкладці Post-processing звіт (Reporting). Інакше агент не може завершити до дедлайну.
- Reporting пропонуємо, коли SDK дозволяє (`call.allowReporting`) і черга не має схеми форми. Від відповіді на дзвінок (для дзвінка з `autoAnswer` — від самого початку), не лише в постобробці.
- Значення живуть у сторі на кожну спробу (`useReportingStore`). Структура запиту така сама, як у `cc-workspaces`: час наступного розподілу (Next distribution) йде як `nextDistributeAt`.
- Після надсилання звіт можна надіслати знову. Лише для дзвінків: чат з такої черги вкладки не отримує.
- Відкрите: KI-12…KI-14, TD-6, TD-7.

## Status

Accepted. Implemented alongside
[WS-205](https://webitel.atlassian.net/browse/WS-205).

## Context

A queue can have post-processing switched on without a processing form
schema. Such a call carries no `task.form`. A Call window that shows
the Post-processing tab only for a form shows nothing for it: the agent cannot
finish before the deadline, and the task is released only when it passes
(WS-205). `cc-workspaces` shows **Reporting** in that case: success or failure,
a description, and for a failed member call, when the client is tried next.
It is sent with `task.reporting()` (`cc_reporting`).

## Decision

**The Post-processing tab shows for a form or for Reporting.** Reporting is
offered when the SDK says the call allows it (`call.allowReporting`: the queue
has post-processing and the call was answered or carries `autoAnswer`) and the
queue has no form
schema (`task.hasForm`). The flag decides, not whether a form has arrived: a
queue with a schema sends its form later (on bridge, mid-call, between two
forms), and Reporting must not stand in for it meanwhile. As for a form, the tab is added
mid-call without pulling the agent from Info, and the window switches to it
when post-processing starts.

**Reporting's values live in a store per task attempt** (`useReportingStore`),
disposed with the processing store by `watchProcessingDisposal` once the task
leaves the feed. Unlike a processing form (ADR-0004), there is no SDK object to
hold them, and `task.postProcessData`, where `cc-workspaces` keeps them, is an
untyped field the SDK does not read.

**The request keeps `cc-workspaces`' shape.** The time of the next distribution
goes as `nextDistributeAt`, in naive UTC (WTEL-8323): the backend reads that name,
although the SDK's `Reporting` type names it `next_distribute_at`. It is sent
only for a failure on a member call, which is all the form shows it for;
`cc-workspaces` sends it whenever its switch is on.

**After sending, the agent can send again** (the button turns into Edit), as in
`cc-workspaces`.

**Calls only.** A chat from such a queue still shows no Post-processing tab.
The store and the component take a `Task`, so the chat window can use them
as they are.

## Considered options

- **Show Reporting only in post-processing.** Rejected: the SDK allows it from
  the answer on, and `cc-workspaces` lets the agent fill it in during the call.
- **Autosave a draft** (`task.reportingDraft()`), as `cc-workspaces` does for
  calls. Not done: WS-205 is scoped to the missing tab; a draft
  can be added on this store.

## Consequences

- Not known: whether `cc_reporting` releases the task at once or the task waits
  for the deadline. The window works either way: a released task closes it,
  otherwise Edit is offered.
- The backend reads the next distribution's time as `nextDistributeAt` (checked
  on a live queue). The SDK's `Reporting` type is wrong about the name, so the
  request is cast to it.
- The next distribution's default time is an hour from when the agent first
  opens the tab, which can be during the call. Sent much later, it can already be past.
  `cc-workspaces` does the same.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-12
(whether `cc_reporting` releases the task at once is unknown), KI-13
(webitel-sdk names the Reporting field `next_distribute_at`) and KI-14 (a chat
from a queue without a form gets no Reporting). Ours to fix, in
[TECH_DEBT.md](../../TECH_DEBT.md): TD-6 (a Reporting draft is not saved) and
TD-7 (the default next distribution is set when the store is created, not when
it is sent, so it can already be past).
