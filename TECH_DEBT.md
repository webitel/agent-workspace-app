# Tech debt

Shortcuts that are ours to fix: nothing outside this repo blocks them. What
waits on design, the backend, the product owner or a library release is in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md). Every entry has a marker at its place in
the code:

```bash
git grep -n "TECH-DEBT"
```

The marker reads `TECH-DEBT(TD-<n>)`. When an entry is fixed, remove it here
and its markers in the same change. Numbers are not reused.

## Offers

### TD-1: two calls-store watchers live outside `storeScope`

- **Where:** `calls.ts` (`subscribeToOffers`, `subscribeToCallInProgress`)
- **Why:** the chats store and `subscribeToRemoteAudio` start their watchers inside `storeScope.run`; these two do not, so `$dispose()` leaves them running.
- **Fix:** start both through `storeScope.run`.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### TD-2: offers are derived by deep watchers over SDK objects

- **Where:** `calls.ts`, `chats.ts` (`subscribeToOffers`)
- **Why:** `deep: true` walks the whole SDK object graph on every change to re-derive the offers.
- **Fix:** watch the ids and the fields the offer predicate reads.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### TD-3: the time to accept moves with the agent's clock

- **Where:** `useTimeToAccept.ts`
- **Why:** the countdown subtracts the server's `offeringAt` from the local clock, as `useElapsedSec` does everywhere, so a skewed clock shifts it.
- **Fix:** correct the app's timers for the server time offset.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md)

### TD-4: a call's `cc_*` variables are not filtered

- **Where:** `toCallOfferContent.ts` (variables)
- **Why:** the SDK strips `cc_*` from task variables only. Nobody has checked whether a call's payload carries service keys that push real variables off the card's first three lines.
- **Fix:** check a live call; if it does, filter for the card and the Info tab alike.
- **ADR:** [0001](docs/adr/0001-incoming-interaction-offers.md), [0009](docs/adr/0009-call-info-tab-variables.md)

## Processing and Reporting

### TD-5: an unsaved processing form is lost on reload

- **Where:** `processing.ts` (`syncFields`)
- **Why:** values live only on the SDK task, and a reload restores the task from the backend without them. `processing_autosave` and `saveForm()` are not wired. From [WS-7](https://webitel.atlassian.net/browse/WS-7).
- **Fix:** send a debounced `saveForm()` from the attempt store when `processing_autosave` is on.
- **ADR:** [0004](docs/adr/0004-processing-form-state.md)

### TD-6: a Reporting draft is not saved

- **Where:** `reporting.ts`
- **Why:** cc-workspaces saves a draft with `task.reportingDraft()`; here the values last only as long as the task in memory. From [WS-205](https://webitel.atlassian.net/browse/WS-205).
- **Fix:** send a debounced `reportingDraft()` from the store.
- **ADR:** [0039](docs/adr/0039-reporting-for-calls.md)

### TD-7: the default next distribution can already be past

- **Where:** `reporting.ts` (the default next distribution)
- **Why:** the default is an hour after the store is created, on the tab's first open, possibly mid-call. Sent much later, it can be in the past. cc-workspaces does the same.
- **Fix:** work the default out at send time, or validate it.
- **ADR:** [0039](docs/adr/0039-reporting-for-calls.md)

## Chats

### TD-8: a deep link to a chat lands on the chat list

- **Where:** `the-chats-workspace.vue` (the route guard)
- **Why:** the workspace keeps windows only for chats opened in this session, so `/chats/:threadId` on load or refresh is sent to `/chats`.
- **Fix:** open a window from the route, and let the feed decide between active and Closed.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

### TD-9: without an agent session a chat window loads forever

- **Where:** `workspace.ts`, `useWebSocketClient.ts` (`isTaskFeedReady`)
- **Why:** "feed ready" means the agent session loaded. A user with no agent never gets there, so every chat window shows the loader.
- **Fix:** treat a missing agent as a ready, empty feed, or show a state of its own.
- **ADR:** [0010](docs/adr/0010-closed-chats-are-left-threads.md)

## Calls

### TD-10: a refused intercept leaves the other calls on hold

- **Where:** `self-assigned-calls-table.vue`, `offline-calls-table.vue`, `calls.ts`
- **Why:** the other calls are held before the request, and nothing resumes them when it is refused. A call the SDK answers on its own holds nothing. Holding on the `active` event, as cc-workspaces does, was rejected.
- **Fix:** resume what was held on a refusal, or hold from a hook on the call going live.
- **ADR:** [0015](docs/adr/0015-self-assigned-calls-are-intercepted.md), [0014](docs/adr/0014-offline-members-are-called-through-the-queue.md)

### TD-11: an outbound attempt can adopt a ringing Consult call

- **Where:** `linkAttemptsToCalls.ts`
- **Why:** attempts are matched to calls by guessing, so a numpad attempt dialled at the moment of a consult can take the Consult call.
- **Fix:** skip calls with a listed parent, or match on the call id once the SDK returns it.
- **ADR:** [0017](docs/adr/0017-consult-call-is-derived.md)

### TD-12: a bridge starts from the dock only

- **Where:** `task-dock-call-lane.vue` (`bridgeCallId`), `call-top-bar-actions.vue`
- **Why:** the Call window's top bar has no bridge icon, and the bridge popup's state is local to the dock lane, so a second opener has nothing to share.
- **Fix:** move the popup's state to a store and add the icon to the top bar.
- **ADR:** [0018](docs/adr/0018-bridge-is-offered-from-the-live-call.md)

### TD-13: the self-assigned call cell does not use `phone-call-button`

- **Where:** `self-assigned-call-phone-cell.vue`
- **Why:** every other call cell renders the shared `phone-call-button` (`call--filled`); this one is a hand-built `wt-button` with `ws-navigation-calls`, so its icon differs, though its own comment says it looks like the shared one.
- **Fix:** render `phone-call-button` with an `@click` that emits `answer`, as `offline-member-phones-cell.vue` does.
- **ADR:** [0015](docs/adr/0015-self-assigned-calls-are-intercepted.md)

### TD-21: the Calls nav badge always reads 3

- **Where:** `calls.ts` (`newCallsCount`)
- **Why:** the count of new or missed calls is a hard-coded placeholder, and `useNavBadges` shows it on the Calls item, so every agent sees 3 whatever happened.
- **Fix:** count what the badge means (new missed calls, say) once that meaning is settled, or hide the badge until then.

## Contacts

### TD-14: searching contacts by number is written twice

- **Where:** `useContactIdentificationByNumber.ts`, `useCallContact.ts`
- **Why:** the table panels' search and the call panel's identification each repeat the `WbtHideContact` check and the stale-answer guard over `findContactsByNumber`.
- **Fix:** one search-by-number that both use.
- **ADR:** [0014](docs/adr/0014-offline-members-are-called-through-the-queue.md), [0020](docs/adr/0020-call-contact-identification.md)

### TD-15: the agent's contact search makes its request inline

- **Where:** `useCallContact.ts` (`search`)
- **Why:** ADR-0013 puts request logic in `scripts/`, as `identifyCallContact` is; the search calls `ContactsAPI.getList` from the composable.
- **Fix:** move the request to a script, or relax the rule in the ADR.
- **ADR:** [0013](docs/adr/0013-selecting-an-identified-contact.md)

### TD-16: `CONTACT_FIELDS` follows the card by hand

- **Where:** `contactFields.ts`
- **Why:** a field the card starts to show but this list lacks is empty for a found contact and present for one loaded by id.
- **Fix:** derive the list from what the card reads, or test it against that.
- **ADR:** [0020](docs/adr/0020-call-contact-identification.md)

### TD-17: the contact saving state belongs to the panel, not to a call

- **Where:** `useContactCreation.ts`, `the-call-panel.vue`
- **Why:** a save started on one call makes SAVE wait on another call's form.
- **Fix:** keep the saving state per call.
- **ADR:** [0032](docs/adr/0032-creating-a-contact-from-the-right-panel.md)

## UI and locale

### TD-18: the app still uses bare `typo-*` classes

- **Where:** `last-message-text.vue`, `quick-replies-panel.vue`
- **Why:** ADR-0031 has the app use `ws-typo-*` only. These elements get the styleguide's sizes in Work Sans, not the Figma ones.
- **Fix:** switch them to `ws-typo-*`, checked against Figma.
- **ADR:** [0031](docs/adr/0031-app-typography-classes-are-ws-typo.md)

### TD-19: ru, uk and ro have no plural rules

- **Where:** `ru.ts`, `uk.ts`, `ro.ts` (`contactPosition`)
- **Why:** without plural rules the noun goes first ("Контакт 2 из 21") to avoid agreeing with the number.
- **Fix:** configure plural rules for these locales, and put the number first.
- **ADR:** [0013](docs/adr/0013-selecting-an-identified-contact.md)

## Tests

### TD-20: the live e2e fixture patches an endpoint the app never calls

- **Where:** `e2e/fixtures/live.ts`, `docs/how-to/e2e/README.md` ("Known gap")
- **Why:** the fixture answers `GET /api/user-status` "while it returns 404", but the app reads `GET /api/user`, so the route matches nothing and the README describes a gap that does not exist.
- **Fix:** remove the patch and the README section together.
