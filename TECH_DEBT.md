# Tech debt

Shortcuts that are ours to fix: nothing outside this repo blocks them. What
waits on design, the backend, the product owner or a library release is in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md). Every entry has a marker at its place in
the code:

```bash
git grep -n "TECH-DEBT"
```

The marker reads `TECH-DEBT(TD-<n>)`. When an entry is fixed, remove it here
and its markers in the same change. Numbers are not reused. An entry's first
line says where it lives in the code and the ADR around it.

## Offers

### TD-1: two calls-store watchers live outside `storeScope`

`calls.ts` (`subscribeToOffers`, `subscribeToCallInProgress`) · [ADR-0001]\
The chats store and `subscribeToRemoteAudio` start their watchers inside
`storeScope.run`; these two do not, so `$dispose()` leaves them running.
**Fix:** start both through `storeScope.run`.

### TD-2: offers are derived by deep watchers over SDK objects

`calls.ts`, `chats.ts` (`subscribeToOffers`) · [ADR-0001]\
`deep: true` walks the whole SDK object graph on every change to re-derive the
offers. **Fix:** watch the ids and the fields the offer predicate reads.

### TD-3: the time to accept moves with the agent's clock

`useTimeToAccept.ts` · [ADR-0001]\
The countdown subtracts the server's `offeringAt` from the local clock, as
`useElapsedSec` does everywhere, so a skewed clock shifts it. **Fix:** correct
the app's timers for the server time offset.

### TD-4: a call's `cc_*` variables are not filtered

`toCallOfferContent.ts` (variables) · [ADR-0001], [ADR-0009]\
The SDK strips `cc_*` from task variables only. Nobody has checked whether a
call's payload carries service keys that push real variables off the card's
first three lines. **Fix:** check a live call; if it does, filter for the card
and the Info tab alike.

### TD-28: a chat offer is read from timestamps, not from `state`

`isIncomingChatOffer.ts` · [ADR-0001]\
The predicate moved to the timestamps in WS-19, reasoned from the SDK code then
installed (26.4.31). The installed SDK sets `state` from most task frames, so
`state === "offering"` may now work. **Fix:** check it on a live chat offer,
then switch or record why not.

## Processing and Reporting

### TD-5: an unsaved processing form is lost on reload

`processing.ts` (`syncFields`) · [ADR-0004]\
Values live only on the SDK task, and a reload restores the task from the
backend without them. `processing_autosave` and `saveForm()` are not wired. From
[WS-7]. **Fix:** send a debounced `saveForm()` from the attempt store when
`processing_autosave` is on.

### TD-6: a Reporting draft is not saved

`reporting.ts` · [ADR-0039]\
Cc-workspaces saves a draft with `task.reportingDraft()`; here the values last
only as long as the task in memory. From [WS-205]. **Fix:** send a debounced
`reportingDraft()` from the store.

### TD-7: the default next distribution can already be past

`reporting.ts` (the default next distribution) · [ADR-0039]\
The default is an hour after the store is created, on the tab's first open,
possibly mid-call. Sent much later, it can be in the past. cc-workspaces does
the same. **Fix:** work the default out at send time, or validate it.

## Chats

### TD-9: without an agent session a chat window loads forever

`workspace.ts`, `useWebSocketClient.ts` (`isTaskFeedReady`) · [ADR-0010]\
"feed ready" means the agent session loaded. A user with no agent never gets
there, so every chat window shows the loader. **Fix:** treat a missing agent as
a ready, empty feed, or show a state of its own.

## Calls

### TD-10: a refused intercept leaves the other calls on hold

`self-assigned-calls-table.vue`, `offline-calls-table.vue`, `calls.ts` · [ADR-0015], [ADR-0014]\
The other calls are held before the request, and nothing resumes them when it is
refused. A call the SDK answers on its own holds nothing. Holding on the
`active` event, as cc-workspaces does, was rejected. **Fix:** resume what was
held on a refusal, or hold from a hook on the call going live.

### TD-11: an outbound attempt can adopt a ringing Consult call

`linkAttemptsToCalls.ts` · [ADR-0017]\
Attempts are matched to calls by guessing, so a numpad attempt dialled at the
moment of a consult can take the Consult call. **Fix:** skip calls with a listed
parent, or match on the call id once the SDK returns it.

### TD-12: a bridge starts from the dock only

`task-dock-call-lane.vue` (`bridgeCallId`), `call-top-bar-actions.vue` · [ADR-0018]\
The Call window's top bar has no bridge icon, and the bridge popup's state is
local to the dock lane, so a second opener has nothing to share. **Fix:** move
the popup's state to a store and add the icon to the top bar.

### TD-13: the self-assigned call cell does not use `phone-call-button`

`self-assigned-call-phone-cell.vue` · [ADR-0015]\
Every other call cell renders the shared `phone-call-button` (`call--filled`);
this one is a hand-built `wt-button` with `ws-navigation-calls`, so its icon
differs, though its own comment says it looks like the shared one. **Fix:**
render `phone-call-button` with an `@click` that emits `answer`, as
`offline-member-phones-cell.vue` does.

### TD-22: the Offline tab has one loader for every member

`offline-calls-table.vue` (`callingMemberId`) · [ADR-0014]\
One ref holds the member being called. Calling member B while A's request runs
moves the loader to B, lets A be called again, and A's `finally` clears B's
loader. **Fix:** keep the members being called in a `Set`, as
`self-assigned-calls-table.vue` does.

### TD-23: an Offline row opens the panel on its first communication, empty or not

`offline-calls-table.vue` (`openMember`) · [ADR-0014]\
The phone cell shows the first communication with a destination, but the name
cell selects `communications[0]?.destination`. A row whose first communication
is empty shows a number and opens the Unknown contact. **Fix:** select the
number the cell shows.

### TD-24: Missed reads the name and the number from `from`, whatever the direction

`missed-calls-table.vue` (`getName`, the phone cell) · [ADR-0022]\
ADR-0022 picks the other party by direction, as the panel's search does
(`getCallPhoneNumber`). The table shows `from` for every row, so an outbound
missed call would show the agent's own side. **Fix:** pick both by direction,
as History does.

### TD-25: a consult to a typed number does nothing

`transfer-popup.vue` (`requestTransferToPhone`), `task-dock-call-lane.vue` · [ADR-0016]\
Consult is enabled for a typed number, but the popup only emits `transfer`, and
its one mount listens to no `transfer`. **Fix:** place the consult call in the
popup, as for an Agents row, or disable Consult for a number until then.

### TD-21: the Calls nav badge always reads 3

`calls.ts` (`newCallsCount`)\
The count of new or missed calls is a hard-coded placeholder, and `useNavBadges`
shows it on the Calls item, so every agent sees 3 whatever happened. **Fix:**
count what the badge means (new missed calls, say) once that meaning is settled,
or hide the badge until then.

## Contacts

### TD-14: searching contacts by number is written twice

`useContactIdentificationByNumber.ts`, `useCallContact.ts` · [ADR-0014], [ADR-0020]\
The table panels' search and the call panel's identification each repeat the
`WbtHideContact` check and the stale-answer guard over `findContactsByNumber`.
**Fix:** one search-by-number that both use.

### TD-15: the agent's contact search makes its request inline

`useContactSearch.ts` (`search`) · [ADR-0013]\
ADR-0013 puts request logic in `scripts/`, as `identifyCallContact` is; the
search the call and chat panels share calls `ContactsAPI.getList` from the
composable. **Fix:** move the
request to a script, or relax the rule in the ADR.

### TD-16: `CONTACT_FIELDS` follows the card by hand

`contactFields.ts` · [ADR-0020]\
A field the card starts to show but this list lacks is empty for a found contact
and present for one loaded by id. **Fix:** derive the list from what the card
reads, or test it against that.

### TD-17: the contact saving state belongs to the panel, not to a call

`useContactCreation.ts`, `useContactCreationForm.ts` · [ADR-0032]\
A save started on one call or chat makes SAVE wait on another one's form.
**Fix:** keep the saving state per call or chat.

### TD-26: a hidden contact still opens from a table row that links it

`contact-card-by-id.vue`, the table panels · [ADR-0019], [ADR-0020]\
The call's and the chat's panels and the search by number check
`WbtHideContact`; `contact-card-by-id` does not. A Missed, History, Users,
Active chats or Self-assigned row with a linked contact opens it, and it loads
and shows the contact. **Fix:** check the setting before loading, and show what
a hidden search shows.

### TD-27: a reload misses the contact being linked

`useCallContact.ts` (`reloadContact`) · [ADR-0020]\
The reload replaces the contact in the identified, searched and pending lists,
not in `linkingContacts`. A phone or an email added while SELECT or CREATE is
linking that contact is lost from the panel until it loads again. **Fix:**
replace it in `linkingContacts` too.

### TD-30: some shared contact screens save or load by themselves

`contact-card-communication.vue`, `contact-create-form.vue`, `contact-card-by-id.vue` · [ADR-0019]\
ADR-0019 has most shared screens take props and emit events, and lists three
that do more: the card's Communication section saves a phone or an email, the
create form reads the userinfo store, and `contact-card-by-id` loads its
contact. **Fix:** decide whether these belong to the containers; move them
there, or keep them and drop this entry.

## Layout

### TD-31: the call window, the chat window and the chats table are not content wrappers

`the-call-window.vue`, `the-chat-window.vue`, `chats-panel-wrapper.vue` · [ADR-0045]\
The Layout spec puts a `wt-content-wrapper` between a layout and its content.
These three are plain `<section>`s directly in the shell's layout and set their
own gap (`--wt-ws-layout-sizes-root-gap`), so their spacing is not the one
ui-sdk's density gives the other pages. **Fix:** wrap each in
`wt-content-wrapper` and drop their own spacing.

### TD-32: the right panel pads its layout itself

`the-workspace-sidebar.vue` (`.workspace-sidebar`, `.workspace-sidebar__content`) · [ADR-0045]\
The right panel's `wt-layout` sets its own 8px padding over the Compact
density's 2px, and its content, a plain `div`, adds 8px more: 16px from the
edge to the content. Both date from WS-204, before the layouts took their
padding from the density. **Fix:** drop the layout's padding, make the content
a `wt-content-wrapper`, and check the panel against the mockup.

### TD-33: the pages' tabs do not line up across sections

`page-wrapper.vue` (`.page-wrapper__header`) · [ADR-0045]\
The chats table and the call window pad their toolbar with the
`--wt-ws-page-toolbar-sizes-*` tokens; `page-wrapper`'s header has none. Since
`page-wrapper` lost its own padding, the tabs of Calls, Contacts and History
start 4px from the edge (layout 2px, content wrapper 2px), those of Chats 10px
(layout 2px, toolbar 8px), so they jump between sections. **Fix:** give the
pages one toolbar with the same padding: the toolbar tokens on
`.page-wrapper__header`, or the shared toolbar component that replaces them.

### TD-34: several calls do not fit in the dock of a narrow layout

`task-dock-call-lane.vue` (`.task-dock-call-lane__container`), `active-call-tray-entry.vue`, `post-processing-call-bar.vue` · [ADR-0045]\
The dock is as wide as the shell's layout, which the chat list and the right
panel can narrow to 320px. The lane's entries shrink to fit, but the cards in
them are absolutely positioned at a fixed 280px. With an expanded call beside a
held one, or two calls in post-processing, the cards overlap, and what passes
the layout's edge is clipped with no scrollbar. Read from the CSS, not yet seen
in a browser. **Fix:** ask design how the dock shows several calls in a narrow
layout; `flex-shrink: 0` alone stops the overlap but not the clipping.

## UI and locale

### TD-18: the app still uses bare `typo-*` classes

`quick-replies-panel.vue` · [ADR-0031]\
ADR-0031 has the app use `ws-typo-*` only. Its elements get the styleguide's
sizes in Work Sans, not the Figma ones. **Fix:** switch them to `ws-typo-*`,
checked against Figma.

### TD-19: ru, uk and ro have no plural rules

`ru.ts`, `uk.ts`, `ro.ts` (`contactPosition`) · [ADR-0013]\
Without plural rules the noun goes first ("Контакт 2 из 21") to avoid agreeing
with the number. **Fix:** configure plural rules for these locales, and put the
number first.

### TD-29: a locale allow-list entry can outlive its reason

`locale-duplicates.test.ts` · [ADR-0030]\
The test fails on an allow-listed key that no longer exists, but not on one
that stays and stops being a duplicate. **Fix:** fail on an allow-listed key
whose values no longer match.

## Tests

### TD-20: the live e2e fixture patches an endpoint the app never calls

`e2e/fixtures/live.ts`, `docs/how-to/e2e/README.md` ("Known gap")\
The fixture answers `GET /api/user-status` "while it returns 404", but the app
reads `GET /api/user`, so the route matches nothing and the README describes a
gap that does not exist. **Fix:** remove the patch and the README section
together.

[ADR-0001]: docs/adr/0001-incoming-interaction-offers.md
[ADR-0004]: docs/adr/0004-processing-form-state.md
[ADR-0007]: docs/adr/0007-chat-session-lifetime.md
[ADR-0009]: docs/adr/0009-call-info-tab-variables.md
[ADR-0010]: docs/adr/0010-closed-chats-are-left-threads.md
[ADR-0013]: docs/adr/0013-selecting-an-identified-contact.md
[ADR-0014]: docs/adr/0014-offline-members-are-called-through-the-queue.md
[ADR-0015]: docs/adr/0015-self-assigned-calls-are-intercepted.md
[ADR-0016]: docs/adr/0016-transfer-agents-list.md
[ADR-0017]: docs/adr/0017-consult-call-is-derived.md
[ADR-0018]: docs/adr/0018-bridge-is-offered-from-the-live-call.md
[ADR-0019]: docs/adr/0019-right-panel-follows-the-route.md
[ADR-0020]: docs/adr/0020-call-contact-identification.md
[ADR-0022]: docs/adr/0022-call-history-and-missed.md
[ADR-0030]: docs/adr/0030-one-locale-key-per-meaning.md
[ADR-0031]: docs/adr/0031-app-typography-classes-are-ws-typo.md
[ADR-0032]: docs/adr/0032-creating-a-contact-from-the-right-panel.md
[ADR-0039]: docs/adr/0039-reporting-for-calls.md
[ADR-0045]: docs/adr/0045-layouts-belong-to-the-shell.md

[WS-7]: https://webitel.atlassian.net/browse/WS-7
[WS-205]: https://webitel.atlassian.net/browse/WS-205
