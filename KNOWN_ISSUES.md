# Known issues

What is not right yet, and what it waits on. Each entry is blocked outside
this repo (design, the backend, the product owner, a library release);
shortcuts that are ours to fix are in [TECH_DEBT.md](TECH_DEBT.md). Every entry
has a marker at its place in the code:

```bash
git grep -n "KNOWN-ISSUE"
```

The marker reads `KNOWN-ISSUE(KI-<n>, <ticket>)`, or `KNOWN-ISSUE(KI-<n>)` when
no ticket is named. When an entry is resolved, remove it here and its markers
in the same change. Numbers are not reused.

An entry's first line says what it waits on, where it lives in the code, and
the ADR around it; the ADR states the decision, the entry what is still open.

## Offers and notifications

### KI-3: the `+N` count of further matched contacts is never shown

Backend, [WS-16] (AC_14.01.06, AC_06.01.07) · `Offer.types.ts` (`additionalContacts`) · [ADR-0001]\
Contact identification can match several contacts, and DES-727 shows the rest as
a `+N` chip. Nothing on the call or chat payload carries the count, so
`additionalContacts` stays absent and the card reads as exactly one match.
**Resolved when:** the backend sends the count, and both offer mappers fill it.

### KI-5: the accept timeout is assumed to follow the channel

Backend, [WS-32], [WS-19] · `toCallOfferContent.ts`, `toChatOfferContent.ts` (`acceptTimeoutSec`) · [ADR-0001]\
The card assumes `team_accept_timeout` on the distribute event carries the Call
accept timeout for a call and the Chat accept timeout for a chat. It has not
been checked against the admin settings. **Resolved when:** a live check on
queues with different call and chat timeouts confirms it.

### KI-6: Accept on a call opens the Call window, against AC_14.01.02

Product, [WS-32], [WS-87] · `calls.ts` (`acceptOffer`) · [ADR-0001]\
AC_14.01.02 says the agent stays where they are after accepting a call, as
AC_06.01.02 says for chats. The code follows WS-87: it opens the Call window and
keeps a return target. **Resolved when:** the product rules which holds, and the
code or the AC follows.

### KI-66: the chat Accept rule cites two AC numbers

Product, [WS-19] · `chats.ts` (`acceptOffer`) · [ADR-0001]\
ADR-0001 and the code cite AC_06.01.04 for Accept on a chat leaving the agent
where they are, and for a click on the card body opening the chat. KI-6 cites
AC_06.01.02 for the same Accept rule. The spec is not in the repo, so which
number is right is not checked. **Resolved when:** the BA confirms the numbers,
and the ADR, the code and KI-6 cite them.

### KI-70: the offer card labels the accept countdown "Wait time"

Product, [WS-224] (AC_14.01.01, AC_14.01.04, AC_06.01.05) · `offer-time-to-accept.vue` (the label) · [ADR-0001]\
DES-727 and AC_14.01.01 say "Waiting time"; AC_14.01.04 (calls) and AC_06.01.05
(chats) say "Time to accept". The card shows the app's one wording, "Wait time"
([ADR-0030]), while its value counts down the agent's accept timeout, not the
client's wait. **Resolved when:** the BA settles one label, and the spec, the
design and the locales agree.

### KI-7: every variable reaches the offer card

Product, [WS-66] (US_06.02) · `toChatOfferContent.ts`, `toCallOfferContent.ts` (variables) · [ADR-0001]\
Flow cannot yet pick which variables reach a chat's card, so a chat shows every
task variable. A call shows every payload variable, and there is no call-side
story at all. **Resolved when:** US_06.02 lands, with a call-side counterpart.

### KI-8: a chat offer card often has no name

Backend (contact identification for chats), [WS-35] · `toChatOfferContent.ts` (`resolveName`) · [ADR-0001]\
Only `thread.subject` and `member_name` are available. Chats have no contact
identification, so the card often shows "Unknown contact". **Resolved when**
chat contact identification lands and the mapper reads it.

### KI-76: a chat offer can show the client's messenger id

The offer card story, [WS-19], [WS-35] · `toChatOfferContent.ts` (`resolveName`, `resolveIdentifier`) · [ADR-0001]\
The line under the name, repeated in the OS notification, is
`communication.destination`. In the backend's example event (a portal chat,
[WS-35]) it is the client's id (`sub`), not a username, and `member_name` is the
same id, so with no `thread.subject` the id stands as the name too. A Telegram
event has not been seen, nor its card on a live instance; the same field gave
the chat top bar a Telegram id. In [WS-35] product settled on the client's
messenger `name` for the Username. **Resolved when:** the card and the
notification take the client's name from the thread's members, and never the id.

### KI-9: webitel-sdk does not type a thread preview's `channel`

Library `webitel-sdk` · `toChatOfferContent.ts` (`ThreadPreviewWithChannel` and its cast) · [ADR-0001]\
The call-center payload carries the thread's channel, but `RawThreadPreview`
omits it, so the mapper declares its own type and casts. **Resolved when:** the
SDK declares `channel`, and the local type and cast go.

### KI-10: offers and toasts share a corner that only this app defines

Library `@webitel/ui-sdk`, [WTEL-10464] · `the-notifications-layer.vue` · [ADR-0001]\
Ui-sdk has no primitive that stacks offers with toasts, so the layer is
app-local and forces PrimeVue Toast to `position: static`. **Resolved when**
ui-sdk ships the primitive and the layer uses it.

### KI-11: the agent status duration is counted by the app

Library `webitel-sdk` · `agent-status-select.vue` (the duration clock) · [ADR-0003]\
`Agent.stateDuration` is a getter that never triggers a render, so the select
runs its own clock from `lastStatusChange`. **Resolved when:** the SDK exposes a
reactive duration. Low priority.

## Processing and Reporting

### KI-12: whether `cc_reporting` releases the task at once is unknown

Backend, [WS-205] · `reporting.ts` (`task.reporting`) · [ADR-0039]\
The window copes with both outcomes (it closes when the task is released,
otherwise it offers Edit), but which one the backend means is not confirmed.
**Resolved when:** the backend confirms it.

### KI-13: webitel-sdk names the Reporting field `next_distribute_at`

Library `webitel-sdk`, [WS-205] ([WTEL-8323] for the naive UTC time) · `Reporting.types.ts`, `reporting.ts` (the `as Reporting` cast) · [ADR-0039]\
The backend reads `nextDistributeAt` (checked live). The SDK type is wrong, so
the request has a type of its own and is cast. **Resolved when:** the SDK type is
fixed and the cast goes.

### KI-14: a chat from a queue without a form gets no Reporting

Product, [WS-205] · `the-chat-window.vue` (the Post-processing tab's condition) · [ADR-0039]\
The chat window offers Post-processing only for a processing form. A chat from a
queue with post-processing and no form shows no tab, and its task is released at
the deadline. The Reporting store and component already take any `Task`.
**Resolved when:** product scopes Reporting for chats, and the chat window shows
it under the rule calls use.

### KI-70: PrimeVue is held at 4.5.4, so its fixes do not arrive

PrimeVue / ui-sdk release, [WS-243] · `package.json` (`overrides`), `processing-form-datetimepicker.vue` · [ADR-0043]\
**Updating PrimeVue to 4.5.5 breaks the date picker:** a date with a time typed
by hand goes back to the old value on blur. The pin also holds back security
fixes, and nothing announces them. When one is needed, follow "Changing the
version" in [ADR-0043]. The pin covers this app only: `cc-workspaces` is on
4.5.4 by its lock file alone. **Resolved when:** a 4.x release has the parser
fixed, or ui-sdk works around it, and the override is removed.

## Chats

### KI-65: Active chats sort and search by a name the row may not show

Backend, [WS-44] · The Active chats `headers.ts` (Name), `activeChatsApiModule.ts` (the threads search) · [ADR-0040]\
A row with a CRM contact shows the contact's name, which the app loads from CRM
after the threads search. The search sorts by Name and matches the query against
the client's messenger name, so the order and the matches do not follow the
column for those rows. The IM backend declines to carry CRM names in the thread.
**Resolved when:** the threads search can sort and search by the CRM name.

### KI-68: an empty unread answer keeps the unread filter hidden

Product, [WS-218] · `chat-previews.ts` (`hasUnreadData`) · [ADR-0038]\
The unread filter and the green tab indicator show only once the read has
returned a count for at least one listed chat. An answer that returns none of
them leaves both hidden, as if nothing had been read. `chat-list.spec.ts` pins
it. **Resolved when:** the team decides whether such an answer means "nothing
is unread", and the code or the e2e follows.

### KI-69: the Active chats Name falls back in another order than AC_02.06.02

Product, [WS-44] · `activeChatsApiModule.ts` (the row's name) · [ADR-0040]\
AC_02.06.02 reads the contact, then the username, then the phone. A row without
a CRM contact shows the client's messenger name before the username. **Resolved
when:** the BA confirms the order, and the code or the AC follows.

### KI-2: a read chat is read again after a reload, and the server answers 500

**Bug** · Backend, [WS-218] (comment 813623) · `chat-session.ts` (`load`) · [ADR-0037]\
`GET /v1/threads/{id}` answers without `read_states`, so the timeline does not
know the agent already read the newest message and sends the read again. The
server refuses a read of what is already read with 500 "already read up to this
message". `handleSeen` swallows the error, so nothing shows; the request still
fails. **Resolved when:** the backend returns `read_states` on the thread (or
names the `fields` value that does) and answers a repeated read with 2xx. A
front-end workaround (reading the positions from `fetchThreads({ ids })`) was
rejected in review of #370.

### KI-17: the chat list does not page on scroll, though AC_02.01.02 asks for it

Product, [WS-55] · `chat-active.ts` · [ADR-0011]\
The task feed arrives whole, so paging would only hide chats; ADR-0011 rules it
out. The spec still asks for it. **Resolved when:** product drops AC_02.01.02 for
the left panel, or the call-center feed becomes paged.

### KI-18: a chat without a task has no right panel

Product, design · `useSidebarContent.ts` (the chat window's resolver), `the-chat-window.vue` (the toggle) · [ADR-0019], [ADR-0036]\
The chat window's panel is built from its task, so a Closed chat and an internal
chat get no panel and no toggle. **Resolved when:** a panel is specified for
chats without a task, and built.

## Closed chats

### KI-19: Closed chats have no Started, Ended, Duration or Message, and Duration does not sort

Backend, [WS-45], [WS-96] · `closedChatsApiModule.ts` (`ClosedChatRow`, `SORTABLE_FIELDS`) · [ADR-0010]\
`/threads/left` returns neither the agent's membership period nor its last
message. The columns stay empty rather than approximated from `created_at` or
`last_msg`, and only source and queue sort. **Resolved when:** the endpoint
returns each membership's start, end and last message, and sorts by them.

### KI-20: the Closed tab has no search

Backend, [WS-96] · `the-chats-page.vue` (the Closed tab), `closedChatsApiModule.ts` · [ADR-0010]\
`ThreadManagement.SearchLeft` takes no search text, so the tab has no search
field. **Resolved when:** SearchLeft accepts a query (`q`).

### KI-22: a Closed chat's Post-processing tab is always disabled

Backend, [WS-100], [WS-96] · `the-chat-window.vue` (the Closed chat's tabs) · [ADR-0010]\
The backend does not return the forms submitted on a left thread. **Resolved
when** it returns them, and the tab shows them read-only.

### KI-25: a Closed chat shows only the agent's own periods, with no mark between them

Backend, design, [WS-45] · `the-closed-chat-thread.vue` · [ADR-0010]\
`left_threads/messages` returns only the caller's closed periods, so client
messages written between or after them are missing, and the thread does not mark
where one period ends. **Resolved when:** product settles the scope, and design
draws a period separator.

### KI-26: a Closed chat cannot be reopened

Backend (AC_04.01.06) · `closed-chat-top-bar.vue` · [ADR-0010]\
The chat backend cannot bring a closed chat back so that the client's reply
reaches the agent again, so the bar has no Reopen. **Resolved when:** the backend
supports reopening, and the bar gets the action.

## Chat transfer

ADR-0034 stays Proposed until KI-27 to KI-30 are answered.

### KI-27: the `AddMember` body for a bot is not confirmed (WS-48 A2)

Backend, [WS-48] · `chat-transfers.ts` (the bot transfer) · [ADR-0034]\
The `role` and `iss` sent for a bot are assumed, as is whether the agent leaves
the thread afterwards. **Resolved when:** the backend confirms the body.

### KI-28: the role and `sub` of an agent transfer are not confirmed (WS-48 A3)

Backend, [WS-48] · `chat-transfers.ts` (the agent transfer) · [ADR-0034]\
`ThreadManagement_Transfer` is sent `ROLE_MEMBER`, and the user id (not the
agent id) as `sub`; neither is confirmed. **Resolved when:** the backend confirms
both.

### KI-29: where a bot's description lives is not confirmed (WS-48 A4)

Backend, [WS-48] · `toTransferBotRows.ts` · [ADR-0034]\
It is read from `metadata.description`, as the IM contact has no such field.
**Resolved when:** the backend names the field.

### KI-30: the chat's agents list is the call's (WS-48 A5)

Product, [WS-48] · `chat-transfer-popup.vue` (the Agents tab) · [ADR-0034]\
The popup reuses the call transfer's list, which is not filtered by the chat
channel and shows no channel states (see KI-50). **Resolved when:** the BA
confirms the list, and whether it needs channel states.

### KI-31: the app ends the agent's task after a transfer

Backend, [WS-47], [WS-48] · `chat-transfers.ts` (`endTransferredChat`) · [ADR-0034]\
Neither `transfer` nor `addMember` ends the call-center task, so the app calls
`endChat` after them. If that end fails after a transfer that went through, the
agent only gets a notification. **Resolved when:** the backend ends the task on
transfer, or confirms the app should.

## Chat info panel

### KI-32: the From line's order is not the spec's

Product · `toChatInfoPanelContent.ts` (From) · [ADR-0036]\
From reads phone, then a readable username, then the messenger name. The spec
says username, then phone, then nothing. The team agreed the order, the BA has
not confirmed it, and the messenger name is not unique. **Resolved when:** the BA
confirms or changes the order.

### KI-33: a Facebook gateway can show its page id as the address

Backend (data) · `toChatInfoPanelContent.ts` (Channel) · [ADR-0036]\
A gateway whose stored address is still the page id shows it on the Channel line
until it is saved again. **Resolved when:** the backend migrates or re-saves
those gateways.

### KI-34: Channel, From and the Client name are absent until the thread is read

Backend · `toChatInfoPanelContent.ts`, `chat-top-bar.vue`, `chat-previews.ts` · [ADR-0036]\
The thread preview pushed with the task names its channel and the channel's
type but not its address, and its members carry no contact username or phone.
The info panel and the top bar wait for the chat session to read the thread; a
Chat preview waits for the read of the listed chats. Until then the panel shows
no Channel or From, and a loader covers the client in the top bar and the
preview. **Resolved when:** the preview carries them, or product accepts the gap.

### KI-35: the chat icon box borrows the inbound call's colour token

Design, library `@webitel/styleguide` · `communication-info-header.vue` · [ADR-0036]\
The styleguide has no token for a chat's icon background. **Resolved when:** the
styleguide adds one and the header uses it.

## Contacts

### KI-36: an IM-stack messenger shows as a bare gateway icon

Backend · `toContactCommunication.ts` (`toMessagingItem`) · [ADR-0012]\
An `imContactId` record has no `user`, and nothing else on it (`externalId`,
`app.name`) names the client. **Resolved when:** the backend returns a name for
IM-stack contacts.

### KI-37: a messenger's `user.name` holds the name and the username together

Backend · `toContactCommunication.ts` (`toMessagingItem`) · [ADR-0012]\
The backend returns "Name Surname username" in one string with no separate
username, and there is no rule to split it, so it is shown as it comes.
**Resolved when:** the backend returns the name and the username apart.

### KI-38: an empty Communication tab shows an empty list

Design · `contact-card-communication.vue` (the tab lists) · [ADR-0012]\
There is no empty state in the design, as for the card's Info fields. **Resolved
when** design gives the tabs an empty state.

### KI-39: adding a phone or email checks no rights

Product · `contact-card-communication.vue` (`isAddButtonHidden`) · [ADR-0012]\
The spec sets no rights, so an agent who cannot edit the contact fills the form
and learns it from the save error. CRM checks the contact's `w` mode and the
create permission. **Resolved when:** the BA specifies the rule, and the add
button follows it.

### KI-40: a malformed email shows the raw `invalid_format`

Library `@webitel/ui-sdk` (`customZodErrorsHandler` has no `invalid_format` case) · `contact-card-communication-add-form.vue`, `contact-create-form.vue` (`useRegleSchema`) · [ADR-0012]\
Ui-sdk returns the issue code for an issue it does not handle. CRM shows the
same raw code. **Resolved when:** ui-sdk translates `invalid_format`.

### KI-67: the add form outlives the call or chat, the create form closes

Product, [WS-195] · `contact-card-communication.vue` (`canAddCommunication`), `useContactCreationForm.ts` · [ADR-0012], [ADR-0032]\
When the call or the chat ends, an add form left open on the contact card stays
and can still save, while a create form left open is closed. Nothing in the spec
says which is right. **Resolved when:** the BA rules one behaviour for both, or
confirms the difference.

### KI-41: a contact cannot be linked in post-processing

Product · `the-call-panel.vue` (`isCallActive`) · [ADR-0013]\
SELECT, CREATE, search and add follow one condition, Active or Hold, as in
cc-workspaces. The spec does not say whether post-processing allows it.
**Resolved when:** the spec says.

### KI-42: a failed link shows the agent no error

Library `webitel-sdk` · `useCallContact.ts` (`selectContact`), `identifyCallContact.ts` (the automatic link) · [ADR-0013], [ADR-0020]\
`setContact` rejects with a bare `{ id, detail }`, with no message and nothing
on the socket's `error` event, so the app only logs it. A failed automatic link
looks like "nothing found": no error message is shown, and the panel shows the
Unknown contact with CREATE ([ADR-0020]). **Resolved when:** the SDK rejects
with a displayable error, or design and product ask for a notification.

### KI-43: the only match is linked while the call still rings

Product · `identifyCallContact.ts` (the automatic link) · [ADR-0020]\
The automatic link has no call-state condition, while SELECT and CREATE wait for
Active or Hold, so a ringing Offer opened in its Call window gets linked.
**Resolved when:** product confirms it, or restricts it to an accepted call.

### KI-44: CREATE shows beside a linked contact

Product · `the-call-panel.vue` (CREATE's condition) · [ADR-0020], [ADR-0032]\
CREATE shows whenever the call is accepted, beside a linked contact
(AC_07.05.15) and beside an unavailable one too. Whether it belongs there is
open in the spec. **Resolved when:** the spec answers.

### KI-45: an unavailable linked contact leaves the panel blank

Design · `contact-identification.vue` (`LinkedContactUnavailable`) · [ADR-0020]\
When the linked contact fails to load, only the api-services notification
explains the blank place; the design has no state for it. **Resolved when**
design gives one.

### KI-46: a created contact is not sent to the post-processing flow

Backend, library `webitel-sdk`, [WTEL-10527], [WTEL-10724] · `useCallContact.ts` (`selectContact`, the link SELECT and CREATE share) · [ADR-0032]\
The backend wants a `cc_component_action` with `variables: { contact_id }` while
post-processing is open, and `task.componentAction` needs an open form. Which
component and action is unknown; the form usually arrives after the link; and a
call without a task has no attempt. **Resolved when:** WTEL-10724 settles the
contract.

### KI-47: the labels lookup offers only labels already in use

Backend · `contact-create-form.vue` (labels, `allow-custom-values`) · [ADR-0032]\
`GET /contacts/labels` lists only labels some contact has, so a fresh tenant
offers none, and typed values are allowed instead. **Resolved when:** the backend
lists all labels.

### KI-48: creating a contact sends an empty `etag`

Library `@webitel/api-services` (generated models) · `toNewContactInput.ts` · [ADR-0032]\
The generated input types require `etag` on create, so timezones and managers
carry an empty one only to satisfy them. **Resolved when:** the generated types
make `etag` optional on create.

## Calls and call transfer

### KI-49: a transfer list shows the last answer to arrive, not the latest

Library `@webitel/ui-datalist`, [WS-95] · `transfer-popup.vue`, `transfer-agents-table.vue`, `transfer-queues-table.vue`, `chat-transfer-popup.vue` (the search) · [ADR-0016], [ADR-0027]\
`createTableStore` does not drop stale answers. The debounced search makes it
rare, but a slow answer to an older query can replace a newer list. **Resolved
when** ui-datalist applies only the answer to the latest request.

### KI-50: the transfer list shows no agent channel states

Design, product, [WS-95] (AC_13.07.04) · `getTransferAgentStatus.ts` · [ADR-0016]\
How Busy, Offering, Waiting and the other channel states map onto the status
indicator is not settled, so a status the map does not know is left absent.
**Resolved when:** design and the BA define the mapping.

### KI-51: the agent status label is drawn beside `wt-badge`

Library `@webitel/ui-sdk`, [WS-95] · `transfer-agents-table.vue` (the status cell) · [ADR-0016]\
`wt-badge` cannot show a text, so the label is rendered next to it by hand.
**Resolved when:** `wt-badge` takes a label and the hand-drawn text goes.

### KI-52: Consult to an unavailable agent fails without a word

**Bug** · Product, [WS-95] · `callTransfers.ts` (the Consult to an agent) · [ADR-0017]\
The backend connects an agent in DnD or Offline and drops the leg about 140 ms
later, and `processTransferAgent` resolves. No `transferFailed` is raised and
the original stays on hold. Such a leg cannot be told from a real short call by
its fields. **Resolved when:** product chooses between blocking Consult to an
unavailable agent and a message that resumes the original.

### KI-53: a consult cannot be cancelled

Product, [WS-95] · `task-dock-call-lane.vue` (the bridge modal) · [ADR-0017]\
The spec has no "cancel consult". The bridge modal's Cancel only closes it; the
agent hangs up the consult and resumes the original by hand. **Resolved when**
the spec defines a cancel, or confirms Hangup is enough.

### KI-54: a bridge is not checked on a live call

Product (a BA check against cc-workspaces), backend, [WS-95] · `calls.ts` (`bridgeCalls`), `task-dock-call-lane.vue` (the bridge icon) · [ADR-0018]\
Whether `bridgeTo` needs one call held, and what a bridge from the live call
does end to end, is not seen live; a bridge from the held original ended the
call. CONTEXT's note that a queue call goes on to Post-processing after a bridge
is not seen live either. **Resolved when:** a live bridge confirms the behaviour;
if a hold is needed, `bridgeCalls` takes it.

### KI-55: a Consult to a queue is not checked on a live call

Backend (live check), [WS-95] · `callTransfers.ts` (the Consult to a queue) · [ADR-0017]\
The live check behind the derived Consult call (`parent_id` on the ringing leg)
was a consult to an agent. A consult to a queue relies on the same derivation,
and nobody has seen it. **Resolved when:** a consult to a queue on a live
instance shows its Consult call.

### KI-56: History and Missed do not sort by Name

Backend, [WS-29], [WS-33], [WS-188] · The History and Missed `headers.ts` · [ADR-0022]\
No field orders rows the way the column reads (contact name, else party name,
else number, by direction). `destination` is the dialled number, so sorting by
it gives the wrong order. **Resolved when:** the backend exposes a sortable field
that matches the column.

### KI-57: the transfer popup lists disabled queues

Library `@webitel/api-services`, [WS-95] · `transferQueuesApiModule.ts` ·
[ADR-0027]\
The generated `searchQueue` params have `enabled`, but the `QueuesAPI.getList`
wrapper does not forward it, so the module cannot ask for enabled queues only.
**Resolved when:** the wrapper in api-services passes `enabled` on (a WTEL
issue), and the module sets it.

### KI-58: a handed-over call is seen on one kind of call only

Backend, product, [WS-95], [WTEL-8983] · `canTransferCall.ts` · [ADR-0025]\
The hangup marking was seen on one queue call with a task and `reporting:
"true"`. What happens to a processing form after a blind transfer is unknown,
and so is how the ~10 s before the call leaves the list relates to the
post-processing deadline. **Resolved when:** it is checked on a call with a form
and on other kinds of call.

### KI-59: an intercepted call relies on the platform's `autoAnswer`

Backend, [WS-39] · `self-assigned-calls-table.vue` (the intercept) · [ADR-0015]\
The app does not answer the call, and `manual_distribution` suppresses the
Offer. Without `autoAnswer` the call rings with no card and no way to answer it
from the app. **Resolved when:** the backend guarantees `autoAnswer`, or the app
answers as a fallback.

### KI-60: the Offline list and its tab indicator go stale

Backend, [WS-34], [WS-127] · `offline-calls-table.vue`, `offline-members-total.ts`, `useOfflineMembersTotalRefresh.ts` · [ADR-0021]\
Nothing pushes changes to offline members, so the list is read only on open,
scroll, sort or search, and after the agent calls a member. A member another
agent called stays listed. The Offline tab's count is read only when the Calls
section opens, when the agent session changes, when the agent moves to the
Offline tab, and after the agent calls a member, so a member added or called
elsewhere changes it only then. Polling was
rejected. **Resolved when:** the socket pushes changes to offline members.

### KI-79: whether the Offline tab's count is capped is not known

Backend, [WS-127] · `getOfflineMembersTotal.ts` · [ADR-0021]\
The count is the backend's `total` for `cc_fetch_offline_members`. WAIP-158
lets a list that grows without bound cap `total` (shown as "10000+"), and the
offline members are such a list, but nothing says whether this one is capped
or at what value. The indicator shows the number as it comes. **Resolved
when:** the backend says whether `total` is exact; if it is capped, the
indicator shows the cap with a "+".

### KI-73: without a web phone, the agent's own answer counts as the callee's

Backend, product, [WS-155] · `getOutboundCallStatus.ts` · [ADR-0026]\
The platform calls the agent's device first, and `active` comes when that device
answers. The card closes and the call shows as active while the callee still
rings. No event tells that the callee answered. The BA agreed on 2026-12-31 that the
call dock expands at that moment; the call shown as active is still open.
**Resolved when:** the BA accepts that too, or the backend sends such an event.

### KI-74: a dial open when the socket closes blocks dialling until a reload

Library `webitel-sdk`, [WS-155] · `calls.ts` (`call`) · [ADR-0026]\
The SDK neither rejects nor times out a request whose socket closed. If that is
the dial itself (without a web phone) or the hold of another call before it (with
one too), `isOutboundCallRequestPending` stays `true` and every new dial is
ignored. **Resolved when:** the SDK rejects open requests on close.

### KI-75: the socket id on a call placed without a web phone is not checked live

Backend, [WS-155] · `linkAttemptsToCalls.ts` · [ADR-0026]\
Without a web phone an attempt finds its call by the `sock_id` of the `ringing`
event (`freeswitch-mod-grpc` #28). On a backend that does not send it, the card
stays in Dialing until the agent's device answers, and Hangup before that closes
the card while the device keeps ringing. **Resolved when:** the backend is
released and a live dial without a web phone shows Ringing at once.

## Layout

### KI-71: a layout is padded 2px where the mockup draws 4px

Design, library `@webitel/ui-sdk`, [WS-225] · `the-agent-workspace.vue` (the shell's `wt-layout`) · [ADR-0045]\
The workspace's layouts use `wt-layout`'s Compact density, which pads 2px with
a 2px gap (`--spacing-3xs`). The chats mockup (New-WorkSpace, node 5753:46248)
and the app's `--wt-ws-layout-sizes-root-*` tokens draw 4px. The layout's
spacing is the library's, so the app does not override it. **Resolved when:**
design and ui-sdk agree on one value: ui-sdk's Compact becomes 4px, or the
mockup and the `ws-layout` tokens move to 2px.

## Typography and locale

### KI-61: Work Sans and the Figma sizes are a local override

Library `@webitel/styleguide`, [WS-82] · `typography.css` (header and the `wt-typography` layer), `fonts.css` · [ADR-0024], [ADR-0031]\
The styleguide has no Work Sans and no new Figma tokens, so the app defines
`ws-typo-*` and changes the font of the styleguide's `typo-*`. Its PrimeVue
typography tokens and `WtTypography` keep the old values, so ui-sdk components
that read them keep the old sizes. **Resolved when:** the styleguide ships the
tokens; then the override goes and `ws-typo-*` take the styleguide's names.

### KI-62: the tooltip, popover content and chip render in Montserrat

Library `@webitel/ui-sdk`, [WS-210] · `typography.css` (the `body` rule) · [ADR-0031]\
Ui-sdk sets Montserrat on `.p-tooltip-text`, `.p-popover-content` and `.p-chip`
in unlayered rules that `wt-typography` cannot override, and the app adds no
unlayered override of its own. **Resolved when:** a ui-sdk with WS-210 is
released and bumped here.

### KI-63: Ukrainian text mixes Work Sans and Montserrat

Design · `typography.css` (the font stack) · [ADR-0024], [ADR-0031]\
Work Sans has no Cyrillic, so the browser falls back to Montserrat glyph by
glyph. **Resolved when:** design settles a font with Cyrillic.

### KI-64: the iFrame tab has two locale keys with different wording

Product, design · `locale-duplicates.test.ts` (the allow-list) · [ADR-0030]\
"iFrame" in the Call window and "Iframe" in the chat window are allow-listed:
the tab is not built and may be renamed. **Resolved when:** the tab is built with
one wording, and the allow-list entries go.

[ADR-0001]: docs/adr/0001-incoming-interaction-offers.md
[ADR-0003]: docs/adr/0003-agent-status-transport.md
[ADR-0010]: docs/adr/0010-closed-chats-are-left-threads.md
[ADR-0011]: docs/adr/0011-chat-list-stays-the-task-feed.md
[ADR-0012]: docs/adr/0012-contact-card-communication.md
[ADR-0013]: docs/adr/0013-selecting-an-identified-contact.md
[ADR-0015]: docs/adr/0015-self-assigned-calls-are-intercepted.md
[ADR-0016]: docs/adr/0016-transfer-agents-list.md
[ADR-0017]: docs/adr/0017-consult-call-is-derived.md
[ADR-0018]: docs/adr/0018-bridge-is-offered-from-the-live-call.md
[ADR-0019]: docs/adr/0019-right-panel-follows-the-route.md
[ADR-0020]: docs/adr/0020-call-contact-identification.md
[ADR-0021]: docs/adr/0021-calls-tabs-over-socket-lists.md
[ADR-0022]: docs/adr/0022-call-history-and-missed.md
[ADR-0024]: docs/adr/0024-work-sans-typography-override.md
[ADR-0025]: docs/adr/0025-handed-over-call-is-a-hung-up-call.md
[ADR-0026]: docs/adr/0026-outbound-attempt-names-its-call.md
[ADR-0027]: docs/adr/0027-transfer-queues-list.md
[ADR-0030]: docs/adr/0030-one-locale-key-per-meaning.md
[ADR-0031]: docs/adr/0031-app-typography-classes-are-ws-typo.md
[ADR-0032]: docs/adr/0032-creating-a-contact-from-the-right-panel.md
[ADR-0034]: docs/adr/0034-chat-transfer.md
[ADR-0036]: docs/adr/0036-chat-info-panel.md
[ADR-0037]: docs/adr/0037-chat-session-is-the-sdk-thread-timeline.md
[ADR-0038]: docs/adr/0038-chat-list-rows-from-sdk-thread-previews.md
[ADR-0039]: docs/adr/0039-reporting-for-calls.md
[ADR-0040]: docs/adr/0040-active-chats-name-from-the-crm-contact.md
[ADR-0043]: docs/adr/0043-primevue-is-pinned-to-4-5-4.md
[ADR-0045]: docs/adr/0045-layouts-belong-to-the-shell.md

[WS-16]: https://webitel.atlassian.net/browse/WS-16
[WS-19]: https://webitel.atlassian.net/browse/WS-19
[WS-29]: https://webitel.atlassian.net/browse/WS-29
[WS-32]: https://webitel.atlassian.net/browse/WS-32
[WS-33]: https://webitel.atlassian.net/browse/WS-33
[WS-34]: https://webitel.atlassian.net/browse/WS-34
[WS-35]: https://webitel.atlassian.net/browse/WS-35
[WS-39]: https://webitel.atlassian.net/browse/WS-39
[WS-44]: https://webitel.atlassian.net/browse/WS-44
[WS-45]: https://webitel.atlassian.net/browse/WS-45
[WS-47]: https://webitel.atlassian.net/browse/WS-47
[WS-48]: https://webitel.atlassian.net/browse/WS-48
[WS-55]: https://webitel.atlassian.net/browse/WS-55
[WS-66]: https://webitel.atlassian.net/browse/WS-66
[WS-82]: https://webitel.atlassian.net/browse/WS-82
[WS-87]: https://webitel.atlassian.net/browse/WS-87
[WS-95]: https://webitel.atlassian.net/browse/WS-95
[WS-96]: https://webitel.atlassian.net/browse/WS-96
[WS-100]: https://webitel.atlassian.net/browse/WS-100
[WS-127]: https://webitel.atlassian.net/browse/WS-127
[WS-155]: https://webitel.atlassian.net/browse/WS-155
[WS-188]: https://webitel.atlassian.net/browse/WS-188
[WS-195]: https://webitel.atlassian.net/browse/WS-195
[WS-205]: https://webitel.atlassian.net/browse/WS-205
[WS-210]: https://webitel.atlassian.net/browse/WS-210
[WS-218]: https://webitel.atlassian.net/browse/WS-218
[WS-224]: https://webitel.atlassian.net/browse/WS-224
[WS-225]: https://webitel.atlassian.net/browse/WS-225
[WS-243]: https://webitel.atlassian.net/browse/WS-243
[WTEL-8323]: https://webitel.atlassian.net/browse/WTEL-8323
[WTEL-8983]: https://webitel.atlassian.net/browse/WTEL-8983
[WTEL-10464]: https://webitel.atlassian.net/browse/WTEL-10464
[WTEL-10527]: https://webitel.atlassian.net/browse/WTEL-10527
[WTEL-10724]: https://webitel.atlassian.net/browse/WTEL-10724
