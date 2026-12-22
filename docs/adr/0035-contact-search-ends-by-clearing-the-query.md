# 35. The contact search has no Cancel: clearing the query ends it

Date: 2026-12-02

## Коротко

- Пошук контактів у правій панелі не має кнопки Cancel. Пошук закінчується, коли агент очищує поле.
- Кнопка скидання й Esc повертають ідентифіковані контакти (Identified contact) одразу, видалений текст — після debounce 1 с.
- Це замінює частину ADR-0020 про Cancel.

## Status

Accepted. Decided by design in
[WS-182](https://webitel.atlassian.net/browse/WS-182). Supersedes the sentence
of ADR-0020 that has Cancel bring back the identified contacts, or the
unavailable linked contact, after the agent's search.

## Context

The Call window's right panel lets the agent search contacts by Name,
Destination or Attribute (US_07.05, WS-76). Its result replaces the identified
contacts while it is shown, so the agent needs a way to end it
and get the identified contacts back.

The design for WS-182 has no Cancel button in the panel's action row: a search
that found nothing shows a small "No results were found" empty state, and the
action row holds only CREATE and SELECT.

## Decision

The search ends when the agent clears the search field, by the field's reset
button, Esc, or deleting the text. `wt-search-bar` then emits an empty
`search`: at once for the reset button and Esc, after its 1 s debounce for
deleted text. `useCallContact.search` treats a blank query as the end of the
search (`resetSearch`). The panel offers no other way out, and
`useCallContact` exposes no cancel action.

## Consequences

- Deleting the text gives the identified contacts back only after the search
  bar's 1 s debounce, as any typed search waits; the reset button and Esc give
  them back at once.
- A new identification result (another call, a contact linked meanwhile) still
  ends the search, as ADR-0020 says.
