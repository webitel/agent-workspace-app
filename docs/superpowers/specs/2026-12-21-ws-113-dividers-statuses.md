# WS-113 (US_30.08) — chat dividers, "New messages", scroll counter, statuses

Design decisions for WS-132 F3. Sources: Confluence E30 page 2173534218 (US_30.08), Figma `rKBYGGSWuSwpg8hHeHis0Q`
date separators `16181:29533`, scroll button `13340:86338` + badge `16286:101598`, annotations `16286:102312`,
`16286:102329`, `16286:102348`. Settled 2026-12-21.

## Scope

| AC       | Feature                                                                                              | Where it shows                     |
| -------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 30.08.01 | Date divider: Today / **Yesterday** / day this year / day + year                                     | every mode (active, closed, offer) |
| 30.08.02 | Badge on the scroll button                                                                           | active only                        |
| 30.08.03 | "New messages" divider                                                                               | active only                        |
| 30.08.04 | Status on own messages: sending (clock), sent (none), delivered (✓), read (✓✓), error (meta + Retry) | every mode                         |

## Decisions

**D1 — anchor = the agent's own read position.** First unread = first _incoming_ message (not own, not system)
with `seq > readStates[self].readUpToSeq`. The rule and its state live in the chat-web-sdk timeline
(`unreadFrom` message id), not in ui-chats or the app. The anchor is frozen once armed (`markRead` does not move
it) and armed only (a) at `load()` when the own position is known, (b) when the view reports it left the bottom —
so messages read at the bottom never raise a divider. Base position = `max(readUpToSeq, last position marked
read locally)`; unknown → no anchor, never a guess. Previews `unreadCount` is **not** used (server counter
semantics, breaks past the loaded page).
**Backend dependency (KI-2):** `GET /v1/threads/{id}` must return `read_states` (at least the caller's) and a
repeated read must answer 2xx. Until then there is no divider on opening a chat; the live case works. No FE
workaround (`fetchThreads({ ids })` was rejected in #370).

**D2 — divider disappears on the union of Confluence and Figma:** fully in view ≥ 1.5 s (IntersectionObserver),
first composer input, chat switch, leaving the chat page. ui-chats only emits view facts; the app calls the SDK
timeline's `dismissUnread()`. Returns only with a new unread batch. Confluence ↔ Figma mismatch goes to the PO
in the Jira comment.

**D3 — opening position:** if the anchor would be above the viewport, open with the divider ~¼ from the top;
otherwise bottom as today. Stick-to-bottom/settle logic changes live in the v2 layer; ui-chats v1 behaviour of
`src/shared/composables/useChatScroll.ts` must not change.

**D4 — anchor older than the loaded page:** the SDK timeline pages back (`loadOlder`) until the anchor is loaded,
at most 3 pages; past the cap the divider goes above the oldest loaded message. `loadAround` stays an SDK
backlog item.

**D5 — badge = unread from the read position.** SDK timeline derives `unreadCount` = incoming (not own, not
system) messages with `seq >` the D1 base position, so divider and badge share one source. Reaching the bottom
→ `seen` → `markRead` → 0. ui-chats formats 99+ from 100, shows it in active mode only, Figma style (16×16,
info colours, pinned top-right). ui-chats v1 counter unchanged.

**D6 — `clock` icon** (DS `lERn76IgMSNItCdJWojGoC` node `5437:11711`) added to the ui-sdk icon set; swapped in
ui-chats `message-status.vue`; the TECH_DEBT entry and `TODO(WS-145)` go.

## Stack

1. **ui-sdk** — `clock` icon (D6).
2. **chat-web-sdk** — timeline `unreadFrom`, `unreadCount`, arm on load / `armUnread()`, `dismissUnread()`,
   capped back-paging (D1, D4, D5); tests, `docs/timeline.md`, CHANGELOG.
3. **ui-chats v2** — Yesterday + chip restyle; `unread` history item before an `unreadFromId` prop; badge from an
   `unreadCount` prop; emits for left-bottom / divider seen / composer input; D3 open position; clock swap;
   locale keys in every v2 locale; Ukrainian docs.
4. **agent-workspace-app** — lib bumps; wire timeline ↔ `ChatThread`; closed chat keeps dividers + statuses, no
   badge/divider; ADR; KNOWN_ISSUES entry for the on-open divider (KI-2); mocked e2e.
