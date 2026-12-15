# Glossary — names used in code

What a term *means* is defined in [CONTEXT.md](../CONTEXT.md) → Language.
This file maps each term to the names it has in code, so new code reuses them.
A term that is not here is a new term: propose options before introducing it.

## Domain terms

| Term | Meaning | Where / example |
|------|---------|-----------------|
| thread | A chat on the chat backend; its id is the chat route param | `threadId`, `taskThreadIds`, `listedThreadIds`, `getTaskByThreadId`; SDK `ThreadModel`, `IThread` |
| task | The call-center attempt behind a chat or call | SDK `Task`; `isChatTask`, `chatTaskList`, `hasChatTask`; the "task feed" is `tasks` / `isTaskFeedReady` from `useWebSocketClient` |
| chat | The agent-facing unit; the prefix for everything chat-related | `features/chats`, `useChatsStore` (coordinator), `chat-*` stores and components |
| chat session | Per-thread loaded state (history, thread), keyed by thread id | `useChatSessionStore(id)`, `hasChatSession`, `retainChatSessions`, `disposeChatSession` |
| chat account | The agent's own account on the chat backend | `useChatAccountStore`; SDK `AccountModel` |
| chat window | The central-area card of one chat | `the-chat-window.vue`, `OpenChat`, `openChats`, `mainChat`, route `chat-window`; see "window mode / kind" below |
| chat list | Left panel of the Chats section, paged from threads | `chat-list` store, `fetchChatList`, `ChatListPage` (one page), `ChatListThread` (a thread of a page), `ChatListCursor`, `ChatListTab`, `chat-list-items.vue` (the items that scroll and load more); in the store: `threadIds` (loaded pages, in list order), `loadedTasks` (those with an active task), `loadedPageCount`; `useChatActiveStore().findActiveTask`, `matchesUnreadFilter` |
| chat preview | One item of the chat list | `ChatPreview`, `toChatPreview`, `chat-preview.vue`, `useChatPreviewsStore`; parts: `PreviewChannel`, `PreviewClientContact`; in the store: `channelByThread`, `setChannel`, `clientContactByThread`, `setClientContact`, `setLastMessage` (the one a page brought) |
| last message | Newest message as the chat preview shows it | `LastMessage`, `LastMessageSender` (`agent` / `interlocutor`), `toLastMessage` |
| last message text | The bubble a last message is shown in, with its tail; looks `interlocutor-unread` / `interlocutor-read` / `agent` (AC_02.03.01) | `last-message-text.vue` (`ui/components`), tail halves `app/assets/message-tail/message-tail-top.svg`, `message-tail-bottom.svg` |
| unread | Messages the agent has not seen | `loadUnread`, `isUnread`, `isFilteringUnread`, `chat-unread-filter.vue`; in `chat-previews`: `unreadByThread`, `setUnreadCount` (0 resets it), `countUnread` (+1 for a socket message not from the agent) |
| snoozed | A chat set aside by the agent; the agent's tag on the thread | `useChatSnoozedStore`, `isSnoozed`, `canSnooze`, `snooze`, `chat-snooze-button.vue`, `ChatListTab.Snoozed`; SDK `ThreadTag.Snoozed` |
| closed chat | A thread the agent has left (one chat); the SDK calls it a left thread | `features/chats/modules/closed`: `useClosedChatStore(id)`, `seedClosedChat`, `toClosedChatTitle`, `the-closed-chat-thread.vue`; SDK `ILeftThread`, `findLeftThread` |
| closed chats | The table of closed chats (a page tab) | `ui/pages/modules/chats/modules/closed`: `closedChatsApiModule`, `useClosedChatsDataListStore`, `ClosedChatRow`, `ChatsPageTab.Closed` |
| end chat | Ask the backend to finish the task | `endChat(task)`, `isEnding` (the request is in flight); never `closeChat`, which only drops the window |
| client | The external person of a call-center chat or call (not an agent, not a bot) | `findClientContact`, `toClientName`, `PreviewClientContact`, `clientContact`, `client-identity-block.vue` |
| interlocutor | Whoever the agent's message exchange is with: the client, a bot or a colleague | `LastMessageSender` `'interlocutor'`, looks `interlocutor-*` of `last-message-text.vue` |
| self | The agent, as a member of a thread | `isSelfContact`, `findSelfMemberId`, `isSelf` |
| offer | A distributed chat or call awaiting accept / decline | `Offer`, `OfferKind`, `OfferAction`, `useOffersStore`, `isIncomingChatOffer`, `isIncomingCallOffer`, `incomingOffers`, `acceptOffer`, `declineOffer` |
| offer card | The notification that presents an offer | `offer-card.vue` and its `offer-*` parts, `OfferCardContent`, `toChatOfferContent`, `toCallOfferContent` |
| time to accept | The offer card's countdown from the team's Call accept timeout to zero, with a line filling as it runs out (AC_14.01.04) | `offer-time-to-accept.vue`, `useTimeToAccept`, `TimeToAcceptLevel`; `OfferCardContent.offeredAt`, `acceptTimeoutSec` (SDK `Task.acceptTimeoutSec`) |
| active call | A connected call | `isActiveCall`, `ActiveCallContent`, `toActiveCallContent`, `useActiveCallTimer` |
| outbound attempt | One manual dial until answered or closed | `OutboundCallAttempt`, `OutboundCallAttemptView`, `OutboundCallStatus`, `useOutboundCallAttemptsStore`, `linkAttemptsToCalls`, `attemptId` |
| call window | The central-area card of one call | `the-call-window.vue`, `hasCallWindow`, `windowedCalls`, `CallsRouteName.CallWindow`, `callId` |
| processing form | Backend-driven form on a task attempt | `features/processing`: `useProcessingStore`, `the-processing-form.vue`, `processing-form-*` fields, `ProcessingFormData` |
| post-processing | Timed phase after the interaction ends | `post-processing-timer.vue`, `usePostProcessingCountdown`, `post-processing-call-bar.vue`, `isPostProcessing` |
| tone | Colour level of the post-processing timer by time left: `success`, `warning`, `error` | `PostProcessingTone`, `getPostProcessingTone` |
| variables | Key-value data of a task, thread or call | `features/variables`: `VariableRow`, `toVariableRows`, `variables-table.vue`; `useChatVariablesStore` |
| info | The Info tab of a chat or call | `chat-info.vue`, `call-info.vue`, `toInfoRows`, `CallInfoPanelContent` |
| agent status | Call-center state, on the websocket session | `useAgentStore`, `agent-status-select.vue`, `getAgentSession`; ui-sdk `AgentStatus` |
| user status | Presence (`sip`, `web`, `dnd`, `busy`), over REST | `features/user-status`: `UserStatus`, `useUserStatusStore`, `user-dnd-switcher.vue` |
| transfer | Handing a chat or call over to another agent, queue or bot | call: `useCallTransfersStore`, `ui/call/modules/transfer`, `transfer-popup.vue`; chat: `useChatTransfersStore` (`transferToAgent`, `transferToBot`), `features/chats/modules/transfer`, `chat-transfer-popup.vue`; shared by both popups: `ui/transfer`, `TransferTab`, `TransferFilterName`, `TransferAgentRow`, `transfer-agents-table.vue`, `useTransferAgentsDataListStore` |
| bot | An IM contact flagged as a bot; a chat transfer target | `TransferBotRow`, `toTransferBotRows`, `transferBotsApiModule`, `useTransferBotsDataListStore`, `transfer-bots-table.vue`, `TransferTab.Bots` |
| contact | A CRM contact shown in the sidebar | `contact-card*.vue`, `useContact`, `toContactInfo`, `toContactCommunication`, `identifyCallContact`; API `WebitelContactsContact` |

## Workspace surfaces

| Term | Meaning | Where / example |
|------|---------|-----------------|
| workspace | The whole app shell; also a section's central area | `useWorkspaceStore`, `the-agent-workspace.vue`, `the-chats-workspace.vue`, `the-call-workspace.vue` |
| page | A routed section with tabs and tables | `the-chats-page.vue`, `*PageTab` enums, `*-page-action-panel.vue` |
| table | A datalist table inside a page tab | `closed-chats-table.vue`, `use*DataListStore`, `store/_internals/headers.ts` |
| window | The central card of one chat or call | `the-chat-window.vue`, `the-call-window.vue` |
| panel | A block of a side area or of the task dock | `the-call-panel.vue`, `the-contacts-panel.vue`, `call-info-panel.vue`, `the-task-dock-panel.vue` |
| sidebar | The right-hand contextual area | `ui/sidebar`: `useWorkspaceSidebarStore`, `useSidebarSelectionStore`, `SidebarContent` |
| top bar | The header strip of a window | `task-top-bar.vue`, `chat-top-bar.vue`, `call-top-bar.vue`, `closed-chat-top-bar.vue` |
| task dock | The bottom strip of the agent's active calls and chats | `ui/task-dock`: `the-task-dock-panel.vue`, `useTaskDockStore` |
| lane | One row of the task dock per kind. The call lane holds the numpad panel and every call with a Call window; the chat lane is a stub for now | `task-dock-call-lane.vue`, `task-dock-chat-lane.vue`, `task-dock-item-wrapper.vue` |
| tray entry | One active call's slot in the call lane: its pill plus its call dock | `active-call-tray-entry.vue`, `expandedCallId`, `setCallExpanded` |
| pill | The collapsed view of an active call (avatar, timer, open-full-view) | `floating-call-widget.vue` ("pill" in comments) |
| call dock | The expanded controls card of one active call, slid up over its pill | `ui/call/modules/call-dock`: `call-dock.vue`, `call-dock-actions.vue`, `call-dock-numpad.vue` |
| nav rail | The left navigation | `ui/nav`: `useWorkspaceNavRail`, `useNavBadges`, `NavItem` |
| numpad | The dialer | `ui/numpad`: `the-numpad.vue`, `the-numpad-panel.vue`, `useNumpadStore` |

## Naming patterns

| Term | Meaning | Where / example |
|------|---------|-----------------|
| `to<Shape>` | Pure mapper from SDK / API data to a display shape; one per file in `scripts/` | `toChatPreview`, `toChatTitle`, `toVariableRows` |
| `is<X>` / `has<X>` / `can<X>` / `matches<X>` | Predicate, as a script or a computed flag; `matches<X>` tests an item against a search or filter | `isChatTask`, `hasCallWindow`, `canSnooze`, `matchesChatSearch`, `matchesUnreadFilter` |
| `find<X>` / `get<X>` | Look up in data already at hand; a `get<X>` in `api/` is a backend read (see Not settled) | `findClientContact`, `getCallContactId` |
| `fetch<X>` | One backend read, in `api/`; a store's private wrapper of one keeps the verb | `fetchChatList`; `fetchPage` in the `chat-list` store |
| `<x>ApiModule` | The API object a datalist table reads through | `closedChatsApiModule`, `callsHistoryApiModule` |
| `use<X>Store` | Pinia store; `use<X>DataListStore` when made by `createTableStore` | `useChatsStore`, `useClosedChatsDataListStore` |
| keyed store | One store instance per id, via `defineKeyedStore`; freed with `dispose<X>` | `useChatSessionStore(id)`, `disposeClosedChat` |
| `use<X>` | Composable | `useChatsSocket`, `useTimeToAccept` |
| `<X>Content` | Display-ready props of a component | `OfferCardContent`, `ActiveCallContent`, `SidebarContent` |
| `<X>View` / `<X>Row` / `<X>Title` | Derived shape for a view, a table row, how a chat is titled | `OutboundCallAttemptView`, `VariableRow`, `ChatTitle` |
| `<X>Kind` | Discriminator between variants of one thing | `OfferKind` (call / chat), `SoundLockKind`, `ChatWindowKind` |
| `<X>Level` | A step on a scale | `TimeToAcceptLevel`, `ConnectionQualityLevel` |
| `<Name>.types.ts` | Types file, PascalCase | `ChatPreview.types.ts` |
| `<Name>.enum.ts` | `as const` object plus a same-named type; PascalCase keys | `ChatListTab.enum.ts` |
| `the-<name>.vue` | Component with one instance on screen | `the-chat-window.vue` |
| `<name>.vue` | Component file and folder in kebab-case, prefixed by its domain | `chat-preview/chat-preview.vue`, `offer-card/offer-identity.vue` |
| `SCREAMING_SNAKE` | Module-level constant | `PAGE_SIZE`, `IM_CHANNEL` |
| `__tests__/<name>.test.ts` | Unit test beside the code | `scripts/__tests__/toChatPreview.test.ts` |
| layers | `src/app` bootstrap, `src/features` domain logic, `src/ui` layout surfaces | sub-areas go under `modules/<name>/` |
| unit folders | `api`, `components`, `composables`, `enums`, `scripts`, `store`, `types` | `features/chats/modules/previews/*` |

Not settled — both forms exist, so check the neighbouring files before naming:

- Store files: mostly kebab-case (`chat-previews.ts`, `task-dock.ts`), some
  camelCase (`outboundCallAttempts.ts`, `userStatus.ts`, `appearanceStore.ts`).
- Store ids: mostly kebab (`'chat-previews'`), but `'taskDock'`; datalist stores
  use a path (`'ui/chats/closed/datalist'`).
- API files: `fetchChatList.ts`, `closedChatsApiModule.ts`, `FlowsAPI.ts`.
- `scripts/` vs `utils/`: `utils` only in `processing`, `sound` and `socket`.
- Enums: `PostProcessingTone` is the one TS `enum`; the rest are `as const`.
- Test folders: three are `__test__` (all under `history/modules/calls`).
- Component prefixes: the call transfer popup is `transfer-popup.vue` (chat has
  `chat-transfer-popup.vue`); the pill lives in `floating-call-widget.vue`.
- Backend reads: `fetch<X>` (`fetchChatList`) and async `get<X>` in `api/`
  (`getCallInfo`, `getUserStatus`, `getFormTableRows`, `getAgentSession`).

## Verbs

| Term | Meaning | Where / example |
|------|---------|-----------------|
| `initialize` | One-time store bootstrap, called from the workspace store | `useChatsStore().initialize()` |
| `load` / `loadMore` | First read from the backend / the next page | `session.load()`, `closedChat.loadMore()` |
| `append<X>` | Add what a backend read returned after what is held | `appendPage` in the `chat-list` store |
| `reload` / `refresh<X>` / `catchUp` | Read again from scratch / re-read one part / fetch what a socket outage missed | `chatListStore.reload()`, `refreshThread()`, `catchUp()` |
| `receive<Event>` | Apply a socket event to a store | `receiveMessage`, `receiveTagsChanged` |
| `moveToTop` / `move<X>ToTop` | Put a thread first in the chat list, as the server would sort it | `moveToTop`, `moveMatchingToTop` |
| `on<Event>` | Register a socket listener | `onThreadMessage`, `onThreadTagsChanged`, `onReconnected` |
| `subscribeTo<X>` | Start a watcher inside a store | `subscribeToOffers`, `subscribeToSessions` |
| `open` / `close` | Windows and overlays only | `openChat`, `closeChat`, `openCallWindow` |
| `end` | Finish the task on the backend | `endChat` |
| `accept` / `decline` | Answer an offer | `acceptOffer`, `declineOffer` |
| `dispose` / `release` / `retain` | Free a keyed store / drop what is unused / keep only the listed | `disposeChatSession`, `releaseUnusedSessions`, `retainChatSessions` |
| `seed` | Hand a store data another part already holds, to skip a read | `seedClosedChat`, `holdSeed` |
| `toggle` / `set` | UI state flips and assignments | `toggleChatExpand`, `setMode`, `setCallExpanded` |

## SDK and backend names

| Term | Meaning | Where / example |
|------|---------|-----------------|
| `Task`, `Call`, `CallDirection`, `Client` | Call-center entities; use as they are, do not wrap or rename | `webitel-sdk` |
| `task.thread` (`ThreadPreview`) | Thread summary frozen at distribution; use only its `id` | `webitel-sdk` |
| `ThreadPreviewWithChannel` | SDK `RawThreadPreview` plus the `channel` (gateway) the call-center sends; temporary until the SDK declares `channel` | local, `features/chats/scripts/toChatOfferContent.ts` |
| `Conversation` | Older chat model; not used here | `webitel-sdk` |
| `threadsService`, `messagesService`, `accountService`, `contactsService` | The single access point to the chat backend | `features/chats/api/chatSdk.ts` |
| `ThreadModel`, `IThread`, `ILeftThread`, `IMessage`, `ThreadVariablesModel` | Chat backend entities; import through the feature's re-export | `@webitel/chat-web-sdk` via `features/chats/types/ChatSession.types.ts` |
| `ThreadTag` | The agent's tags on a thread; `Snoozed` backs the snoozed chats | `@webitel/chat-web-sdk` |
| `ChatThread`, `ChatThreadMode` | The message-thread component and its mode | `@webitel/ui-chats`; local `toChatThreadMode`, `the-chat-thread.vue` |
| `WebitelImApiGatewayV1Thread`, `…ThreadChannel` | Thread rows of the Active and Closed chats tables (not the chat list, which reads `IThread`) | `@webitel/api-services/gen/models`; `activeChatsApiModule`, `closedChatsApiModule` |
| `WebitelContactsContact`, `EngineHistoryCall`, `ApiUser` | REST models for contacts, call history, users | `@webitel/api-services/gen/models` |
| `ContactsAPI`, `CallHistoryAPI`, `UsersAPI` | REST clients | `@webitel/api-services/api` |
| `createTableStore`, `DatalistTableHeader` | Table store factory and header type | `@webitel/ui-datalist` |
| `imclients`, `imContactId`, `protocol` | A contact's messenger links and gateway | Contact model; see CONTEXT.md → IM client |

## Ambiguous words

| Term | Meaning | Where / example |
|------|---------|-----------------|
| preview | Always qualify | `ChatPreview` (list item), `OutboundCallPreview` (dial card), SDK `ThreadPreview`, `isPreviewDialer` (queue type); also the `preview` prop that carries `ActiveCallContent` in the call dock components |
| closed / ended | Closed = the agent left the thread; ended = interaction over, agent still a member | `ChatWindowKind` `'closed'`, `isClosed` in `chat-info.vue`; never "closed" for an ended chat |
| close / end | `close` drops a window, `end` finishes the task; neither makes a chat *closed* (= left thread) | `closeChat` vs `endChat` |
| window mode / kind | Mode = layout (`main` / `minimized`); kind = what the window shows (`pending` / `active` / `closed`) | `ChatWindowMode` vs `ChatWindowKind` — note `useChatWindowMode` returns the kind |
| session | Chat session (per thread) or agent session (websocket) | `useChatSessionStore` vs `getAgentSession` |
| member | Thread member in chats; queue member in calls | `findSelfMemberId` vs `OfflineMember`, SDK `WaitingMemberCall` |
| contact | CRM contact, or a thread member's identity | `WebitelContactsContact` vs `ContactIdentity` |
| channel | The gateway a chat came through; call-vs-chat is `kind` | `PreviewChannel`, `toChannelIcon` vs `OfferKind` |
| active | Connected call, Active chat-list tab, or Active chats table | `isActiveCall`, `ChatListTab.Active`, `ChatsPageTab.Active` |
| list / table | List = the paged chat list; table = a datalist page tab | `chat-list` store vs `active-chats-table.vue` |
| item / row | A list is `list`, one entry of it is an `item`; `row` is only a line of a table | `chat-list-items.vue` vs `VariableRow`, `TransferBotRow` |
| dock | Task dock = the whole bottom strip; call dock = one call's expanded controls | `ui/task-dock` vs `ui/call/modules/call-dock` |
| client / customer | Say `client` in identifiers | "customer" appears only in comments of the offers module |
| client | The person (`clientContact`, `findClientContact`) vs the SDK connection (`Client`, `useWebSocketClient().getClient`) | never a bare `client` identifier for the person |
| conversation | Do not use | Clashes with SDK `Conversation` |
