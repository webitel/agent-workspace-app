# 27. The transfer popup's queues list is a table store, and its selected row is painted by wt-table

Date: 2026-11-11

## Коротко

- Список черг у попапі переведення — `createTableStore`, як список агентів (ADR-0016). Лише вхідні черги.
- Вибраний рядок фарбує сам `wt-table` через `active-row`. Таблиця не має власного кольору: потрібного токена не існує.
- Якщо вибраного рядка немає в новому списку, вибір скидається, як в Agents (ADR-0016).
- Гонка відповідей та сама, що в агентів. Вимкнені черги теж є в списку.
- Відкрите: KI-49, KI-57.

## Status

Accepted. Implemented by [WS-95](https://webitel.atlassian.net/browse/WS-95).
The reset on unmount it shares with the Agents table is superseded by
[ADR-0029](0029-transfer-tab-lists-keep-filters-on-unmount.md).

## Context

The Queues tab sits beside the Agents tab in the transfer popup and has the
same shape: a body component that takes `search`, owns its list and its
selected row. ADR-0016 builds the Agents list on a `createTableStore`.

The tab also shows which row is selected. A table's own `:deep` rule on a
`--wt-ws-table-colors-row-selected-background` token would not do it: no
published `@webitel/styleguide` defines that token, so the rule produces an
invalid `background` and nothing is highlighted.

## Decision

**The queues list is a `createTableStore`, like the agents list.**
`transferQueuesApiModule` wraps `QueuesAPI.getList` (inbound queues only,
`queueType: INBOUND_QUEUE`) and maps each queue onto a `TransferQueueRow`; the
columns and the requested fields come from `transferQueuesHeaders`. The table
component loads, searches and clears its rows exactly as the Agents table does
(ADR-0016, ADR-0029), so a change to paging or search is made in one way for both tabs.

**The selected row is passed to `wt-table` as `active-row`**
(`@webitel/ui-sdk` 26.12.26 and later). The library marks it `row-active` and
paints it from its own theme, so the table carries no colour rule and needs no
workspace token. The table computes the row from its `dataList` and
`selectedRowId`, and clears `selectedRowId` when the row leaves the list, as the
Agents table does (ADR-0016).

## Considered options

- **A hand-written composable for queues** that applies only the answer to the
  latest request. Rejected: it gives two tabs two ways of listing, and it fixes
  for one tab the race ADR-0016 leaves open for agents, which is to be fixed
  once in `ui-datalist` rather than per tab.
- **A `:deep` rule of the table's own** for the highlight. Rejected: it
  depends on a token that does not exist.
- **A hard-coded colour fallback** (`var(--token, #FBEFD0)`). Rejected: a
  literal colour in a component, no dark theme, and it keeps a dependency on a
  token nobody publishes.

## Consequences

- A slow answer to an older search can replace a newer one on the Queues tab,
  as on the Agents tab (ADR-0016).
- The list does not leave out a disabled queue: the generated `searchQueue`
  params have `enabled`, but the `QueuesAPI.getList` wrapper in
  `@webitel/api-services` does not forward it. It is a change in that package,
  not in the backend ([KI-57](../../KNOWN_ISSUES.md)).
- The Agents table uses `active-row` too,
  so both tabs highlight the selected row the same way.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-49
(a transfer list shows the last answer to arrive, not the latest) and KI-57
(the transfer popup lists disabled queues).
