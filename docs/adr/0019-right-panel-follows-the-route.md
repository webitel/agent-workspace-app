# 19. The right panel shows what the route resolves to; a row picked in a table is held in a selection store while the panel is open

Date: 2026-11-13

## Коротко

- Що показує права панель, виводимо з маршруту: `useSidebarContent` зіставляє назву маршруту з резолвером. Нова сторінка — один запис.
- Відкритість панелі й вибір у таблиці — два окремі стори. Вибір має один з типів: `Contact`, `Unknown` або `PhoneNumber`.
- Вікна дзвінка й чату вибір не використовують: їхня панель іде за дзвінком або задачею.
- Вибір живе, поки панель відкрита і сторінка та сама. Перехід на іншу сторінку (зміна назви маршруту) закриває панель, зміна лише query — ні.
- Кожна сторінка має свій контейнер панелі. Панель ніколи не відкривається сама. Відкрите: TD-26, TD-30, KI-18.

## Status

Accepted.
[WS-74](https://webitel.atlassian.net/browse/WS-74) (US_07.02),
[WS-65](https://webitel.atlassian.net/browse/WS-65) (US_07.08),
[WS-125](https://webitel.atlassian.net/browse/WS-125) (US_07.07),
[WS-72](https://webitel.atlassian.net/browse/WS-72) (US_07.01) and
[WS-93](https://webitel.atlassian.net/browse/WS-93) (US_13.06). Other panels
plug into it the same way: [WS-33](https://webitel.atlassian.net/browse/WS-33)
(Missed), [WS-34](https://webitel.atlassian.net/browse/WS-34) (Offline),
[WS-39](https://webitel.atlassian.net/browse/WS-39) (Self-assigned),
[WS-30](https://webitel.atlassian.net/browse/WS-30) (Users),
[WS-44](https://webitel.atlassian.net/browse/WS-44) (Active chats) and
[WS-69](https://webitel.atlassian.net/browse/WS-69) (the chat window).
ADR-0013, ADR-0014 and ADR-0015 build on it.

## Context

Epic Е7 puts a **Right panel** beside the central area (see `CONTEXT.md`). The
product rules for it:

- it shows whatever is open in the central area: on a table page, the row the
  agent picked; on the Call window, that call; on a chat window, that chat;
- with several communications at once, it shows the one whose window is open;
- it shows CRM contacts only. A row without one shows an **Unknown contact**,
  not a member's or a schema's name.

One page's panel has several screens: nothing picked (an empty state, with
CREATE on Contacts), a contact card, an unknown contact, a create form, the
contacts found by a number. Its section title follows the screen ("Contacts",
"Profile", "Add contacts"). The design has no close button in the panel: the
agent opens and closes it with a toggle icon beside the page's tabs.

A table and the panel sit in different parts of the tree. The table is in the
central area; the panel is rendered by `the-workspace-sidebar` next to it. A
click on a row has to reach the panel through something both can see.

## Decision

**What the panel shows is derived from the route.** `useSidebarContent` maps a
route name to a resolver that returns `{ component, props }`, or `null` when
there is nothing to show. The shell renders what it gets and knows no page. A
route with no entry gives an empty panel; a new page is one entry.

**A resolver hands its container the data.** The Call window's resolver finds
the call by the route's `callId` and passes it as a prop. With the call gone it
returns `null`, and the panel renders nothing rather than an empty padded box.
The chat window's resolver does the same with the task of the route's
`threadId`; a chat without a task gets no panel.
Containers do not read the route or look their data up themselves.

**Whether the panel is open and what is picked are two stores.**
`workspace-sidebar` (`useWorkspaceSidebarStore`, store id `sidebar`) holds only
whether the panel is open. `sidebar-selection` holds what the agent picked in a
table, as one of:

- `Contact`, with an id: the row has a linked contact;
- `Unknown`: the row has none (History, Users; Active chats, where a thread has a
  contact only once an operator picks one, and only one the agent may see,
  ADR-0040);
- `PhoneNumber`: the row carries only a number, and the panel searches the
  contacts by it (Missed and Self-assigned without a linked contact, Offline
  always; ADR-0014, ADR-0015).

It is a union rather than an id plus flags, so a selection cannot be two things
at once, and a container switches on its `type`. `selectContactOrUnknown` is
the entry for rows that may or may not carry a contact (History, Users, Active
chats). Missed and Self-assigned choose themselves between `selectContact` and
`selectPhoneNumber`, since a row without a contact is searched by its number
instead of being unknown; Offline always calls `selectPhoneNumber`. Every
`select*` opens the panel.

**The Call and chat windows do not use the selection.** Their panels follow the
call or the task they are given; the selection serves table pages only.

**A selection lives while the panel is open and the page stays.** Closing the
panel clears it (`workspace-sidebar.close()`), so the next open starts from the
empty state. A change of route name clears it and closes the panel
(`useSidebarRouteReset`). A query-only change (filters, paging, sort) keeps
both.

**Each page or tab has its own container**, `modules/<name>/the-<name>-panel.vue`
(`active-chats`, `call`, `chat`, `contacts`, `history`, `missed-call`,
`offline-member`, `self-assigned-call`; the Contacts and Users tabs share
`contacts`). It picks the screen from the selection, or from its props, and
renders its own section header, because the title follows the screen. The
screens are shared components under `ui/sidebar/components/contact/`
(`contact-card`, `contact-card-by-id`, `contact-card-unknown`,
`contact-panel-empty`, `contact-identification`, `contact-create-form`). Most
take props and emit events and know no router. Three do more: the contact
card's Communication section saves a phone or an email itself (ADR-0012),
`contact-create-form` reads the user's id and info from the userinfo store
(ADR-0032), and `contact-card-by-id` loads its contact itself.

**The panel never opens by itself.** The agent opens it with the toggle
(`sidebar-toggle-btn`, in the tables' action panel, on the Call window and on a
chat window with a task) or by clicking a row's name. Answering or opening a
call does not open it.

## Considered options

- **Pages push the panel's content into a store.** Each page would set what the
  panel shows and clear it on the way out. Every way of leaving a page would have
  to clear it, and a missed one leaves another page's content on screen: the
  failure ADR-0001 avoided for offers by deriving instead of pushing.
- **The picked contact as a query parameter** (`?contactId=`), read by the
  resolver. It follows "derived from the route" all the way and survives a
  reload. Not taken: a selection is not just an id, as `Unknown` and
  `PhoneNumber` would each need keys of their own; the panel closes on every
  page change, so the URL would keep nothing past the page except across a
  reload; and the resolvers' `props` would have to become a function of the
  query.
- **The section header and a close button in the shell.**
  The title changes within one page, which the shell cannot see, and the design
  has no close button.

## Consequences

- A reload drops the selection and leaves the panel closed: neither store is
  persisted.
- The two stores depend on each other (`close()` clears the selection, every
  `select*` opens the panel). `workspace-sidebar` resolves the selection store
  inside `close()`, not at setup, where one of them would get the other
  half-built.
- A table that wants the panel needs both halves: an entry in
  `useSidebarContent` and a `select*` call from its name cell. Without the entry
  the panel opens empty whatever is selected.
- The table pages' containers look alike (a switch over the selection's type),
  and those that search by a number share the search composable. A container
  per page is kept anyway: the screens and actions differ (CREATE only on
  Contacts, SELECT only on a live call).

## Known gaps

Ours to fix, in [TECH_DEBT.md](../../TECH_DEBT.md): TD-30 (whether a screen
that saves or loads by itself should hand that to its container is not
decided), and TD-26 (a hidden contact still opens from a table row that links
it, as `contact-card-by-id` checks no `WbtHideContact`; ADR-0020). Open around
this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-18 (a chat
without a task has no right panel).
