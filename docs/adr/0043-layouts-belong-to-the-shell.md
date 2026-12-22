# 43. The shell owns the page's layouts, and a page supplies only its content

Date: 2026-12-17

## Status

Accepted. Implemented in
[WS-225](https://webitel.atlassian.net/browse/WS-225).

## Context

The design system's Page and Layout specs (Confluence, Design → Page, Layout)
put a page together as `Body → Layout → Content Wrapper → Content`: the body of
`wt-page` holds only `wt-layout`s, and a layout holds content wrappers. The
workspace is "Default size + Fluid + Default size": a 320px column on the left
(the chat list, on Chats only), the Fluid layout with the routed page, and the
right panel.

The design places the call dock (`the-task-dock-panel`, which the design calls
the "conversation tray") inside the Fluid layout, at its very bottom, under
every page. The dock must be one instance: it holds the call lane, and mounting
it per page would remount it on every navigation.

Until now each routed page rendered its own `wt-layout` (`page-wrapper`, the
call and tasks workspaces, two in the chats workspace), and the dock sat
outside them. Putting the dock in a shell layout then nested one layout in
another.

## Decision

- `the-agent-workspace` renders the Fluid `wt-layout` once, with the default
  `<router-view>` and then the call dock, pushed to the bottom. It also renders
  a named `<router-view name="aside">` before it and the right panel after it,
  directly in the page body.
- A routed page renders no `wt-layout`. `page-wrapper` and the tasks workspace
  render `wt-content-wrapper`s; `page-wrapper` is therefore a fragment of two
  roots and takes no attributes.
- A page that needs a column of its own on the left gives it as the route's
  `aside` component, which is a `wt-layout` (Default size, resizable). Chats
  gives the chat list this way (`the-chats-aside`).
- The workspace's layouts are Compact: square and edge to edge, as the
  New-WorkSpace design draws them. The density is set once, on the shell's
  `wt-page`; the layouts and content wrappers inside inherit it and set none of
  their own. Their padding, gap and radius come from
  ui-sdk's Compact density; the app does not override them, and a page adds no
  padding of its own around its content. The padding belongs to the layout,
  and the layout belongs to the library.

## Considered options

- **A shared page component that renders a layout with the dock in it.** One
  import, but one dock per page: it remounts on every navigation.
- **Teleporting the one dock into a target each page renders.** The target
  appears and disappears with the page, so the dock has nowhere to go during a
  route change.
- **The dock as a sibling below the layouts.** That is what the code did; it
  contradicts the design, which has the dock inside the layout.

## Consequences

A new page must not wrap itself in `wt-layout`: it would sit inside the
shell's. A second left column, or a page with no dock, needs a new named view
or a change to this decision, not a layout inside the page.

Not everything follows the spec yet. The call window, the chat window and the
chats table (`chats-panel-wrapper`) are plain
`<section>`s in the layout, not content wrappers; wrapping them changes their
spacing and is left for its own change. The page body also holds
`the-notifications-layer`, which is not a layout: it is positioned absolutely
against the body and takes no part in the layouts' widths.

The Layout spec clips a layout's content, but `wt-layout` does not. The
expanded call dock slides up from below the layout's bottom edge, so until
ui-sdk clips, the shell's layout sets `overflow: hidden` itself. Anything a
page positions absolutely past the layout's edge is clipped with it; what is
`position: fixed` (the numpad panel, `wt-popup`) is not.

## Known gaps

- ui-sdk's Compact pads a layout 2px with a 2px gap (`--spacing-3xs`). The
  chats mockup (New-WorkSpace, node 5753:46248) and the app's `ws-layout`
  tokens draw 4px. An override of the Compact variables in the shell was tried
  and dropped: the library owns the layout's spacing. Until design and ui-sdk
  agree, the pages are 2px off the mockup
  ([KI-66](../../KNOWN_ISSUES.md#ki-66-a-layout-is-padded-2px-where-the-mockup-draws-4px)).
