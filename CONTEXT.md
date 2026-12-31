# agent-workspace-app

Operator (agent) workspace, built on the current frontend stack: Vue 3 +
Pinia, Vite, Biome, vitest and Playwright. Served under the `/agent-workspace`
base path.

Not to be confused with `cc-workspaces`, the previous-generation operator
workspace. Logic is regularly ported across from it; its conventions are older
and should not be carried over wholesale.

## Architecture decisions

`docs/adr/` — read the ones touching the area you are about to work in. What
is still open around them is in `KNOWN_ISSUES.md` (blocked outside this repo)
and `TECH_DEBT.md` (ours to fix).

- [ADR-0001](docs/adr/0001-incoming-interaction-offers.md) — incoming call and
  chat offers: the notifications module boundary, the channel-neutral
  `OfferCardContent` contract, offers derived from the SDK feeds and reconciled
  per channel, why a field is left absent rather than approximated, one time to
  accept counted from `offeringAt` for both channels, the queue and the
  variables (the task's for a chat, the call's for a call) as fields of their
  own, and what Accept and a click on the card do per channel.
- [ADR-0002](docs/adr/0002-offer-sound-and-os-notifications.md) — ringtone vs
  chirp played through Web Audio, silence while a call is audible, the
  cross-tab sound lock, and the notification-only service worker.
- [ADR-0003](docs/adr/0003-agent-status-transport.md) — agent status is written
  over REST by the SDK's status select but read off the websocket session, and
  why that read needs an explicit subscription to stay current.
- [ADR-0004](docs/adr/0004-processing-form-state.md) — processing form values
  live on the SDK task, and a per-attempt store holds only the UI state around
  them.
- [ADR-0005](docs/adr/0005-end-chat-closes-the-task.md) — ending a chat closes
  its task, once the agent confirms it, and why leaving the thread was not used.
- [ADR-0006](docs/adr/0006-info-tab-variables.md) — the Info tab merges the
  task's and the thread's variables, shows a key held by both twice, and treats
  a 403/404 on the thread read as "none".
- [ADR-0007](docs/adr/0007-chat-session-lifetime.md) — a chat session lives
  while its chat is listed or a task backs its open window, and is disposed
  when neither holds; a session shown again re-reads only its thread.
- [ADR-0008](docs/adr/0008-snoozed-chats-split-the-task-feed.md) — the chat
  list's tabs stay on the task feed, split by the set of threads the chat backend
  has tagged snoozed, and why the tabs are not listed from threads.
- [ADR-0009](docs/adr/0009-call-info-tab-variables.md) — a call's Info tab
  shows the call's own variables only, and why it does not merge like a chat's.
- [ADR-0010](docs/adr/0010-closed-chats-are-left-threads.md) — closed chats are
  the threads the agent has left, listed on the Closed tab one row per
  membership period, opened in the same chat window once no task backs them,
  read without a socket, and shown without what the backend does not return.
- [ADR-0011](docs/adr/0011-chat-list-stays-the-task-feed.md) — the chat list
  stays the task feed (call-center chats only), searched over the tasks on the
  client, with no paging.
- [ADR-0012](docs/adr/0012-contact-card-communication.md) — the contact card's
  Communication section lists the phones, emails and messengers the contact
  returns, shows a messenger's name as it comes, and a messenger without one as
  its gateway icon alone; phones and emails are added inline on their tab.
- [ADR-0013](docs/adr/0013-selecting-an-identified-contact.md) — the agent picks
  one of several identified contacts while the call is active or on hold, the
  link shows at once, a failed one is silent, and CREATE follows the same
  condition as SELECT.
- [ADR-0014](docs/adr/0014-offline-members-are-called-through-the-queue.md) —
  an offline member is called through the queue on one of its communications,
  not dialled by number, and the Offline tab's panel searches the contact by
  the member's number and only shows it.
- [ADR-0015](docs/adr/0015-self-assigned-calls-are-intercepted.md) — a
  self-assigned call is intercepted rather than dialled, answered by the
  platform's auto-answer with the other calls held first (an offline member's
  too), and its own panel searches the contact by the call's number, without
  SELECT.
- [ADR-0016](docs/adr/0016-transfer-agents-list.md) — the transfer popup's agents
  list is a ui-datalist table store, one table per tab under one search field
  that applies on the debounced event, and the known race it leaves open.
- [ADR-0017](docs/adr/0017-consult-call-is-derived.md) — a Consult call is
  derived from the call list by its parent, shown as a ringing card until
  answered, and why it is not stored.
- [ADR-0018](docs/adr/0018-bridge-is-offered-from-the-live-call.md) — bridging
  is offered between any two Active calls, from the live one only, with Connect
  bridging at once and the app closing nothing afterwards.
- [ADR-0019](docs/adr/0019-right-panel-follows-the-route.md) — the right
  panel shows what the current route resolves to, a row picked in a table is
  held in a selection store (a contact, an unknown contact or a number to search
  by) while the panel is open and the page stays, and each page's container
  picks its screen and title.
- [ADR-0020](docs/adr/0020-call-contact-identification.md) — a call's contact
  is its linked one (or the bridged call's), otherwise the contacts its number
  finds by the same loose search as `cc-workspaces`; found contacts are shown
  from the search's answer, so switching between them loads nothing, the only
  match is linked at once, a failed automatic link or number search shows the
  Unknown contact (with CREATE while the call is active), and a hidden contact
  is neither searched for nor shown.
- [ADR-0021](docs/adr/0021-calls-tabs-over-socket-lists.md) — the Offline and
  Self-assigned tabs are datalist tables over socket lists: offline members are
  read a page at a time through an adapter and not polled, self-assigned calls
  are the SDK's own live array, never copied; each tab's count is every record,
  the SDK's for Self-assigned and the backend's `total` for Offline, read on
  its own.
- [ADR-0022](docs/adr/0022-call-history-and-missed.md) — call history and
  Missed share one API module that reads through `getListPost` to keep variable
  keys, default to all time worked out per request rather than seeded into the
  filter; neither History nor Missed sorts by Name.
- [ADR-0023](docs/adr/0023-communication-info-panel-composition.md) — a
  communication's info block in the right panel is one component per variant
  (inbound, outbound call, chat; later email), built from the shared
  `communication-info-header` and `communication-info-fields` and picked from a
  `Record`, not rendered from a config.
- [ADR-0024](docs/adr/0024-work-sans-typography-override.md) — the new Work Sans
  typography overrides the styleguide's `typo-*` classes locally until the
  styleguide ships it, keeps the old class names, and falls back to Montserrat
  for Cyrillic. Superseded by ADR-0031.
- [ADR-0025](docs/adr/0025-handed-over-call-is-a-hung-up-call.md) — a call the
  agent transferred away is an ordinary hung-up call, not a status of its own;
  the SDK marks it so about 0.5 s after a blind transfer, which ends the
  transfer button.
- [ADR-0026](docs/adr/0026-outbound-attempt-names-its-call.md) — an outbound
  attempt is linked to the call named by the ids its dial returns (`sipId` with
  a web phone, `callId` without); while the request is open, to the call placed
  from this tab's socket. It is never matched by elimination.
- [ADR-0027](docs/adr/0027-transfer-queues-list.md) — the transfer popup's queues
  list is a table store like the agents list, its selected row is painted by
  `wt-table`'s `active-row` rather than by a token that does not exist, and a
  disabled queue is still listed.
- [ADR-0030](docs/adr/0030-one-locale-key-per-meaning.md) — one locale key per
  meaning: a text ui-sdk already translates is read from ui-sdk, one shared in
  the app is one key, and a test with reasoned allow-lists keeps it that way.
- [ADR-0031](docs/adr/0031-app-typography-classes-are-ws-typo.md) — the app's
  Work Sans typography classes are `ws-typo-*`, and the styleguide's `typo-*`,
  which `wt-*` components use, only get the Work Sans font and keep their sizes.
- [ADR-0032](docs/adr/0032-creating-a-contact-from-the-right-panel.md) — a
  contact is created in the right panel: the form checks, the panel saves and
  decides what follows; a call links it through SELECT's path, only to the call
  it was made for; phones and emails take their channel's default type.
- [ADR-0033](docs/adr/0033-hotkeys-are-taken-by-components.md) — hotkeys are
  taken by the components on screen through `useHotkey`, Alt and the physical
  key only, and a press goes to one subscriber: the latest regular one, else a
  fallback.
- [ADR-0034](docs/adr/0034-chat-transfer.md) — a chat is transferred from its
  top bar: to an agent by a thread transfer, to a bot by adding it as a member
  (`AddMember`); the Agents tab is the call popup's, and the app then ends the
  agent's task. Proposed until the WS-48 open questions are answered.
- [ADR-0035](docs/adr/0035-contact-search-ends-by-clearing-the-query.md) — the
  right panel's contact search has no Cancel: clearing the query ends it and
  gives the identified contacts back, superseding that part of ADR-0020.
- [ADR-0036](docs/adr/0036-chat-info-panel.md) — a chat's info block in the
  right panel: Channel is the chat channel's address, else its name, From the
  client's phone, else a readable username, else their messenger name, logo and
  title by channel type, and a timer from acceptance that runs on through
  post-processing.
- [ADR-0037](docs/adr/0037-chat-session-is-the-sdk-thread-timeline.md) — a chat
  session wraps chat-web-sdk's thread timeline, which pages, follows the socket
  and catches up; the coordinator does not route messages to sessions.
- [ADR-0038](docs/adr/0038-chat-list-rows-from-sdk-thread-previews.md) — a list
  row's client, queue, last message and unread count come from one read of the
  listed threads by id, kept current by chat-web-sdk's thread previews.
- [ADR-0039](docs/adr/0039-reporting-for-calls.md) — a call from a queue with
  post-processing and no form schema shows Reporting on its Post-processing tab
  from the answer on (from the start for an auto-answered call), its values in a
  store per attempt, the request in
  `cc-workspaces`' shape; calls only, no draft autosave yet.
- [ADR-0040](docs/adr/0040-active-chats-name-from-the-crm-contact.md) — the
  Active chats table names a row after its CRM contact, loaded for the whole
  page in one request before it is shown; a contact that does not come back
  counts as none, and sorting and the search go by the messenger name.
- [ADR-0041](docs/adr/0041-variables-table-column-widths.md) — the Info tab's
  Key/Value table splits its width evenly until the agent resizes a column, and
  keeps the resized widths in localStorage, one set for calls and chats alike.
- [ADR-0042](docs/adr/0042-chat-contact-identification.md) — a chat's contact
  is the one bound to its thread, else the candidates the backend identified;
  the agent binds one with SELECT, search or CREATE, only in an accepted chat
  that has not ended.
- [ADR-0043](docs/adr/0043-primevue-is-pinned-to-4-5-4.md) — PrimeVue is pinned
  to 4.5.4 in `overrides`, because 4.5.5 drops a date with a time typed by hand;
  what to check before changing the version, a security fix included.
- [ADR-0045](docs/adr/0045-layouts-belong-to-the-shell.md) — the shell renders
  the one Fluid `wt-layout` with the routed page and the call dock at its
  bottom; a page renders only its content, and a left column of its own comes
  as the route's `aside` named view.
- [ADR-0046](docs/adr/0046-numpad-panel-gives-way-to-an-expanded-call.md) —
  the numpad panel stands above the conversation tray at the Dialer's
  offset-bottom token; the agent expanding a call's pill closes the numpad and
  collapses the outbound call cards, which the numpad's rail button, then
  badged, brings back.

Each ADR opens with `## Коротко`: a short summary in Ukrainian, with less
detail, for a quick read. The English text below it is the record. A change
that rewrites an ADR rewrites its summary too.

## Language

**Agent status** — an agent's call-center state: `online`, `pause`, `offline`,
`break_out`. It lives on the websocket agent session and decides whether work is
distributed to them.

**Status type** — what an agent's current Agent status is about: the activity
type when Online, the pause cause on Pause, "Break out" on break out. Offline
has none, and neither has an Online status without an activity type or a Pause
without a cause. The header shows it beside the status select.

**User status** — a user's presence: `sip`, `web`, `dnd`, `busy`. It lives
behind REST (read from `/user`'s `presence`, written with `/presence`) and backs
the header's DnD switcher.

The two are unrelated and both are reachable from the header, one control beside
the other. An agent can be Online and DnD at once.

**Processing form** — a backend-driven form attached to a task attempt (a chat
or a call). It can arrive at any point — on bridge, mid-interaction, on
transfer — not only after the interaction ends. Submitting one of its actions
either brings the next form or releases the task.

**Post-processing** — the timed phase after an interaction ends, in which the
agent finishes the processing form before the task is released. It has a
deadline the agent may renew a limited number of times.

A processing form can exist without post-processing (it arrived mid-chat).

**Reporting** — the agent's report on an interaction from a queue with
post-processing but no processing form: whether it was successful, a
description, and for a failure, the **Next distribution**. It is how
such a queue lets the agent finish before the deadline. It can be filled in as
soon as the call is answered (or from the start, for a call the queue sets to
auto-answer), not only in post-processing, and sent again after
it has been sent. A processing form, when there is one, takes its place. Built
for calls only: a chat from such a queue still shows no Post-processing tab,
and its task is released when the deadline passes.
_Avoid_: "default post-processing form" — it is not a **Processing form**,
which always comes from the backend.

**Next distribution** — when the queue offers a member's client again after a
failed attempt, set by the agent in **Reporting**. Only a member has one: a
call with no member behind it is not tried again.
_Avoid_: "next call", "next task" — the backend names it `nextDistributeAt`,
and one name runs from the form to the request. The UI text says "next task",
as in `cc-workspaces`.

The Post-processing tab is labelled so by design in both the chat and the Call
window, but it hosts the processing form or Reporting whenever either exists.

**Thread** — a chat as the chat backend models it: its members, its message
history, what gets sent to it. It is addressed by its thread id, which is also
the chat route's param.

**Task** — the call-center side of the same chat: the distribution attempt that
offered it to this agent, carries its processing form and ends in
post-processing. One thread can see several tasks over its life (a transfer is a
new attempt).

**Chat channel** — what the client reaches a thread through: a messenger gateway
(a WhatsApp number, a Telegram bot, a Facebook page) or a widget / portal
application. It has a type, a name and, for a messenger gateway, an address. The
type (WhatsApp, Telegram, Instagram…) decides the logo and how the chat is titled.
The name is that one gateway's (or application's) own. The address is the
gateway's public face to the client: the WhatsApp business number, the Facebook
page name, the Viber BM sender name; a widget or portal has none. A tenant can
run several gateways of one type, so neither the name nor the address is ever
stood in for by the type. Viber BM is the gateway the spec calls Infobip. Not the task's
`channel`, which is only the interaction kind (`im` for every chat). An internal
chat has no chat channel. The chats tables call it Source and show its logo and
name, the name alone for a type without a logo. A chat's **Offer card** calls it
Channel and shows its logo and name, a generic chat icon for a type without a
logo.

**Bot** — an automated member of a thread: a chat flow writing to it, not a
person. Its messages carry the bot avatar instead of initials. Not the Telegram
bot of a **Chat channel**: a client writing through a Telegram bot is the client.

**Task variables** and **thread variables** — the two places a chat keeps
variables, and not the same set. Task variables are attached by the queue when it
distributes the chat and live on the `Task`. Thread variables are set by bots and
flows during the chat and live behind REST on the thread. The Info tab shows both
(ADR-0006).

**Call variables** — the variables a flow exports onto a call, carried by the
call itself. Every call has them, task or not. A queue call's task also carries
the queue's distribution variables, but the Call window's Info tab shows only
the call variables (ADR-0009).

**End chat** — the agent's request to the backend to finish the task, sent once
the agent confirms it. It is answered by post-processing starting, or by the task
being released outright when the queue has no post-processing.

**Close window** — dropping a chat from the workspace's open windows. Purely a
view concern: the thread and task carry on. Never a substitute for **End chat**.
An active or offered chat's window on screen also closes by itself when its task
is released, and the agent lands on the active chats; a **Closed chat** stays
open until they leave it, even if it is offered to them again meanwhile and they
do not accept.

**Outbound attempt** — one manual dial by the agent, from the request until the
callee answers or the agent closes it. Ringing and No answer are states of an
attempt. Several can run at once. It is not an **Active call**: when the callee
answers, the attempt ends and the call carries on in the active-call window.

**Numpad panel** — the floating panel in the bottom-left corner, above the
conversation tray, that holds the numpad and the cards of the **Outbound
attempts** still dialing, ringing or unanswered. The design calls it the Dialer.
When the agent expands an active call's pill, the numpad closes and the cards
collapse: hidden, their calls still ringing. The numpad's rail button then
carries a badge and brings the cards back instead of opening the numpad
(ADR-0046).

**Offline member** — a member of an offline queue: a client the queue does not
dial by itself but leaves for an agent to call, on one of the member's
communications. One row of the Calls section's Offline tab; the tab's "Offline
calls" label is UI wording, the rows are members, not calls. Calling one is a
request to the queue for that member and communication, not an **Outbound
attempt**: the call stays the queue's, and the member leaves the offline queue.
Unrelated to `offline` the **Agent status**.

A member carries no contact. Its right panel searches contacts by the member's
first number the way a call's are identified, but only shows them: with no
call yet there is nothing to link one to, so the panel has no SELECT
(ADR-0014).

**Self-assigned call** — a call waiting in a queue with manual distribution:
the queue offers it to no one and leaves any of its agents to take it. One row
of the Calls section's Self-assigned tab. It is not an **Offer**, which is
distributed to this agent, nor an **Outbound attempt**: the call is the
client's, already waiting. Taking it is an **Intercept**.

**Intercept** — the agent taking a Self-assigned call (the tab's "answer"). The
queue gives the call to this agent and it leaves the list for everyone else;
the call then arrives answered by itself, without an Offer. A refused intercept
(another agent was faster, the call's deadline passed) leaves nothing to answer.

Before the agent intercepts it, its right panel shows the call's **Linked
contact** if it has one, and otherwise searches contacts by the call's number
and shows them as a ringing call's are, without SELECT: the call is not the
agent's yet, so there is nothing to link one to.

**Active call** — a call that is connected, whichever side started it. Any number
can exist at once, one live and the rest on hold. Derived from the SDK's call
list; no store of its own.

**Blind transfer** — handing an Active call to a destination (a number, a user,
a queue, a dialplan) without speaking to it first. The agent is out of the call
the moment it is sent.

**Consult transfer** — handing an Active call to a destination (a number, an
agent, a queue) after speaking to it first: the original call is put on hold,
the agent places a **Consult call** to the destination, and then either bridges
the two or cancels the consult and goes back to the original call.

**Consult call** — the call to the destination of a Consult transfer, placed
while the original call is on hold. It is a call of its own, not the original;
once the destination answers it is an Active call like any other. Until then it
shows as a ringing card in the call dock, and it is recognised by the original
call being its parent, not remembered (ADR-0017).

**Bridge** — joining two Active calls to each other so the agent drops out and
the two parties talk (AC_14.02.07, ADR-0018). It is not a transfer and not part of a
**Consult transfer** only: it applies to any two Active calls, and is offered
from a call that is not on hold whenever the agent has more than one (its icon is
in the call dock's action bar only then, not for a single call or a held one).
The agent opens it from one call and picks the
other one in a popup. Afterwards the two connected calls are active and the third
is dropped; a call that came from a queue goes on to its **Post-processing**
(BA, not yet seen on a live call).

**Handed-over call** — a call the agent transferred away with a **Blind
transfer**. For that agent the transfer ends the call (WTEL-8983): it shows as
hung up in the Call window, with its Post-processing if it has one, and its
transfer is no longer offered. It has no status of its own, neither open nor
closed; the receiving agent gets a call that is theirs, not a Handed-over call
(ADR-0025).

**Transfer popup** — the popup an agent uses to pick where an Active call goes,
opened from the Call window's top bar or from the call dock. It has a number
field and four tabs of destinations (Agents, Queues, Users, Dialplans) under one
search; selecting a row and choosing Blind or Consult starts a **Blind transfer**
or a **Consult transfer**. Which of the two a row allows depends on its tab. It
works on one call, the one it was opened for.

**Call window** — the central-area card for one call, the call's counterpart of
the chat window. It hosts the call while it is an **Active call** and stays on
through the call's **Post-processing** after hangup, until the agent leaves it or
the call's task is released (form submitted, deadline passed, or no
post-processing configured). A Call window is not an Active call: once the call
has hung up it is still a Call window, but no longer an Active call.
There is one per call, not per task: a call with no task (a manual dial, an
internal call) still has a Call window, just never a Post-processing phase.

It opens by itself only when the agent accepts an inbound **Offer** in this tab.
An outbound call the callee answers, a call picked up on a desk phone or in
another tab, and a call already connected when the page loads do not pull the
agent anywhere; they reach the window from the call dock.

It also hosts an **Offer** the agent has not accepted yet: clicking the body of
its **Offer card** (not its buttons) opens the window so the agent can read the
call's Info before choosing Accept or Decline. The Offer card steps aside while
that window is open and comes back when the agent leaves it without accepting.
This is not a **Missed call**, which is a history entry: a call the agent never
answered and that has ended.

**Return target** — where the agent was when they accepted the call, or opened
its Offer's window: the screen a Call window that opened by itself gives way to
when it closes (task released, hangup for a call with no task, or an Offer that
is declined or ends before it is answered). The agent is taken back only if they are
still on that Call window at that moment;
having left it, they stay where they are. A return target that no longer exists
(a chat since closed, a call since released) is not followed further back — the
agent lands on that section's list instead.

**Offer** — a chat or call that has been distributed to the agent and is waiting
for them to accept or decline. An offered chat is not in the agent's chat list
yet and the agent is not a member of its thread. It joins the list once
accepted. Clicking the body of its **Offer card** opens the chat in the central
panel as a read-only preview, and its top bar carries the same Accept and
Decline as the card.

**Offer card** — the incoming-interaction notification that presents an Offer in
the top-right corner. Calls and chats share one design.

**Chat list** — the left panel of the Chats section: the agent's call-center chats
(their tasks), on an Active and a Snoozed tab, every one of them, which a search by
any of what a row can call the client (see **Client name**) narrows. It is not
paged: the task feed arrives whole. Internal chats, which have a thread and no
task, are not in it; they are reached from the chats table (ADR-0011).

**Chat preview** — one row of the chat list: a chat the agent has
accepted, summarised before they open it. It shows the **Client name**, the
queue, the **Last message**, and how many messages the agent has not
seen. Opening it brings the chat into the central panel, and the row of the chat
currently open there is shown selected.

"Preview" on its own is ambiguous — say **Chat preview** for the list row and
**Offer card** for the notification. The SDK's `ThreadPreview` is its own name
for the summary carried on a task and is neither of these.

**Client name** — what a chat's top bar and its Chat preview call the client
(the spec's "ім'я абонента"): their username in the messenger, if a person can
read it; else the name their messenger profile shows; else their phone. Never
the client's id in the messenger, which a Telegram account without a @username
has in place of a username. An active or closed chat names the client the same
way. Until the chat's thread is read the client is not known yet and a loader
stands in for them; a read thread with no name for the client, or a thread that
could not be read, shows **Unknown contact**.
The right panel's From and the Active chats table's Name are other orders of the
same facts, each by its own spec.

**Own message** — a message in a chat that the agent sent, as opposed to one from
the client, a bot, a colleague or the system. The chat window shows it on the
agent's side, and with it, in a chat with a client, the messages of a bot or a
colleague; the client's are on the other side. In an internal chat the other
side is the colleague. A member is the agent when their contact is the agent's
chat account; while that account is unknown, a webitel contact whose subject is
the agent's Webitel user id is.

**Last message** — the newest message in a chat as the Chat preview shows it: its
text, when it was sent, and whether the agent or the client sent it. Kept for
every listed chat, whether or not its window is open; it is not read
from an open chat's message history. The task carries a summary of its thread too, but only as
it was when the chat was distributed, and nothing refreshes it. It identifies the
thread, so the chats socket's events can be matched to the chat. Its members are
never relied on, and its text is shown only on the **Offer card**, as the message
the chat was offered with; a row shows no message until the first read of the
Last message answers.

**Quick reply** — a prepared text the agent adds to a chat's draft instead of
typing it. Quick replies are kept in Admin; which ones an agent gets, and in
what order, the backend decides. The agent cannot create or change them here —
only edit the text once it is in the draft. A `${name}` placeholder in it is
filled from the chat's variables as it is added (the thread's over the task's);
one the chat has no variable for stays as written. The spec calls them
"швидкі відповіді". Their list opens from its button in the composer, or by
typing "/" into an empty draft, which is then not kept.

**Unread chat** — a chat with messages the agent has not seen. The chat backend
counts them per thread for the agent asking, leaving out their own and system
messages; the app reads that count with the listed chats and keeps it from the
chats socket (ADR-0038). The chat list can be narrowed to unread chats, and the agent seeing a
chat's messages clears its count here at once. The spec words "read" as the agent
having opened the chat and clicked its input field (AC_02.03.03); the app counts it
read as the thread view marks the messages seen, which is what the backend counts.
Another tab or device reading the chat is heard of when the chats socket says the
agent read it. The narrowing control shows once the read has returned at least
one listed chat, since before it nothing can be said to be unread; an answer
that returns none of them leaves it hidden (ADR-0038, KI-68).

**Snoozed chat** — a chat the agent has set aside to wait for the client or for
themselves, with **Snooze** in its chat window. Not closed: the task and thread
carry on, and it still takes one of the agent's chat slots. The chat list has an
Active tab and a Snoozed tab, and a chat is on exactly one of them.

Snoozing is the agent's own: another agent in the same thread still sees it as
active. It ends by itself — there is no Unsnooze — when any message arrives that
the agent did not send (client, bot, another agent or a system message), which is
wider than "a new client message" in AC_02.02.05, or when the agent leaves the
thread (transfer, removal). Rejoining does not restore it. The chat backend keeps
it as a tag on the thread; the call-center side (the **Task**) knows nothing of it.

Only contact-center chats can be snoozed. The backend would tag any thread, but
an internal chat (one with no task) is never offered **Snooze** — so the Snoozed
tab and the backend's snoozed set never disagree about what counts.

**Ended chat** — a chat whose interaction is over (the client closed it, it
timed out, or the agent sent **End chat**) while the agent is still a member of
its thread: in post-processing, or waiting to be dismissed. It stays on the
Active tab, marked with a lock and the reason it ended (AC_02.03.05–06), and
becomes a **Closed chat** once the agent leaves the thread — the task released,
or the agent dismissing it. The spec says "closed" for both; keep them apart.

**Closed chat** — a thread the agent was a member of and has left: the chat was
released after post-processing, transferred away, or the agent was removed. It
is the agent's own view, like a Snoozed chat: the client's chat may carry on
with another agent. An **Ended chat** is not closed yet, as the agent is still a
member. Nor is a thread the agent has
left and then joined again: while they are a member it is an active chat only,
and it becomes a Closed chat again when they next leave.

A thread is one Closed chat however many times the agent joined and left it.
Its card shows only the **Membership periods** the agent has closed in it, so
whatever the client wrote between two periods, or after the last, is not part of
it. The Closed tab lists the periods, not the chats: a chat the agent had twice
is two rows there, each opening the same Closed chat, and a thread the agent is
in again keeps its earlier rows, which open it as the active chat it now is.

A Closed chat has no task, so its Info tab has thread variables only and says
that the task variables are not available, rather than looking as if there were
none.

**Reopen** — bringing a Closed chat back so the agent can write in it and the
client's reply comes back to them in the same thread (AC_04.01.06). The chat
backend cannot do this yet, so a Closed chat has no Reopen. Sending a message to
the client through a "via" (from the bot, fire-and-forget, the reply not routed
back to the agent) is a different thing and must not be called Reopen.

**Membership period** — one stretch of the agent's membership in a thread, from
joining to leaving. A transfer back to the same agent starts a new one.

A Closed chat's times are counted from its periods, not from the thread: it
started when the agent first joined (a bot may have run the thread long
before), ended when they last left, and its duration is the sum of its periods —
the time the agent had it, without the stretches it spent with someone else.
Its last message is the last one inside those periods. A row of the Closed tab
is one period, so its queue, times and last message are that period's alone.

**Tab indicator** — the badge beside a tab's name, in the chat list and in the
Calls section. In the chat list, the grey one is the
number of chats on that tab, whatever the search or the unread filter leaves
showing. The green one, on Active only, is the number of
**Unread chats**, so it is hidden whenever the unread count is (AC_02.12.02). The
spec also has it vanish when the agent returns to the Active tab (AC_02.12.03);
that would be "new activity", not unread, and is deliberately not built.

In the Calls section only the grey one exists (AC_12.06.01): on Self-assigned
the number of **Self-assigned calls**, on Offline the number of **Offline
members**, each whatever the search leaves showing, and none on Missed. It
shows once the count is known, 0 included. The Offline one is as current as
the last read of it (ADR-0021).

_Avoid_ "conversation" for either: webitel-sdk uses `Conversation` for the older
chat model, which this app does not use.

**IM client** — a contact's link to a messenger (`imclients` on the contact),
shown on the contact card's Messaging tab. It is one of two kinds, never both: a
legacy chat client, which carries the client's `user` from the external service,
or an **IM-stack** contact, which carries only an `imContactId` (a UUID from the
backend's im-contact-service) and no name. IM is instant messaging; the gateway
it comes through is its `protocol` (ADR-0012).

**No phone / No chat / No email** — what the Phone number, Chat and Email
columns of the Contacts and Users tabs show for a contact that cannot be reached
that way: the column's icon and the text, both disabled. A contact has a chat when
it has any IM client, named or not: one without a name still counts, it just has
no name to show. A phone or email record without a value does not count. A user
without an extension has no phone.

**No group** — what the Contacts tab's Group column shows for a contact in no
group, or only in groups without a name: the text alone, in the same disabled
text as "No phone", with no icon and no Counter chip. Never a dash or an empty
cell, which would read as data that failed to load.

**Counter chip** ("+N", the spec's "чіпс лічильник") — the chip beside the one
value a table cell shows when a row has several, counting the ones not shown.
What hovering and clicking it give depends on the column. In the Phone number,
Chat and Email columns its tooltip names the count, the same text in all three
("+ N more", «+ ще N»: no channel word, so no plural or case to inflect), and a
click opens a menu of the other values. In the Group column its tooltip lists
every group the contact belongs to, the shown one included, and there is no
menu. A row with a single value has no Counter chip.

**Identified contact** — a contact the search by a call's number found. There
can be none, one or several; with several, the right panel shows them one at a
time. Being identified does not link the contact to the call.

**Contact search** — the agent's own look-up of contacts in the right panel while
the call is an **Active call**, or while the chat is accepted and has not ended,
by Name, Destination (phone or email) or Attribute
(`key=value`). Its result replaces the identified contacts or the chat's
**Contact candidates** for as long as it is
shown; clearing the search field gives them back, as there is no Cancel by design
(ADR-0035). It only shows contacts and links nothing,
even when it finds one; the agent links the one on screen with SELECT, whether
the search found one or several (BA): to the call as its **Linked contact**, to
the chat as its **Bound contact** (ADR-0042). That differs from **Identified
contacts**, where the only one is linked automatically. A search that finds nothing
shows "No results were found", whereas no identified contact at all shows the
Unknown contact card.

**Linked contact** — the contact a call is linked to (`call.setContact`), at
most one. The only identified contact is linked automatically, one of several
when the agent selects it, and a contact the agent creates during the call as
soon as it is saved. Once there is one, the panel shows it alone instead
of the identified contacts, whoever linked it (ADR-0013, ADR-0032).

**Contact candidate** — a CRM contact the backend identified for a chat's
client, verified (matched a value from the channel platform) or unverified
(matched a value the client typed). The backend binds the only verified one
itself; the agent binds any other with SELECT. A chat's **Bound contact** is
the one bound to its thread (`crm_contact_id`), at most one, the chat's
counterpart of a call's **Linked contact** (ADR-0042).

**Contact creation** — the agent adding a new CRM contact from the right panel
with CREATE, in a create form that replaces the panel's contact block
(US_07.06). It is offered on the Contacts page, while a call is an **Active
call**, and while a chat is accepted and has not ended. SAVE opens the new
contact's card. During a call, SAVE also makes the contact the call's **Linked
contact**; in a chat, it makes the contact the chat's **Bound contact**, and
the form starts with the chat client's name and phone (ADR-0042). CANCEL
creates nothing (ADR-0032). CREATE is offered even when the call or the chat
already has a contact, and the new contact then replaces it.

**Right panel** — the column beside the central area that shows the contact or
the communication behind what is open there: the row the agent picked in a
table, the call on the Call window, or the chat in the chat window (for now one
with a task only). The spec calls it "права панель" (ПП), the code calls it the
sidebar. Only the agent opens it; it closes when the agent closes it or moves to
another page or tab, and a change of filters or page number on the same page
leaves it open (ADR-0019).

**Unknown contact** — what the right panel shows when there is no CRM contact to
show. On a table page: the row has no linked contact (for a chat, no CRM contact
picked for its thread, or one the agent may not see), or the search by its
number finds none or the contacts are hidden. For a call: its number finds no
contact, or the automatic link or the number search fails; while the call is
active, the card offers CREATE (ADR-0020, ADR-0032). Not a member's or a
schema's name, which the panel never shows in a contact's place.

The same words stand in for a name nobody has wherever a task's counterpart is
named: a chat's top bar and Chat preview when the read thread has no **Client
name**, and a call's top bar and the Offer card when the call has no name.
There they say only that no name is known, not that no CRM contact exists.

**Hotkey** — an Alt key combination (Option on macOS) that acts on what is on
screen without the agent reaching for the mouse: it does what a button there
does, clears the chat's draft, or puts focus on a button of the processing form
or **Reporting** for Enter to press. It works whatever has focus, except
clearing the draft, which happens only in the draft's own field and otherwise
leaves the key to the browser. Enter, Shift+Enter and "/" are not hotkeys: they
belong to the field they are typed in (ADR-0033).

**Hotkey target** — the interaction a hotkey acts on, which the spec calls
"активна взаємодія". It is not an **Active call**: it can be a chat, an
**Offer**, or a call already on hold. For accepting, it is the Offer whose window
is open, otherwise the oldest Offer card. For the rest, it is the call in the
Call window, whatever the hotkey; the chat in the chat window, for ending and
transferring only; otherwise the live call, or the only call on hold (with
several on hold and none live, there is none). An Offer's window is
declined rather than ended. A hotkey whose target cannot do it at that moment
(a call already hung up, a closed chat) does nothing. Clearing the draft and
focusing a button of the processing form or Reporting act on the chat or form on
screen, not on an interaction, and have no Hotkey target.

## Conventions

### Test file naming

Unit tests (vitest) are `*.test.ts`, in a `__tests__/` folder next to the code
under test. End-to-end tests (Playwright) are `*.spec.ts` under `e2e/`, and
`*.live.spec.ts` for the ones that need a reachable instance.

The split is enforced by config rather than habit: `playwright.config.ts` picks
its projects with `testMatch: /(?<!\.live)\.spec\.ts$/` and
`/\.live\.spec\.ts$/`, so `.spec.ts` is Playwright's namespace. Vitest's default
include covers both suffixes and would silently adopt a `.spec.ts` placed under
`src/` — nothing fails, it just reads as a misplaced e2e.

`cc-workspaces` names its unit tests `*.spec.js`. Rename when porting from it.

What to test and how to word and check it:
[docs/how-to/unit-tests](docs/how-to/unit-tests/README.md).

### API modules do not use stores

A module under an `api/` folder only makes the request: whatever it needs from
a Pinia store (the user's id, holding the other calls) is done by its caller,
a store or a component, and passed in or done before the call. The socket
client's composable (`useWebSocketClient`) is not a store and is fine there.
For example, `callsHistoryApiModule` (US_19.01) takes `ownerId` as a parameter,
and the History and Missed table stores add it around `getList`.

### Commit messages

Conventional Commits, plus a link to the issue the work belongs to. The link
goes on its own line at the end of the body, above any trailers:

```
feat(chats): raise offers for incoming chats

<why, and what the reader could not infer from the diff>

[WS-19](https://webitel.atlassian.net/browse/WS-19)
```

Issues live in two projects: `WS` (Workspace 2.0) for this app's product work,
`WTEL` for everything else, including changes that originate here but land in
`webitel-ui-sdk`.

Nothing enforces this — git history predating the convention has no codes, and
most of it never will. The link is for the reader who arrives at a line via
`git blame` months later: the commit body says what and why, the issue says
what the product was asked for, and only one of those survives in Jira.
