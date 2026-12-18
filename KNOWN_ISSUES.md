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

Each entry names the ADR it comes from, where there is one. The ADR states the
decision; the entry states what is still open around it.

## Offers and notifications

### KI-3: the `+N` count of further matched contacts is never shown

- **Kind:** limitation
- **Blocked on:** backend, [WS-16](https://webitel.atlassian.net/browse/WS-16) (AC_14.01.06, AC_06.01.07)
- **Where:** `Offer.types.ts` (`additionalContacts`)
- **Why:** contact identification can match several contacts, and DES-727 shows the rest as a `+N` chip. Nothing on the call or chat payload carries the count, so `additionalContacts` stays absent and the card reads as exactly one match.
- **Resolved when:** the backend sends the count, and both offer mappers fill it.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-4: a chat offer's Channel line is not checked on a live instance

- **Kind:** limitation
- **Blocked on:** backend, [WS-35](https://webitel.atlassian.net/browse/WS-35)
- **Where:** `toChatOfferContent.ts` (`resolveSource`)
- **Why:** the gateway is read from `distribute.communication.thread.channel.name`. Nobody has seen that field on a live instance; if it does not arrive, the Channel line stays hidden.
- **Resolved when:** it is seen on a live chat offer, or the backend adds it.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-5: the accept timeout is assumed to follow the channel

- **Kind:** limitation
- **Blocked on:** backend, [WS-32](https://webitel.atlassian.net/browse/WS-32), [WS-19](https://webitel.atlassian.net/browse/WS-19)
- **Where:** `toCallOfferContent.ts`, `toChatOfferContent.ts` (`acceptTimeoutSec`)
- **Why:** the card assumes `team_accept_timeout` on the distribute event carries the Call accept timeout for a call and the Chat accept timeout for a chat. It has not been checked against the admin settings.
- **Resolved when:** a live check on queues with different call and chat timeouts confirms it.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-6: Accept on a call opens the Call window, against AC_14.01.02

- **Kind:** limitation
- **Blocked on:** product, [WS-32](https://webitel.atlassian.net/browse/WS-32), [WS-87](https://webitel.atlassian.net/browse/WS-87)
- **Where:** `calls.ts` (`acceptOffer`)
- **Why:** AC_14.01.02 says the agent stays where they are after accepting a call, as AC_06.01.02 says for chats. The code follows WS-87: it opens the Call window and keeps a return target.
- **Resolved when:** the product rules which holds, and the code or the AC follows.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-7: every variable reaches the offer card

- **Kind:** limitation
- **Blocked on:** product, [WS-66](https://webitel.atlassian.net/browse/WS-66) (US_06.02)
- **Where:** `toChatOfferContent.ts`, `toCallOfferContent.ts` (variables)
- **Why:** Flow cannot yet pick which variables reach a chat's card, so a chat shows every task variable. A call shows every payload variable, and there is no call-side story at all.
- **Resolved when:** US_06.02 lands, with a call-side counterpart.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-8: a chat offer card often has no name

- **Kind:** limitation
- **Blocked on:** backend (contact identification for chats), [WS-35](https://webitel.atlassian.net/browse/WS-35)
- **Where:** `toChatOfferContent.ts` (`resolveName`)
- **Why:** only `thread.subject` and `member_name` are available. Chats have no contact identification, so the card often shows "Unknown contact".
- **Resolved when:** chat contact identification lands and the mapper reads it.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-9: webitel-sdk does not type a thread preview's `channel`

- **Kind:** limitation
- **Blocked on:** library `webitel-sdk`
- **Where:** `toChatOfferContent.ts` (`ThreadPreviewWithChannel` and its cast)
- **Why:** the call-center payload carries the thread's channel, but `RawThreadPreview` omits it, so the mapper declares its own type and casts.
- **Resolved when:** the SDK declares `channel`, and the local type and cast go.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-10: offers and toasts share a corner that only this app defines

- **Kind:** limitation
- **Blocked on:** library `@webitel/ui-sdk`, [WTEL-10464](https://webitel.atlassian.net/browse/WTEL-10464)
- **Where:** `the-notifications-layer.vue`
- **Why:** ui-sdk has no primitive that stacks offers with toasts, so the layer is app-local and forces PrimeVue Toast to `position: static`.
- **Resolved when:** ui-sdk ships the primitive and the layer uses it.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### KI-11: the agent status duration is counted by the app

- **Kind:** limitation
- **Blocked on:** library `webitel-sdk`
- **Where:** `agent-status-select.vue` (the duration clock)
- **Why:** `Agent.stateDuration` is a getter that never triggers a render, so the select runs its own clock from `lastStatusChange`.
- **Resolved when:** the SDK exposes a reactive duration. Low priority.
- **ADR:** [0003](docs/adr/0003-agent-status-transport.md)

## Processing and Reporting

### KI-12: whether `cc_reporting` releases the task at once is unknown

- **Kind:** limitation
- **Blocked on:** backend, [WS-205](https://webitel.atlassian.net/browse/WS-205)
- **Where:** `reporting.ts` (`task.reporting`)
- **Why:** the window copes with both outcomes (it closes when the task is released, otherwise it offers Edit), but which one the backend means is not confirmed.
- **Resolved when:** the backend confirms it.
- **ADR:** [0039](docs/adr/0039-reporting-for-calls.md)

### KI-13: webitel-sdk names the Reporting field `next_distribute_at`

- **Kind:** limitation
- **Blocked on:** library `webitel-sdk`, [WS-205](https://webitel.atlassian.net/browse/WS-205) ([WTEL-8323](https://webitel.atlassian.net/browse/WTEL-8323) for the naive UTC time)
- **Where:** `Reporting.types.ts`, `reporting.ts` (the `as Reporting` cast)
- **Why:** the backend reads `nextDistributeAt` (checked live). The SDK type is wrong, so the request has a type of its own and is cast.
- **Resolved when:** the SDK type is fixed and the cast goes.
- **ADR:** [0039](docs/adr/0039-reporting-for-calls.md)

### KI-14: a chat from a queue without a form gets no Reporting

- **Kind:** limitation
- **Blocked on:** product, [WS-205](https://webitel.atlassian.net/browse/WS-205)
- **Where:** `the-chat-window.vue` (the Post-processing tab's condition)
- **Why:** the chat window offers Post-processing only for a processing form. A chat from a queue with post-processing and no form shows no tab, and its task is released at the deadline. The Reporting store and component already take any `Task`.
- **Resolved when:** product scopes Reporting for chats, and the chat window shows it under the rule calls use.
- **ADR:** [0039](docs/adr/0039-reporting-for-calls.md)

## Chats

### KI-65: Active chats sort and search by a name the row may not show

- **Kind:** limitation
- **Blocked on:** backend, [WS-44](https://webitel.atlassian.net/browse/WS-44)
- **Where:** the Active chats `headers.ts` (Name), `activeChatsApiModule.ts` (the threads search)
- **Why:** a row with a CRM contact shows the contact's name, which the app loads from CRM after the threads search. The search sorts by Name and matches the query against the client's messenger name, so the order and the matches do not follow the column for those rows. The IM backend declines to carry CRM names in the thread.
- **Resolved when:** the threads search can sort and search by the CRM name.
- **ADR:** [0040](docs/adr/0040-active-chats-name-from-the-crm-contact.md)

### KI-1: a system notice as a chat row's last message shows only its time

- **Kind:** limitation
- **Blocked on:** design, [DES-729](https://webitel.atlassian.net/browse/DES-729) (comment 813628); from [WS-218](https://webitel.atlassian.net/browse/WS-218)
- **Where:** `toLastMessage.ts` (chat previews)
- **Why:** the backend writes a notice's own words into its body ("Member added"), and its sender is whoever caused it (a bot, say); shown as is, the row would read as a message from that sender. Figma's Last Message Text has only Client / Agent × Read / Unread, no system notice, so the row shows no text for it.
- **Resolved when:** design adds the variant (icon, text style, unread or not). Then show the same localized notice the thread shows: ui-chats has to export `resolveSystemNotice`, which is internal to v2.
- **ADR:** [0038](docs/adr/0038-chat-list-rows-from-sdk-thread-previews.md)

### KI-2: a read chat is read again after a reload, and the server answers 500

- **Kind:** bug
- **Blocked on:** backend, [WS-218](https://webitel.atlassian.net/browse/WS-218) (comment 813623)
- **Where:** `chat-session.ts` (`load`)
- **Why:** `GET /v1/threads/{id}` answers without `read_states`, so the timeline does not know the agent already read the newest message and sends the read again. The server refuses a read of what is already read with 500 "already read up to this message". `handleSeen` swallows the error, so nothing shows; the request still fails.
- **Resolved when:** the backend returns `read_states` on the thread (or names the `fields` value that does) and answers a repeated read with 2xx. A front-end workaround (reading the positions from `fetchThreads({ ids })`) was rejected in review of #370.
- **ADR:** [0037](docs/adr/0037-chat-session-is-the-sdk-thread-timeline.md)

### KI-15: End on a chat is not checked against a live backend

- **Kind:** limitation
- **Blocked on:** backend, [WS-52](https://webitel.atlassian.net/browse/WS-52) (backend story [WS-51](https://webitel.atlassian.net/browse/WS-51))
- **Where:** `chats.ts` (`endChat`)
- **Why:** End sends `cc_agent_task_close` for an `im` task, while the SDK's `allowClose` covers only `channel === 'task'` and cc-workspaces never sends it for chats. If the backend refuses it, End fails with an error toast, and the leave-the-thread fallback is not built.
- **Resolved when:** closing a bridged chat attempt on a live instance moves it to processing or release.
- **ADR:** [0005](docs/adr/0005-end-chat-closes-the-task.md)

### KI-16: whether agent roles can read thread variables is unknown

- **Kind:** limitation
- **Blocked on:** backend, [WS-50](https://webitel.atlassian.net/browse/WS-50)
- **Where:** `chat-variables.ts` (the 403/404 branch)
- **Why:** a 403 is read as "no thread variables" and only logged. If agent roles cannot read them, the Info tab shows the task's variables only, and nobody sees why.
- **Resolved when:** the backend confirms agent roles may read `GET /v1/threads/{id}/variables`, or grants it.
- **ADR:** [0006](docs/adr/0006-info-tab-variables.md)

### KI-17: the chat list does not page on scroll, though AC_02.01.02 asks for it

- **Kind:** limitation
- **Blocked on:** product, [WS-55](https://webitel.atlassian.net/browse/WS-55)
- **Where:** `chat-active.ts`
- **Why:** the task feed arrives whole, so paging would only hide chats; ADR-0011 rules it out. The spec still asks for it.
- **Resolved when:** product drops AC_02.01.02 for the left panel, or the call-center feed becomes paged.
- **ADR:** [0011](docs/adr/0011-chat-list-stays-the-task-feed.md)

### KI-18: a chat without a task has no right panel

- **Kind:** limitation
- **Blocked on:** product, design
- **Where:** `useSidebarContent.ts` (the chat window's resolver), `the-chat-window.vue` (the toggle)
- **Why:** the chat window's panel is built from its task, so a Closed chat and an internal chat get no panel and no toggle.
- **Resolved when:** a panel is specified for chats without a task, and built.
- **ADR:** [0019](docs/adr/0019-right-panel-follows-the-route.md), [0036](docs/adr/0036-chat-info-panel.md)

## Closed chats

### KI-19: Closed chats have no Started, Ended, Duration or Message, and Duration does not sort

- **Kind:** limitation
- **Blocked on:** backend, [WS-45](https://webitel.atlassian.net/browse/WS-45), [WS-96](https://webitel.atlassian.net/browse/WS-96)
- **Where:** `closedChatsApiModule.ts` (`ClosedChatRow`, `SORTABLE_FIELDS`)
- **Why:** `/threads/left` returns neither the agent's membership period nor its last message. The columns stay empty rather than approximated from `created_at` or `last_msg`, and only source and queue sort.
- **Resolved when:** the endpoint returns each membership's start, end and last message, and sorts by them.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-20: the Closed tab has no search

- **Kind:** limitation
- **Blocked on:** backend, [WS-96](https://webitel.atlassian.net/browse/WS-96)
- **Where:** `the-chats-page.vue` (the Closed tab), `closedChatsApiModule.ts`
- **Why:** `ThreadManagement.SearchLeft` takes no search text, so the tab has no search field.
- **Resolved when:** SearchLeft accepts a query (`q`).
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-21: opening a Closed chat without its thread pages all of `/threads/left`

- **Kind:** limitation
- **Blocked on:** backend, [WS-96](https://webitel.atlassian.net/browse/WS-96)
- **Where:** `closed-chat.ts` (the `findLeftThread` fallback)
- **Why:** SearchLeft has no `ids` filter, and `GET /v1/threads/{id}` does not answer a former member. A window that turns closed in place pages through the left threads until it finds its own; opening from the Closed tab does not.
- **Resolved when:** SearchLeft takes `ids`, or the single-thread read answers former members.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-22: a Closed chat's Post-processing tab is always disabled

- **Kind:** limitation
- **Blocked on:** backend, [WS-100](https://webitel.atlassian.net/browse/WS-100), [WS-96](https://webitel.atlassian.net/browse/WS-96)
- **Where:** `the-chat-window.vue` (the Closed chat's tabs)
- **Why:** the backend does not return the forms submitted on a left thread.
- **Resolved when:** it returns them, and the tab shows them read-only.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-23: a Closed chat's Info tab has no task variables

- **Kind:** limitation
- **Blocked on:** backend, [WS-100](https://webitel.atlassian.net/browse/WS-100)
- **Where:** `chat-info.vue`
- **Why:** a left thread has no task in the feed, so the tab shows the thread's variables only, with a notice.
- **Resolved when:** the backend returns the task's or attempt's variables for a left thread.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-24: a chat that turns closed in place can need a manual Retry

- **Kind:** limitation
- **Blocked on:** backend, [WS-100](https://webitel.atlassian.net/browse/WS-100)
- **Where:** `the-chat-window.vue` (`retryClosedChat`)
- **Why:** `/threads/left` can be read before the backend records the leave. The window then shows "not found" until the agent presses Retry.
- **Resolved when:** the backend records the leave before (or with) the task's release, or sends an event the app can wait for.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-25: a Closed chat shows only the agent's own periods, with no mark between them

- **Kind:** limitation
- **Blocked on:** backend, design, [WS-45](https://webitel.atlassian.net/browse/WS-45)
- **Where:** `the-closed-chat-thread.vue`
- **Why:** `left_threads/messages` returns only the caller's closed periods, so client messages written between or after them are missing, and the thread does not mark where one period ends.
- **Resolved when:** product settles the scope, and design draws a period separator.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### KI-26: a Closed chat cannot be reopened

- **Kind:** limitation
- **Blocked on:** backend (AC_04.01.06)
- **Where:** `closed-chat-top-bar.vue`
- **Why:** the chat backend cannot bring a closed chat back so that the client's reply reaches the agent again, so the bar has no Reopen.
- **Resolved when:** the backend supports reopening, and the bar gets the action.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

## Chat transfer

ADR-0034 stays Proposed until KI-27 to KI-30 are answered.

### KI-27: the `AddMember` body for a bot is not confirmed (WS-48 A2)

- **Kind:** limitation
- **Blocked on:** backend, [WS-48](https://webitel.atlassian.net/browse/WS-48)
- **Where:** `chat-transfers.ts` (the bot transfer)
- **Why:** the `role` and `iss` sent for a bot are assumed, as is whether the agent leaves the thread afterwards.
- **Resolved when:** the backend confirms the body.
- **ADR:** [0034](docs/adr/0034-chat-transfer.md)

### KI-28: the role and `sub` of an agent transfer are not confirmed (WS-48 A3)

- **Kind:** limitation
- **Blocked on:** backend, [WS-48](https://webitel.atlassian.net/browse/WS-48)
- **Where:** `chat-transfers.ts` (the agent transfer)
- **Why:** `ThreadManagement_Transfer` is sent `ROLE_MEMBER`, and the user id (not the agent id) as `sub`; neither is confirmed.
- **Resolved when:** the backend confirms both.
- **ADR:** [0034](docs/adr/0034-chat-transfer.md)

### KI-29: where a bot's description lives is not confirmed (WS-48 A4)

- **Kind:** limitation
- **Blocked on:** backend, [WS-48](https://webitel.atlassian.net/browse/WS-48)
- **Where:** `toTransferBotRows.ts`
- **Why:** it is read from `metadata.description`, as the IM contact has no such field.
- **Resolved when:** the backend names the field.
- **ADR:** [0034](docs/adr/0034-chat-transfer.md)

### KI-30: the chat's agents list is the call's (WS-48 A5)

- **Kind:** limitation
- **Blocked on:** product, [WS-48](https://webitel.atlassian.net/browse/WS-48)
- **Where:** `chat-transfer-popup.vue` (the Agents tab)
- **Why:** the popup reuses the call transfer's list, which is not filtered by the chat channel and shows no channel states (see KI-50).
- **Resolved when:** the BA confirms the list, and whether it needs channel states.
- **ADR:** [0034](docs/adr/0034-chat-transfer.md)

### KI-31: the app ends the agent's task after a transfer

- **Kind:** limitation
- **Blocked on:** backend, [WS-47](https://webitel.atlassian.net/browse/WS-47), [WS-48](https://webitel.atlassian.net/browse/WS-48)
- **Where:** `chat-transfers.ts` (`endTransferredChat`)
- **Why:** neither `transfer` nor `addMember` ends the call-center task, so the app calls `endChat` after them. If that end fails after a transfer that went through, the agent only gets a notification.
- **Resolved when:** the backend ends the task on transfer, or confirms the app should.
- **ADR:** [0034](docs/adr/0034-chat-transfer.md)

## Chat info panel

### KI-32: the From line's order is not the spec's

- **Kind:** limitation
- **Blocked on:** product
- **Where:** `toChatInfoPanelContent.ts` (From)
- **Why:** From reads phone, then a readable username, then the messenger name. The spec says username, then phone, then nothing. The team agreed the order, the BA has not confirmed it, and the messenger name is not unique.
- **Resolved when:** the BA confirms or changes the order.
- **ADR:** [0036](docs/adr/0036-chat-info-panel.md)

### KI-33: a Facebook gateway can show its page id as the address

- **Kind:** limitation
- **Blocked on:** backend (data)
- **Where:** `toChatInfoPanelContent.ts` (Channel)
- **Why:** a gateway whose stored address is still the page id shows it on the Channel line until it is saved again.
- **Resolved when:** the backend migrates or re-saves those gateways.
- **ADR:** [0036](docs/adr/0036-chat-info-panel.md)

### KI-34: Channel and From are absent until the session reads the thread

- **Kind:** limitation
- **Blocked on:** backend
- **Where:** `toChatInfoPanelContent.ts`
- **Why:** the thread preview pushed with the task has no `channel`, and its members carry no contact username or phone.
- **Resolved when:** the preview carries them, or product accepts the gap.
- **ADR:** [0036](docs/adr/0036-chat-info-panel.md)

### KI-35: the chat icon box borrows the inbound call's colour token

- **Kind:** limitation
- **Blocked on:** design, library `@webitel/styleguide`
- **Where:** `communication-info-header.vue`
- **Why:** the styleguide has no token for a chat's icon background.
- **Resolved when:** the styleguide adds one and the header uses it.
- **ADR:** [0036](docs/adr/0036-chat-info-panel.md)

## Contacts

### KI-36: an IM-stack messenger shows as a bare gateway icon

- **Kind:** limitation
- **Blocked on:** backend
- **Where:** `toContactCommunication.ts` (`toMessagingItem`)
- **Why:** an `imContactId` record has no `user`, and nothing else on it (`externalId`, `app.name`) names the client.
- **Resolved when:** the backend returns a name for IM-stack contacts.
- **ADR:** [0012](docs/adr/0012-contact-card-communication.md)

### KI-37: a messenger's `user.name` holds the name and the username together

- **Kind:** limitation
- **Blocked on:** backend
- **Where:** `toContactCommunication.ts` (`toMessagingItem`)
- **Why:** the backend returns "Name Surname username" in one string with no separate username, and there is no rule to split it, so it is shown as it comes.
- **Resolved when:** the backend returns the name and the username apart.
- **ADR:** [0012](docs/adr/0012-contact-card-communication.md)

### KI-38: an empty Communication tab shows an empty list

- **Kind:** limitation
- **Blocked on:** design
- **Where:** `contact-card-communication.vue` (the tab lists)
- **Why:** there is no empty state in the design, as for the card's Info fields.
- **Resolved when:** design gives the tabs an empty state.
- **ADR:** [0012](docs/adr/0012-contact-card-communication.md)

### KI-39: adding a phone or email checks no rights

- **Kind:** limitation
- **Blocked on:** product
- **Where:** `contact-card-communication.vue` (`isAddButtonHidden`)
- **Why:** the spec sets no rights, so an agent who cannot edit the contact fills the form and learns it from the save error. CRM checks the contact's `w` mode and the create permission.
- **Resolved when:** the BA specifies the rule, and the add button follows it.
- **ADR:** [0012](docs/adr/0012-contact-card-communication.md)

### KI-40: a malformed email shows the raw `invalid_format`

- **Kind:** limitation
- **Blocked on:** library `@webitel/ui-sdk` (`customZodErrorsHandler` has no `invalid_format` case)
- **Where:** `contact-card-communication-add-form.vue`, `contact-create-form.vue` (`useRegleSchema`)
- **Why:** ui-sdk returns the issue code for an issue it does not handle. CRM shows the same raw code.
- **Resolved when:** ui-sdk translates `invalid_format`.
- **ADR:** [0012](docs/adr/0012-contact-card-communication.md)

### KI-41: a contact cannot be linked in post-processing

- **Kind:** limitation
- **Blocked on:** product
- **Where:** `the-call-panel.vue` (`isCallActive`)
- **Why:** SELECT, CREATE, search and add follow one condition, Active or Hold, as in cc-workspaces. The spec does not say whether post-processing allows it.
- **Resolved when:** the spec says.
- **ADR:** [0013](docs/adr/0013-selecting-an-identified-contact.md)

### KI-42: a failed link shows the agent nothing

- **Kind:** limitation
- **Blocked on:** library `webitel-sdk`
- **Where:** `useCallContact.ts` (`selectContact`), `identifyCallContact.ts` (the automatic link)
- **Why:** `setContact` rejects with a bare `{ id, detail }`, with no message and nothing on the socket's `error` event, so the app only logs it. A failed automatic link looks like "nothing found".
- **Resolved when:** the SDK rejects with a displayable error, or design and product ask for a notification.
- **ADR:** [0013](docs/adr/0013-selecting-an-identified-contact.md), [0020](docs/adr/0020-call-contact-identification.md)

### KI-43: the only match is linked while the call still rings

- **Kind:** limitation
- **Blocked on:** product
- **Where:** `identifyCallContact.ts` (the automatic link)
- **Why:** the automatic link has no call-state condition, while SELECT and CREATE wait for Active or Hold, so a ringing Offer opened in its Call window gets linked.
- **Resolved when:** product confirms it, or restricts it to an accepted call.
- **ADR:** [0020](docs/adr/0020-call-contact-identification.md)

### KI-44: CREATE shows beside a linked contact

- **Kind:** limitation
- **Blocked on:** product
- **Where:** `the-call-panel.vue` (CREATE's condition)
- **Why:** CREATE shows whenever the call is accepted, beside a linked contact (AC_07.05.15) and beside an unavailable one too. Whether it belongs there is open in the spec.
- **Resolved when:** the spec answers.
- **ADR:** [0020](docs/adr/0020-call-contact-identification.md)

### KI-45: an unavailable linked contact leaves the panel blank

- **Kind:** limitation
- **Blocked on:** design
- **Where:** `contact-identification.vue` (`LinkedContactUnavailable`)
- **Why:** when the linked contact fails to load, only the api-services notification explains the blank place; the design has no state for it.
- **Resolved when:** design gives one.
- **ADR:** [0020](docs/adr/0020-call-contact-identification.md)

### KI-46: a created contact is not sent to the post-processing flow

- **Kind:** limitation
- **Blocked on:** backend, library `webitel-sdk`, [WTEL-10527](https://webitel.atlassian.net/browse/WTEL-10527), [WTEL-10724](https://webitel.atlassian.net/browse/WTEL-10724)
- **Where:** `useCallContact.ts` (`selectContact`, the link SELECT and CREATE share)
- **Why:** the backend wants a `cc_component_action` with `variables: { contact_id }` while post-processing is open, and `task.componentAction` needs an open form. Which component and action is unknown; the form usually arrives after the link; and a call without a task has no attempt.
- **Resolved when:** WTEL-10724 settles the contract.
- **ADR:** [0032](docs/adr/0032-creating-a-contact-from-the-right-panel.md)

### KI-47: the labels lookup offers only labels already in use

- **Kind:** limitation
- **Blocked on:** backend
- **Where:** `contact-create-form.vue` (labels, `allow-custom-values`)
- **Why:** `GET /contacts/labels` lists only labels some contact has, so a fresh tenant offers none, and typed values are allowed instead.
- **Resolved when:** the backend lists all labels.
- **ADR:** [0032](docs/adr/0032-creating-a-contact-from-the-right-panel.md)

### KI-48: creating a contact sends an empty `etag`

- **Kind:** limitation
- **Blocked on:** library `@webitel/api-services` (generated models)
- **Where:** `toNewContactInput.ts`
- **Why:** the generated input types require `etag` on create, so timezones and managers carry an empty one only to satisfy them.
- **Resolved when:** the generated types make `etag` optional on create.
- **ADR:** [0032](docs/adr/0032-creating-a-contact-from-the-right-panel.md)

## Calls and call transfer

### KI-49: a transfer list shows the last answer to arrive, not the latest

- **Kind:** limitation
- **Blocked on:** library `@webitel/ui-datalist`, [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `transfer-popup.vue`, `transfer-agents-table.vue`, `transfer-queues-table.vue`, `chat-transfer-popup.vue` (the search)
- **Why:** `createTableStore` does not drop stale answers. The debounced search makes it rare, but a slow answer to an older query can replace a newer list.
- **Resolved when:** ui-datalist applies only the answer to the latest request.
- **ADR:** [0016](docs/adr/0016-transfer-agents-list.md), [0027](docs/adr/0027-transfer-queues-list.md)

### KI-50: the transfer list shows no agent channel states

- **Kind:** limitation
- **Blocked on:** design, product, [WS-95](https://webitel.atlassian.net/browse/WS-95) (AC_13.07.04)
- **Where:** `getTransferAgentStatus.ts`
- **Why:** how Busy, Offering, Waiting and the other channel states map onto the status indicator is not settled, so a status the map does not know is left absent.
- **Resolved when:** design and the BA define the mapping.
- **ADR:** [0016](docs/adr/0016-transfer-agents-list.md)

### KI-51: the agent status label is drawn beside `wt-badge`

- **Kind:** limitation
- **Blocked on:** library `@webitel/ui-sdk`, [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `transfer-agents-table.vue` (the status cell)
- **Why:** `wt-badge` cannot show a text, so the label is rendered next to it by hand.
- **Resolved when:** `wt-badge` takes a label and the hand-drawn text goes.
- **ADR:** [0016](docs/adr/0016-transfer-agents-list.md)

### KI-52: Consult to an unavailable agent fails without a word

- **Kind:** bug
- **Blocked on:** product, [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `callTransfers.ts` (the Consult to an agent)
- **Why:** the backend connects an agent in DnD or Offline and drops the leg about 140 ms later, and `processTransferAgent` resolves. No `transferFailed` is raised and the original stays on hold. Such a leg cannot be told from a real short call by its fields.
- **Resolved when:** product chooses between blocking Consult to an unavailable agent and a message that resumes the original.
- **ADR:** [0017](docs/adr/0017-consult-call-is-derived.md)

### KI-53: a consult cannot be cancelled

- **Kind:** limitation
- **Blocked on:** product, [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `task-dock-call-lane.vue` (the bridge modal)
- **Why:** the spec has no "cancel consult". The bridge modal's Cancel only closes it; the agent hangs up the consult and resumes the original by hand.
- **Resolved when:** the spec defines a cancel, or confirms Hangup is enough.
- **ADR:** [0017](docs/adr/0017-consult-call-is-derived.md)

### KI-54: a bridge is not checked on a live call

- **Kind:** limitation
- **Blocked on:** product (a BA check against cc-workspaces), backend, [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `calls.ts` (`bridgeCalls`), `task-dock-call-lane.vue` (the bridge icon)
- **Why:** whether `bridgeTo` needs one call held, and what a bridge from the live call does end to end, is not seen live; a bridge from the held original ended the call. CONTEXT's note that a queue call goes on to Post-processing after a bridge is not seen live either.
- **Resolved when:** a live bridge confirms the behaviour; if a hold is needed, `bridgeCalls` takes it.
- **ADR:** [0018](docs/adr/0018-bridge-is-offered-from-the-live-call.md)

### KI-55: a Consult to a queue is not checked on a live call

- **Kind:** limitation
- **Blocked on:** backend (live check), [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `callTransfers.ts` (the Consult to a queue)
- **Why:** the live check behind the derived Consult call (`parent_id` on the ringing leg) was a consult to an agent. A consult to a queue relies on the same derivation, and nobody has seen it.
- **Resolved when:** a consult to a queue on a live instance shows its Consult call.
- **ADR:** [0017](docs/adr/0017-consult-call-is-derived.md)

### KI-56: History and Missed do not sort by Name

- **Kind:** limitation
- **Blocked on:** backend, [WS-29](https://webitel.atlassian.net/browse/WS-29), [WS-33](https://webitel.atlassian.net/browse/WS-33), [WS-188](https://webitel.atlassian.net/browse/WS-188)
- **Where:** the History and Missed `headers.ts`
- **Why:** no field orders rows the way the column reads (contact name, else party name, else number, by direction). `destination` is the dialled number, so sorting by it gives the wrong order.
- **Resolved when:** the backend exposes a sortable field that matches the column.
- **ADR:** [0022](docs/adr/0022-call-history-and-missed.md)

### KI-57: the transfer popup lists disabled queues

- **Kind:** limitation
- **Blocked on:** backend, [WS-95](https://webitel.atlassian.net/browse/WS-95)
- **Where:** `transferQueuesApiModule.ts`
- **Why:** `QueuesAPI.getList` has no `enabled` filter.
- **Resolved when:** the list API filters by `enabled`, and the module passes it.
- **ADR:** [0027](docs/adr/0027-transfer-queues-list.md)

### KI-58: a handed-over call is seen on one kind of call only

- **Kind:** limitation
- **Blocked on:** backend, product, [WS-95](https://webitel.atlassian.net/browse/WS-95), [WTEL-8983](https://webitel.atlassian.net/browse/WTEL-8983)
- **Where:** `canTransferCall.ts`
- **Why:** the hangup marking was seen on one queue call with a task and `reporting: "true"`. What happens to a processing form after a blind transfer is unknown, and so is how the ~10 s before the call leaves the list relates to the post-processing deadline.
- **Resolved when:** it is checked on a call with a form and on other kinds of call.
- **ADR:** [0025](docs/adr/0025-handed-over-call-is-a-hung-up-call.md)

### KI-59: an intercepted call relies on the platform's `autoAnswer`

- **Kind:** limitation
- **Blocked on:** backend, [WS-39](https://webitel.atlassian.net/browse/WS-39)
- **Where:** `self-assigned-calls-table.vue` (the intercept)
- **Why:** the app does not answer the call, and `manual_distribution` suppresses the Offer. Without `autoAnswer` the call rings with no card and no way to answer it from the app.
- **Resolved when:** the backend guarantees `autoAnswer`, or the app answers as a fallback.
- **ADR:** [0015](docs/adr/0015-self-assigned-calls-are-intercepted.md)

### KI-60: the Offline list goes stale

- **Kind:** limitation
- **Blocked on:** backend, [WS-34](https://webitel.atlassian.net/browse/WS-34)
- **Where:** `offline-calls-table.vue`
- **Why:** nothing pushes changes to offline members, so the list is read only on open, scroll, sort or search, and after the agent calls a member. A member another agent called stays listed. Polling was rejected.
- **Resolved when:** the socket pushes changes to offline members.
- **ADR:** [0021](docs/adr/0021-calls-tabs-over-socket-lists.md)

## Typography and locale

### KI-61: Work Sans and the Figma sizes are a local override

- **Kind:** limitation
- **Blocked on:** library `@webitel/styleguide`, [WS-82](https://webitel.atlassian.net/browse/WS-82)
- **Where:** `typography.css` (header and the `wt-typography` layer), `fonts.css`
- **Why:** the styleguide has no Work Sans and no new Figma tokens, so the app defines `ws-typo-*` and changes the font of the styleguide's `typo-*`. Its PrimeVue typography tokens and `WtTypography` keep the old values, so ui-sdk components that read them keep the old sizes.
- **Resolved when:** the styleguide ships the tokens; then the override goes and `ws-typo-*` take the styleguide's names.
- **ADR:** [0024](docs/adr/0024-work-sans-typography-override.md), [0031](docs/adr/0031-app-typography-classes-are-ws-typo.md)

### KI-62: the tooltip, popover content and chip render in Montserrat

- **Kind:** limitation
- **Blocked on:** library `@webitel/ui-sdk`, [WS-210](https://webitel.atlassian.net/browse/WS-210)
- **Where:** `typography.css` (the `body` rule)
- **Why:** ui-sdk sets Montserrat on `.p-tooltip-text`, `.p-popover-content` and `.p-chip` in unlayered rules that `wt-typography` cannot override, and the app adds no unlayered override of its own.
- **Resolved when:** a ui-sdk with WS-210 is released and bumped here.
- **ADR:** [0031](docs/adr/0031-app-typography-classes-are-ws-typo.md)

### KI-63: Ukrainian text mixes Work Sans and Montserrat

- **Kind:** limitation
- **Blocked on:** design
- **Where:** `typography.css` (the font stack)
- **Why:** Work Sans has no Cyrillic, so the browser falls back to Montserrat glyph by glyph.
- **Resolved when:** design settles a font with Cyrillic.
- **ADR:** [0024](docs/adr/0024-work-sans-typography-override.md)

### KI-64: the iFrame tab has two locale keys with different wording

- **Kind:** limitation
- **Blocked on:** product, design
- **Where:** `locale-duplicates.test.ts` (the allow-list)
- **Why:** "iFrame" in the Call window and "Iframe" in the chat window are allow-listed: the tab is not built and may be renamed.
- **Resolved when:** the tab is built with one wording, and the allow-list entries go.
- **ADR:** [0030](docs/adr/0030-one-locale-key-per-meaning.md)
