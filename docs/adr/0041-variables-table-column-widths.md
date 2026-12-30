# 41. The variables table's column widths are the agent's, kept in localStorage

Date: 2026-12-15

## Коротко

- Таблиця Key/Value на вкладці Info ділить ширину навпіл, доки агент не змінить ширину колонок.
- Змінені ширини зберігаємо в localStorage під одним ключем. Набір один для дзвінків і чатів.
- Табличний стор ui-datalist не використовуємо: цій таблиці нема чого завантажувати.

## Status

Accepted. [WS-91](https://webitel.atlassian.net/browse/WS-91).

## Context

The Info tab's Key/Value table (ADR-0006, ADR-0009) sized its columns by their
content: a long key pushed Value to the far right, and a long value did not
wrap. QA and the BA agreed on WS-91 that Key and Value take half the width
each by default, a value that does not fit wraps, and the agent can resize the
columns "like in the History table".

History keeps resized widths through its ui-datalist table store, which
persists them in localStorage. The variables table has no such store: its rows
come in as props from the call or the chat, with nothing to fetch or page.

## Decision

**Resizable columns, with the resized widths kept in localStorage**, under one
app-scoped key (`agent-workspace-app/variables/column-widths`). The table
saves what `wt-table` reports on `column-resize` and hands it back as the
headers' `width` with `resized: true`, the same contract the datalist store
uses, so `wt-table` restores the widths after a reload.

**One set of widths for every interaction.** The call's and the chat's Info
tabs render the same table, so a width the agent sets in one holds in the other
and for the next interaction.

**Half and half until the first resize** is set in the component's CSS, since
`wt-table` has no percentage widths; once `wt-table` switches to fixed column
widths (`wt-table--fixed-columns`), its own pixel widths apply.

## Alternatives considered

**A ui-datalist table store, as History has.** It brings sort, fields and
route persistence built around an API module; this table has none of them, and
its sort is deliberately its own per-interaction state.

**Widths per interaction, or not kept at all.** The agent would resize the same
columns for every call and chat, which is not how History behaves.
