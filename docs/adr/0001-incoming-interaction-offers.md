# 1. Incoming interaction offers

Date: 2026-09-18

## Коротко

- Картка офера (Offer card) одна для дзвінків і чатів. Модуль `ui/notifications` не знає про SDK: домени передають йому нейтральний контракт `OfferCardContent`.
- Офери не додаємо й не видаляємо вручну. Їх виводимо зі стрічки SDK і звіряємо за id окремо для кожного каналу. Тому картка зникає за будь-якого виходу з офера: прийняття, відхилення, кінець дзвінка з боку клієнта, відповідь на іншому пристрої. Accept і Decline самі картку не прибирають. Її прибирає стрічка, коли офер справді вирішився.
- Поле, якому не довіряємо, лишається порожнім, і UI його ховає. Приблизне значення гірше за відсутнє.
- Час на прийняття рахуємо від `offeringAt` для обох каналів. На картці він підписаний «Час очікування» (Wait time), спільним для застосунку текстом, хоча це зворотний відлік. Черга і змінні — окремі поля: для чату це змінні задачі, для дзвінка — змінні дзвінка.
- Accept на чаті лишає агента на місці, а клік по картці відкриває чат. Accept на дзвінку відкриває вікно дзвінка й запам'ятовує, куди повернутись (Return target). Клік по картці дзвінка відкриває його вікно ще до відповіді, і картку тим часом сховано.
- Відкрите: KI-3, KI-5…KI-10, KI-34, KI-66, KI-70, KI-76, TD-1…TD-4, TD-28.

## Status

Accepted. Implemented by [WS-32](https://webitel.atlassian.net/browse/WS-32)
(calls, US_14.01) and [WS-19](https://webitel.atlassian.net/browse/WS-19)
(chats, US_06.01).

In code the card's contract is `OfferCardContent`, its mappers are
`toCallOfferContent`
/ `toChatOfferContent`, and the `Offer` field is `content`:
"preview" means only the chat list row (see `CONTEXT.md`).
`DES-727` keeps its Figma title, "Incoming interaction preview".

## Context

An agent must be told, from anywhere in the app, that a call or a chat has been
distributed to them, and be able to accept or reject it without navigating.

Two constraints shape this.

**One design covers both channels.** `DES-727`
specifies a single card for calls *and* chats — same corner, same layout,
same time to accept. The two stories share an assignee.
A contract shaped call-first would guarantee a rename across the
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

The product defines the line under the contact the same way for both channels:
AC_14.01.04 (calls) and AC_06.01.05 (chats) read word for word alike. They ask
for "Time to accept", a countdown from the team's accept timeout (Call accept
timeout for a call, Chat accept timeout for a chat) down to zero, and an
animated line that fills as that timeout runs out: green to 33% of it passed,
yellow to 66%, red above. Neither AC shows the client's waiting time. DES-727
and item 7 of AC_14.01.01 label the same block "Waiting time".

## Decision

**The notifications module is separate from the domain features.** Domain stores
(`features/calls`, `features/chats`) call subscribers exposed by
`ui/notifications` and hand them data. Nothing under `ui/notifications` imports
`webitel-sdk` or `@webitel/chat-web-sdk`; nothing in a domain store renders.

**The contract is channel-neutral.** `OfferCardContent` carries `kind`, `name`,
`additionalContacts`, `identifier`, `source`, `queueName`, `variables`, `body`,
`offeredAt` and `acceptTimeoutSec`. Calls fill `identifier` with a (possibly
masked) number; chats fill it with `communication.destination`, meant as the
username but seen to carry the client's messenger id (KI-76). `source` is the
chat's gateway only; `queueName` is the queue for both channels. Producers map
their own SDK objects onto it.

**The content is carried as a ref, never a snapshot**, so the card tracks the
live entity — the countdown ticks and late identification appears without
anyone pushing an update. The store keeps entries in a `shallowRef`; a deep
`ref([])` would unwrap the nested ref on property access and silently freeze it.

**Offers are derived, not pushed.** Each producer computes its offers from the
SDK's own reactive collection, watches that, and hands the whole list to
`offersStore.reconcile(kind, offers)` on every change. `reconcile` runs
`retainOnly` for the channel, then `notify` for each live interaction, which
ignores the ones already offered; the diff is **by id** because the SDK mutates
its objects in place. A card therefore disappears on every exit — accepted,
declined, abandoned, redistributed, answered on another device or tab,
force-hung by a supervisor — without anyone enumerating terminal actions.
`retainOnly` and `notify` stay public for a single offer.

**Accept and decline never remove the card.** They await the producer's handler
and leave the list alone; the derived feed takes the card away once the
interaction actually resolves. Dismissing on click would only hide latency on
the happy path, and on the failure path it lies — a denied microphone returns
from `answer()` without ever reaching the SDK, which would leave the agent
with an invisible, silent, still-ringing call. An in-flight marker per offer
(`pendingAction`) disables both buttons instead, so the SDK is never asked
twice.

**Reconciliation is scoped by channel.** `retainOnly(kind, ids)` lives in the
notifications store, so a producer can only withdraw its own offers. A
call-feed update cannot dismiss a chat offer.

**A field is absent when we do not trust it.** Where the backend has no value —
the count of further matched contacts, a chat's gateway, an offer's accept
deadline — the field stays `undefined` and the UI hides that part. An
approximation is worse: a counter started from the wrong epoch reads as fact.

**One time to accept for both channels.** `OfferCardContent` carries
`offeredAt` (epoch ms the offer reached the agent) and `acceptTimeoutSec`
(seconds). `useTimeToAccept` with `offer-time-to-accept` shows the seconds
left, never below zero, under `ui.reusable.waitTime`, and a
single line whose width follows the share of the timeout passed, with a
one-second linear transition to match the one-second clock. The share is
floored to whole percent, so the spec's bands hold exactly: 33 is green, 34 is
yellow, 66 yellow, 67 red. The colour step is `TimeToAcceptLevel` in
`enums/TimeToAcceptLevel.enum.ts`. The card has no elapsed-wait block.

**The block is labelled "Wait time".** DES-727 and AC_14.01.01 name it "Waiting
time"; the app has one wording and one key for that, `ui.reusable.waitTime`
([ADR-0030](0030-one-locale-key-per-meaning.md)), and the card uses it for both
channels ([WS-224](https://webitel.atlassian.net/browse/WS-224)). Only the label
follows them: the value stays the countdown of AC_14.01.04, and the code and
this ADR keep calling it the time to accept.

**Both channels count from `offeringAt`.** The same SDK `Task` stands behind
both offers; a call reaches it through `call.task`. Two epochs are on the
table:

- `createdAt`: the `distribute` frame, when the call-center picked this agent.
  Always set once the task exists, but it comes before the agent is actually
  offered, so the countdown would start early, and on a re-offer of the same
  task it stays at the first distribution.
- `offeringAt`: the `offering` frame, when the offer reaches this agent. This is
  the accept window the timeout measures. It resets on every re-offer, which
  makes it wrong as a measure of how long the client waited and right for a
  deadline.

Chats can only use `offeringAt`: a chat offer exists only once
`offeringAt > 0` (`isIncomingChatOffer`). Calls take the same field so one
concept has one source. A call's card appears on SIP `ringing`, which can come
before the `offering` frame; the late frame still reaches the card, because
`cli.agent` is wrapped in `reactive` and `call.task` is the same `Task`
instance the agent mutates. The SDK handles `offering` for every channel
(`Agent.onChannelEvent`). Confirmed on a live queue call (2026-12-09): the
`offering` frame arrives for calls, `call.task.offeringAt` is set and the
call's time to accept counts down as specified. If a backend change stops
sending that frame for calls, the call's block hides rather than counting from
a wrong epoch; calls would then have to count from `createdAt`, with this
paragraph rewritten to say why the channels differ. `acceptTimeoutSec` is
`Task.acceptTimeoutSec`, the distribute event's `team_accept_timeout`.

**No deadline, no block.** A call that did not come from a queue has no task; a
task with `offeringAt` or `acceptTimeoutSec` still `0` has no known deadline.
Both producers map `0` to `undefined` and the block is hidden, as the
absent-field rule says, rather than counting down from nothing.

**The queue is its own field, and the card labels it.** The card builds the
"Queue:" line from `queueName` itself and puts it at the head of the details
block below the time to accept. `source` is never the call's queue:
`offer-identity` draws it under the identifier and the OS notification puts it
in its title, so a call queue there would show twice on the card and leak into
the notification's title.

**Variables are shown as the source carries them.** `variables` is a list of
`OfferSource` lines built by `toOfferVariables` in `features/variables/scripts`,
which turns a key/value map into the card's lines through
`formatVariableValue`, in the map's order, and gives `undefined` for an empty
map. It sits beside `toVariableRows`, the same conversion for the Info tab's
table. Each mapper keeps only the choice of source:

- a chat reads `Task.variables`; the SDK has already dropped the `cc_*` keys;
- a call reads `call.variables`, the call's payload (what the flow exports onto
  the call), the set ADR-0009 chose for the call's Info tab, so the agent sees
  one set before and after accepting. Every call has it, a manual or internal
  call included, while a task exists only for a queue call; and it is set on
  `ringing`, so the block is there from the card's first render. The SDK
  declares it as a `Map<string, string>` but assigns a plain object, so the
  mapper casts it, as `call-info.vue` does.

Calls and chats read different sources on purpose. This mirrors ADR-0006 and
ADR-0009, which make the same split for the two Info tabs; a reader comparing
the two mappers should land here, not "fix" one to match the other.

Every variable is shown until US_06.02
([WS-66](https://webitel.atlassian.net/browse/WS-66)) lets Flow pick which reach
the card. `offer-variables` shows the first three, with a toggle when there are
more; the toggle stops its click, so expanding the list does not open the chat
(AC_06.01.04). With neither a queue nor variables the card has no details block
and no divider (AC_06.01.06).

**The gateway is read from the raw distribute event.** The call-center payload
carries it as `distribute.communication.thread.channel`, with its name and its
type in short form (`telegram_bot`). The SDK keeps that event on the `Task` but
does not type the channel, so `resolveSource` reads it through a cast. The
Channel line shows the name, after the channel's logo picked by its type
(`ChatChannelIcon`, as ADR-0036 draws it); a type with no logo, or none, gets the
generic chat icon. With no name the Channel line stays absent.

**A chat's name is the thread's subject first.** `thread.subject` is the
client's name as the chat backend knows it. `distribute.member_name`
(`displayName`) often repeats `communication.destination` (`displayNumber`) and
is only the fallback. `displayNumber` itself is the line under the name, dropped
when it equals the name; for a call the SDK drops the name instead, when it
equals the number. It can be the client's messenger id rather than a username,
and then so can `displayName` (KI-76). The Client name of an accepted chat comes
from the thread's members instead and is never the id, so the card and the chat
can name one client differently.

**What a click does differs by channel.**

- Accept on a chat takes it without navigating (AC_06.01.04); a click on the
  card body opens the chat.
- Accept on a call follows WS-87: it opens the call's window once connected and
  keeps a return target. Accepted from the call's own window, it only answers.
- A click on a call's card body opens the call's window, to look at the call
  before answering (AC_13.08.01,
  [WS-105](https://webitel.atlassian.net/browse/WS-105)). While that window is
  open the card is hidden (`isHidden`), since the window carries the same
  Accept and Decline. A hidden offer still rings and still notifies the OS.

**The corner sits under the header.** `the-notifications-layer` renders inside
`wt-page` and is positioned against `wt-page__body`, so it sits right under the
app header and flush with the screen edge, as in DES-727, whatever the header's
height.

**Left per channel, on purpose.** What the two producers do apart is what the
channels do apart:

- `offeredAt` / `acceptTimeoutSec`: the same two reads of a `Task`, but a
  shared helper would need a module that knows the SDK and that both features
  import; none exists, and `ui/notifications` must stay free of the SDK.
- name, identifier, gateway, last message: different SDK fields and different
  ACs per channel.
- Accept, Decline, the body click and `isHidden`, as above.

## How an offer is detected

Calls use `call.allowAnswer` plus the guards in `isIncomingCallOffer`.

A chat offer is read from the task's timestamps, not from its `state`. The
predicate moved to the timestamps in WS-19 (commit 0a03f279), reasoned from the
SDK code then installed (webitel-sdk 26.4.31): the `Task` constructor assigns
`"offering"` and overwrites it with the `distribute` frame's status, and
`setOffering()` was read as leaving `state` alone. The commit argues from that
code and says the bug was found while writing the chat-offer e2e. The installed
webitel-sdk (26.4.46) does move `state` for most task frames:
`Agent.onChannelEvent` ends with `task.setState(e.status)`, so a task reads
`"offering"` after the `offering` frame and `"bridged"` after `bridged`; `form`
returns before that line, and `missed` and `processing` set their own state.
Detection stays on the timestamps (see Known gaps). `setOffering()` records
`offeringAt` and, when the frame carries `auto_answer` for a `task` or `im`
channel, starts the SDK's own auto-accept timer. `setBridged` records
`bridgedAt`.

Detection uses the timestamps — `offeringAt > 0`, `bridgedAt === 0`,
`closedAt === 0`. Missed and closed tasks leave the feed
entirely, because the agent drops them from its task map.

The SDK's permission getters are not an alternative: `allowAccept`,
`allowDecline` and `allowClose` are hardcoded to `channel === 'task'`, so all
three are `false` for every `im` task.

## Consequences

The notifications module can be unit-tested without an SDK, and adding
a channel is additive — a predicate, a mapper
and a `reconcile` call.

Producers own the awkward mappings, which is where the domain knowledge is:
masking a number to `*****678`, treating an empty `displayName` as "not
identified", failing closed on `hideContact`.

Offer cards ship with visible gaps until the backend catches up. The chat card
in particular often has no name, and no Channel line when the gateway is not
on the payload. That is deliberate, and it is the part most likely to be
mistaken for a bug.

Deriving offers costs a `deep` watcher over the SDK collection. Diffing by id
is mandatory, not stylistic: array identity does not change when the SDK mutates
in place, and unrelated field writes re-run the watcher.

The countdown subtracts a server timestamp from the local clock, as every timer
here does (`useElapsedSec`), so clock skew shifts it.

The SDK does not strip `cc_*` keys from the call's payload as it does from a
task's, and neither the card nor the Info tab filters them, so the two views
agree. If service keys
crowd the first three lines, filtering belongs to both views at once.

## Alternatives considered

**An imperative map keyed on actions** (the `cc-workspaces` shape). Rejected:
it requires naming every terminal action correctly, and it leaks a stuck card
whenever one is missed.

**Extending `wt-notifications-bar` with slots** so offers and toasts share one
mechanism. Rejected: offers are not toasts. They have no lifetime, they are
reconciled as a set, their content is live, and PrimeVue's built-in close icon
would remove a card without telling the store — leaving the ringtone playing for
an offer with no card. The shared *layer* is the real requirement and is solved
by `the-notifications-layer`; the library-level primitive is tracked as
[WTEL-10464](https://webitel.atlassian.net/browse/WTEL-10464).

**A call's variables from the task, as for a chat.** One source for both
mappers, and the SDK strips `cc_*` from them. Rejected: a call not from a queue
would show none, and the card would disagree with the Info tab the agent opens
next.

**A call's variables from both sets, merged.** For a queue call the two largely
overlap, so most keys would show twice in a three-line block; ADR-0009 refuses
the same merge.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-3
(the `+N` count), KI-5 (the accept timeout by
channel), KI-6 (Accept on a call navigates), KI-7 (every variable reaches the
card), KI-8 (a chat card's name), KI-76 (the client's id on a chat card), KI-9
(the untyped thread `channel`) and KI-10 (the notifications corner). Ours to
fix, in [TECH_DEBT.md](../../TECH_DEBT.md): TD-1 (watchers outside
`storeScope`), TD-2 (deep watchers), TD-3 (clock skew) and TD-4 (a call's `cc_*`
variables). Also open:

- KI-70: the label "Wait time" differs from the "Time to accept" of
  AC_14.01.04 and AC_06.01.05.
- KI-66: this ADR and the code cite AC_06.01.04 for Accept on a chat leaving
  the agent where they are, while KI-6 cites AC_06.01.02 for the same rule.
- TD-28: a chat offer could now be detected from `state === "offering"` on the
  installed SDK; whether to switch is open, and 26.4.31 is not at hand to check
  the WS-19 reading. The e2e `offering` frame (`chat-top-bar.spec.ts`) carries
  no `offering` field, so `setOffering()` throws on `e.offering.auto_answer`
  before `state` is set, and in the e2e an offered task still reads
  `"distribute"`. A switch needs that frame fixed first.
