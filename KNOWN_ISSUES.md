# Known issues

What is not right yet, and what it waits on. Each entry is blocked outside
this repo (design, the backend, a library release); shortcuts that are ours
to fix belong in a `TECH_DEBT.md` instead. Every entry has a marker at its
place in the code:

```bash
git grep -n "KNOWN-ISSUE"
```

The marker reads `KNOWN-ISSUE(KI-<n>, <ticket>)`. When an entry is
resolved, remove it here and its markers in the same change.

## KI-1: a system notice as a chat row's last message shows only its time

- **Kind:** limitation
- **Blocked on:** design, [DES-729](https://webitel.atlassian.net/browse/DES-729) (comment 813628); from [WS-218](https://webitel.atlassian.net/browse/WS-218)
- **Where:** `toLastMessage.ts` (chat previews)
- **Why:** the backend writes a notice's own words into its body ("Member added") and its sender is whoever caused it (a bot, say). The row used to show them as if that sender had written a message. Figma's Last Message Text has only Client / Agent × Read / Unread, no system notice, so the row now shows no text for it.
- **Resolved when:** design adds the variant (icon, text style, unread or not). Then show the same localized notice the thread shows: ui-chats has to export `resolveSystemNotice`, which is internal to v2 now.

## KI-2: a read chat is read again after a reload, and the server answers 500

- **Kind:** bug
- **Blocked on:** backend, [WS-218](https://webitel.atlassian.net/browse/WS-218) (comment 813623)
- **Where:** `chat-session.ts` (`load`)
- **Why:** `GET /v1/threads/{id}` answers without `read_states`, so the timeline does not know the agent already read the newest message and sends the read again. The server refuses a read of what is already read with 500 "already read up to this message". `handleSeen` swallows the error, so nothing shows; the request still fails.
- **Resolved when:** the backend returns `read_states` on the thread (or names the `fields` value that does) and answers a repeated read with 2xx. A front-end workaround (reading the positions from `fetchThreads({ ids })`) was dropped in review of #370.

## KI-3: the app asks for the previews' thread fields instead of chat-web-sdk

- **Kind:** workaround
- **Blocked on:** SDK release, [chat-sdk-web#102](https://github.com/webitel/chat-sdk-web/pull/102); from [WS-218](https://webitel.atlassian.net/browse/WS-218)
- **Where:** `chat-previews.ts` (`PREVIEW_FIELDS`, `previewThreadsService`)
- **Why:** without `fields` the threads list leaves out `last_msg`, so rows had no last message after a reload and a stale one after a reconnect. The SDK's own re-reads asked without `fields`, so the app wraps the threads service it hands the SDK.
- **Resolved when:** chat-web-sdk with `THREAD_PREVIEW_FIELDS` is published and bumped here. Then drop the wrapper, pass `threadsService` as is, and seed with `fields: [...THREAD_PREVIEW_FIELDS]`.
