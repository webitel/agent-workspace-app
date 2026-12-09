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

## Amendment (2026-11-24): a chat offer counts down its accept timeout and carries its queue and variables

[WS-19](https://webitel.atlassian.net/browse/WS-19) (US_06.01, chats). The chat
card shipped with the gaps listed above: no waiting block, no gateway, a name
that often repeated the username, and no variables. The product has since
changed what the chat's timer means (AC_06.01.05, settled on WS-19 on
2026-11-03): it is the time left to accept the chat, counted down from the
queue's Chat accept timeout, not how long the client has waited.

**A chat's timer counts down to its accept timeout.** `toChatOfferContent` sets
`waitingSince` to `offeringAt`, `maxWaitSec` to `Task.acceptTimeoutSec` (the
distribute event's `team_accept_timeout`) and `isCountdown`. `useWaitingTime`
then shows the seconds left, never below zero, under "Time to accept", and the
bar fills as that timeout runs out. A countdown with no timeout hides the whole
block rather than counting down from nothing. That `offeringAt` resets on every
redistribution, the reason it was refused as a queue-wait epoch above, is what
is wanted here: each offer has its own accept window. Calls keep the elapsed
wait from `createdAt`.

**The queue is its own field, and the card labels it.** The single `source`
meant the queue for calls and the gateway for chats, and the card chose where to
put it by `kind`. Now `source` is the chat's gateway only, shown beside the
username, and `queueName` is the queue for both channels. The card builds the
"Queue:" line itself and puts it at the head of the details block below the
timer.

**Variables are shown as the task carries them.** `variables` is a list of
`OfferSource` lines built from `Task.variables` (the SDK has already dropped the
`cc_*` keys) and formatted by `formatVariableValue`. Every variable is shown
until US_06.02 ([WS-66](https://webitel.atlassian.net/browse/WS-66)) lets Flow
pick which reach the card. `offer-variables` shows the first three, with a
toggle when there are more; the toggle stops its click, so expanding the list
does not open the chat (AC_06.01.04). With neither a queue nor variables the
card has no details block and no divider (AC_06.01.06).

**The gateway is read from the raw distribute event.** The call-center payload
carries it as `distribute.communication.thread.channel.name`. The SDK keeps that
event on the `Task` but does not type the channel, so `resolveSource` reads it
through a cast. With no name the Channel line stays absent, as before.

**The name is the thread's subject first.** `thread.subject` is the client's
name as the chat backend knows it. `distribute.member_name` (`displayName`),
which the card used alone at first, often repeats the username and is now only
the fallback. The username (`displayNumber`) is dropped when it equals the name,
as the SDK does for a call's number.

**Accept keeps the agent where they are.** The spec now has Accept take the chat
without navigating (AC_06.01.04); only a click on the card body opens it.
`acceptOffer` no longer calls `openChat`.

**The corner sits under the header.** `the-notifications-layer` is no longer
teleported to `body` and fixed to the viewport. It renders inside `wt-page` and
is positioned against `wt-page__body`, so it sits right under the app header
and flush with the screen edge, as in DES-727, whatever the header's height.

The derived feed, the channel-neutral contract and "absent rather than
approximated" are unchanged. Of the chat's Known gaps, the gateway is now read
and the waiting block is replaced by the countdown. Whether
`distribute.communication.thread.channel` arrives on a live instance is not yet
checked; if it does not, the Channel line simply stays hidden. The call-side
gaps are unchanged.

## Amendment (2026-12-09): one time to accept for both channels

[WS-32](https://webitel.atlassian.net/browse/WS-32) (calls, US_14.01). On
2026-11-03 the product changed what the line under the contact means, for both
channels on the same day: AC_14.01.04 (calls) and AC_06.01.05 (chats) now read
word for word alike. The card shows "Time to accept", a countdown from the
team's accept timeout (Call accept timeout for a call, Chat accept timeout for a
chat) down to zero, and an animated line that fills as that timeout runs out:
green to 33% of it passed, yellow to 66%, red above. Neither AC keeps the
client's waiting time.

**Why this amendment replaces part of the previous one.** WS-19 reached main
first and taught the existing waiting block to count down: `isCountdown` on
`OfferCardContent` switched `useWaitingTime` from counting up to counting down,
and the chat kept the four-segment bar. WS-32 was built in parallel, before that
merge, as a separate `useTimeToAccept` with an animated line. Merging the two
left both models in the same contract (`waitingSince` / `maxWaitSec` /
`isCountdown` beside `offeredAt` / `acceptTimeoutSec`) and two components for
one block. Since both ACs now describe one behaviour, the card keeps one model.

**One model, the elapsed wait is gone.** `OfferCardContent` carries `offeredAt`
(epoch ms the offer reached the agent) and `acceptTimeoutSec` (seconds); the
fields `waitingSince`, `maxWaitSec` and `isCountdown` are removed.
`useTimeToAccept` with `offer-time-to-accept` replace `useWaitingTime` with
`offer-waiting-time`, which are deleted with their tests. The line's colour
step is `TimeToAcceptLevel` in `enums/TimeToAcceptLevel.enum.ts`, where the
naming convention keeps `as const` scales, rather than inside the composable as
`WaitingLevel` was. Counting up has no user left: the call was its last one. `ui.reusable.waitTime` stays, because the
self-assigned calls table still uses it.

**One animated line, not four segments.** Both ACs ask for a line that fills,
so the chat's segments (filled by `Math.ceil` per quarter) give way to a
single fill whose width follows the share of the timeout passed, with a
one-second linear transition to match the one-second clock. The share is
floored to whole percent, so the spec's bands hold exactly: 33 is green,
34 is yellow, 66 yellow, 67 red.

**Both channels count from `offeringAt`.** The same SDK `Task` stands behind
both offers; a call reaches it through `call.task`. Two epochs were on the
table:

- `createdAt`: the `distribute` frame, when the call-center picked this agent.
  Always set once the task exists, but it comes before the agent is actually
  offered, so the countdown would start early, and on a re-offer of the same
  task it stays at the first distribution.
- `offeringAt`: the `offering` frame, when the offer reaches this agent. This is
  the accept window the timeout measures. It resets on every re-offer, which is
  why the absent-field rule above refused it as a *waiting* epoch and why it is
  right for a *deadline*.

Chats could only use `offeringAt`: a chat offer exists only once
`offeringAt > 0` (`isIncomingChatOffer`). Calls take the same field so one
concept has one source. A call's card appears on SIP `ringing`, which can come
before the `offering` frame; the late frame still reaches the card, because
`cli.agent` is wrapped in `reactive` and `call.task` is the same `Task`
instance the agent mutates. The SDK handles `offering` for every channel
(`Agent.onChannelEvent`). Not yet confirmed on a live queue call that
`call.task.offeringAt` is set for calls; if it stays `0` there, the call's block
hides, and calls must count from `createdAt` instead, with this paragraph
rewritten to say why the channels differ.

**No deadline, no block.** A call that did not come from a queue has no task; a
task with `offeringAt` or `acceptTimeoutSec` still `0` has no known deadline.
Both producers map `0` to `undefined` and the block is hidden, as the
absent-field rule above says, rather than counting down from nothing.

**The queue of a call is `queueName` only.** The merge briefly mapped the call's
queue onto `source` again, the shape from before the 2026-11-24 amendment.
`source` stays the chat's gateway: `offer-identity` draws it beside the
identifier and the OS notification puts it in its title, so a call queue there
would show twice on the card and leak into the notification's title.

**One locale key.** Both channels label the block with
`ui.notifications.offer.timeToAccept`. WS-19 and WS-32 each added it; the
texts merged were WS-19's, already reviewed, so the WS-32 variants in `pl`,
`ro` and `vi` were dropped.

**Accept on a call still opens the call window.** AC_14.01.02 says the agent
stays where they were, like AC_06.01.02 for chats. Calls follow WS-87 instead:
accepting from the card opens the call's window and keeps a return target.
This amendment does not change that; which of the two holds is an open question
for the product.

**Not changed here, on purpose.** Each is outside this story and is noted so it
is not mistaken for an oversight:

- `subscribeToOffers` and `subscribeToCallInProgress` in the calls store start
  their watchers outside `storeScope.run`, unlike the chats store.
- Both stores' `subscribeToOffers` have the same shape (`retainOnly` plus a
  `notify` loop) and watch with `deep: true`, which walks the whole SDK object
  on every change. A shared `offersStore` method and a shallower watch are a
  refactor of their own.
- The countdown subtracts a server timestamp from the local clock, as every
  timer here does (`useElapsedSec`), so clock skew shifts it.

Of the Known gaps, `max_wait_time` and the queue-entry epoch no longer apply to
either channel. Still open: the count of further matched contacts for the `+N`
chip (AC_14.01.06, AC_06.01.07; WS-16), and whether `team_accept_timeout` on
the distribute event carries the Call or the Chat accept timeout by channel,
which the card assumes and has not been checked against the admin settings.
