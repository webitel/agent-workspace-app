# 33. Hotkeys are taken by the components on screen, one subscriber per press

Date: 2026-12-04

## Status

Accepted. WS-164 (hotkeys in the new workspace, spec "[NWS] Hotkey"), after
the design note Danya left on WTEL-1822 for `cc-workspaces`.

## Context

Most hotkeys stand in for a button, and what that button acts on depends on
what the agent has open: Alt+E ends the chat in the central area, or hangs up
the call in the Call window, or, with neither open, the call in the task dock.
The others act on what is on screen as well: the chat's draft, a processing
form's buttons. Only the
component showing that thing knows it; a store asked "what is current" would
have to rebuild it from the route, the task dock and the call list.

`cc-workspaces` subscribed components to an action through a module of its own,
but fired every subscriber of a key at once, and its windows sit under
`keep-alive`, so a cached window it had left kept answering. Its keys were
matched by `event.code` after macOS Option+digit typed characters instead of
digits (WTEL-4516).

In this app routes are not lazy and come before the task dock in the layout, so
on a page load straight into a chat or a Call window the window mounts before
the always-mounted dock. The Call and chat windows keep their tabs (Thread,
Info, Post-processing) under `keep-alive`.

## Decision

- One `keydown` listener on `window`, in the capture phase, so a hotkey works
  whatever has focus, a text field included.
- A hotkey is Alt (Option on macOS) and one key, with no other modifier: on
  Windows Ctrl+Alt is AltGr, which types letters in the Ukrainian and Polish
  layouts. The key is its `KeyboardEvent.code`, the physical key. Repeats of a
  held key and keys pressed during IME composition do not count.
- `HotkeyAction` names what a hotkey does; `hotkeyBindings` alone says which key
  fires each action, and a test fails on two actions bound to one key.
- A component takes a hotkey with `useHotkey(action, handler)` and nothing else,
  so a search finds every one. It is subscribed while it is on screen: from
  mount, and from activation, to unmount or deactivation.
- A press goes to one subscriber: the latest regular one, otherwise the latest
  fallback (`{ fallback: true }`). A fallback is a component that is always
  mounted and stands in when nothing more specific is open. Mount order alone
  would have put the dock above a window loaded with the page.
- The key is prevented only when a subscriber takes it; with none on screen it
  stays the browser's. The subscriber it goes to keeps it even when it has
  nothing to do, so a press never falls through to the next one. It may
  instead decline the press, by returning `false`: the key then stays the
  browser's, and still goes to no other subscriber.

## Considered

- **Actions on the stores**, with one function picking the hotkey target from
  the route, the dock and the call list: it rebuilds what the components on
  screen already show, and goes stale with every new window.
- **Every subscriber fires**, as in `cc-workspaces`: two components on screen
  would both act on one press, and a hidden cached one with them.
- **A `HotkeyManager` in ui-sdk**, proposed on WTEL-1822 for reuse: no other app
  takes hotkeys yet, so it stays here until one does.

## Consequences

- Where a hotkey acts is decided by which component subscribes and at which
  level, not in one place; `useHotkey(` lists them.
- A subscriber that should not act at the moment (a chat already ended) stays
  subscribed and does nothing, rather than unsubscribing to let the press
  through to a fallback. Alt+D outside the draft's field is declined instead:
  nothing else on screen takes it, and the browser's own Alt+D goes ahead.
- The window's top bar takes its hotkeys (Call window, chat window, an
  Offer's window); the task dock's call and the oldest Offer card are the
  fallbacks; Alt+N is the layout's, Alt+D the chat thread's and Alt+1…Alt+9
  the processing form's.
