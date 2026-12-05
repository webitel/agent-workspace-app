# 1. Incoming interaction offers

Date: 2026-09-18

## Status

Accepted. Implemented by [WS-32](https://webitel.atlassian.net/browse/WS-32)
(calls, US_14.01) and [WS-19](https://webitel.atlassian.net/browse/WS-19)
(chats, US_06.01).

Naming note: the contract and its mappers were first called `OfferPreview` and
`toIncomingChatPreview` / `toIncomingCallPreview`, and the `Offer` field `preview`.
They are now `OfferCardContent`, `toChatOfferContent` / `toCallOfferContent` and
`content`, so "preview" means only the chat list row (see `CONTEXT.md`). The text
below keeps the original names. `DES-727` keeps its Figma title.

## Context

An agent must be told, from anywhere in the app, that a call or a chat has been
distributed to them, and be able to accept or reject it without navigating.

Two constraints shaped this before any code was written.

**One design covers both channels.** `DES-727` ("Incoming interaction preview")
specifies a single preview for calls *and* chats — same corner, same layout,
same waiting indicator. The two stories are a week apart and share an assignee.
Shaping the contract call-first would have guaranteed a rename across the
component, its tests and the producer.

**The two channels arrive through different SDK surfaces.** Calls come from
`client.subscribeCall` and a reactive `Call` store; chats come from
`client.subscribeTask` filtered to `channel === 'im'`. Neither carries a usable
"is this being offered" flag:

| | what the SDK offers | why it is unusable |
|---|---|---|
| calls | `call.allowAnswer` | usable, but alone it also matches outbound legs and eavesdropped calls |
| chats | `allowAccept` / `allowDecline` / `allowClose` | all hardcoded to `channel === 'task'`, so all three are `false` for every `im` task |

`cc-workspaces` solves the same problem with an imperative `Map<id, notificationId>`
driven by call/task actions. Two production defects follow from that shape, and
both are reachable here: a card that survives an exit path nobody enumerated,
and — once a second offer can exist — an action resolving against the wrong
interaction.

## Decision

**The notifications module is separate from the domain features.** Domain stores
(`features/calls`, `features/chats`) call subscribers exposed by
`ui/notifications` and hand them data. Nothing under `ui/notifications` imports
`webitel-sdk` or `@webitel/chat-web-sdk`; nothing in a domain store renders.

**The contract is channel-neutral.** `OfferPreview` carries
`kind`, `name`, `identifier`, `source`, `body`, `waitingSince` and `maxWaitSec`.
Calls fill `identifier` with a (possibly masked) number and `source` with the
queue; chats fill them with a username and, once the backend supplies it, the
gateway. Producers map their own SDK objects onto it.

**The preview is carried as a ref, never a snapshot**, so the card tracks the
live entity — the waiting timer ticks and late identification appears without
anyone pushing an update. The store keeps entries in a `shallowRef`; a deep
`ref([])` would unwrap the nested ref on property access and silently freeze it.

**Offers are derived, not pushed.** Each producer computes its offers from the
SDK's own reactive collection and watches that, diffing **by id** because the
SDK mutates its objects in place. A card therefore disappears on every exit —
accepted, declined, abandoned, redistributed, answered on another device or tab,
force-hung by a supervisor — without anyone enumerating terminal actions.

**Accept and decline never remove the card.** They await the producer's handler
and leave the list alone; the derived feed takes the card away once the
interaction actually resolves. Dismissing on click would only hide latency on
the happy path, and on the failure path it lies — a denied microphone returns
from `answer()` without ever reaching the SDK, which used to leave the agent
with an invisible, silent, still-ringing call. An in-flight marker per offer
(`pendingAction`) disables both buttons instead, so the SDK is never asked
twice.

**Reconciliation is scoped by channel.** `retainOnly(kind, ids)` lives in the
notifications store, so a producer can only withdraw its own offers. A
call-feed update cannot dismiss a chat offer.

**A field is absent when we do not trust it.** Where the backend has no value —
the queue's max wait time, the queue-entry epoch, a chat's gateway — the field
stays `undefined` and the UI hides that part. An approximation is worse: a
counter started from the wrong epoch reads as fact, and `offeringAt` resets on
every redistribution, so the bar would go *greener* the longer a customer
actually waited.

## Consequences

The notifications module can be unit-tested without an SDK, and the chat
producer was additive — a predicate, a mapper and a subscriber call.

Producers own the awkward mappings, which is where the domain knowledge is:
masking a number to `*****678`, treating an empty `displayName` as "not
identified", failing closed on `hideContact`.

Offer cards ship with visible gaps until the backend catches up. The chat card
in particular has no source line, no waiting block and often no name. That is
deliberate, and it is the part most likely to be mistaken for a bug.

Deriving offers costs a `deep` watcher over the SDK collection. Diffing by id
is mandatory, not stylistic: array identity does not change when the SDK mutates
in place, and unrelated field writes re-run the watcher.

## Alternatives considered

**An imperative map keyed on actions** (the `cc-workspaces` shape, and this
app's original chat offer). Rejected: it requires naming every terminal action
correctly, and it leaks a stuck card whenever one is missed.

**Extending `wt-notifications-bar` with slots** so offers and toasts share one
mechanism. Rejected: offers are not toasts. They have no lifetime, they are
reconciled as a set, their content is live, and PrimeVue's built-in close icon
would remove a card without telling the store — leaving the ringtone playing for
an offer with no card. The shared *layer* was the real requirement and is solved
by `the-notifications-layer`; the library-level primitive is tracked as
[WTEL-10464](https://webitel.atlassian.net/browse/WTEL-10464).

## Known gaps

Tracked on [WS-16](https://webitel.atlassian.net/browse/WS-16) (calls) and
[WS-35](https://webitel.atlassian.net/browse/WS-35) (chats):

- `max_wait_time` on the queue payload — without it the progress bar stays hidden
- a queue-entry epoch — calls fall back to `call.createdAt`, which undercounts;
  chats show no waiting block at all
- the gateway a chat arrived through, for the `Channel` line

## How an offer is detected

Calls use `call.allowAnswer` plus the guards in `isIncomingCallOffer`.

Chats cannot use a state, and this is worth stating plainly because the obvious
reading is wrong. `isIncomingChatOffer` originally keyed on
`state === JobState.Offering`; a chat task never reaches that state, so no card
ever appeared and offered chats were never filtered out of the previews list.
Both halves failed silently.

The SDK assigns `"offering"` in the `Task` constructor and immediately
overwrites it with the event's own `status`. A task is only created on a
`distribute` frame, so `state` reads `"distribute"`; the later `offering` frame
calls `setOffering()`, which records `offeringAt` and nothing else, and
`setBridged` records `bridgedAt` and leaves `state` alone. A live chat task
therefore reads `"distribute"` from creation until it leaves the feed.

Detection uses the timestamps the SDK does maintain — `offeringAt > 0`,
`bridgedAt === 0`, `closedAt === 0`. Missed and closed tasks leave the feed
entirely, because the agent drops them from its task map.

The SDK's permission getters are not an alternative: `allowAccept`,
`allowDecline` and `allowClose` are hardcoded to `channel === 'task'`, so all
three are `false` for every `im` task.

## Amendment (2026-12-05): the offer card counts down the time to accept

[WS-32](https://webitel.atlassian.net/browse/WS-32). AC_14.01.04 changed on
2026-11-03: the line under the contact no longer measures the client's wait
against the queue's max wait time, which the backend never sent for calls. It
counts the team's Call accept timeout down to zero.

`OfferCardContent` carries `offeredAt` and `acceptTimeoutSec` in place of
`waitingSince` and `maxWaitSec`. Calls take both from the task that
distributed them, which the SDK binds to the call: `call.task.createdAt` (the
`distribute` frame's timestamp) and `call.task.acceptTimeoutSec`
(`team_accept_timeout`). `useTimeToAccept` derives the time left and the share
passed; the line fills by that share, green to 33%, yellow to 66%, red above.

A call with no task, or a timeout of 0, has no deadline: the block is hidden,
as the absent-field rule above says. Chats still leave both fields out. Of the
known gaps above, `max_wait_time` and the queue-entry epoch no longer apply to
calls.
