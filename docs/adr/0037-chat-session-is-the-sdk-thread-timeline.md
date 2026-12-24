# 37. A chat session is chat-web-sdk's thread timeline

Date: 2026-12-09

## Коротко

- Сесія чату обгортає thread timeline з chat-web-sdk (`createThreadTimeline`). Сесія не збирає власний список повідомлень, а лише віддзеркалює знімок timeline у Vue.
- Timeline сам гортає історію, застосовує події сокета, надсилає оптимістично й наздоганяє після перепідключення. Координатор не передає повідомлення сесіям.
- Повідомлення, яке не вдалося надіслати, лишається на екрані як `failed` з кнопкою Retry, а поле вводу очищується.
- Файли надсилаємо одним `timeline.send` з підписом. Поки йде завантаження, надіслати текст не можна.
- Закритий чат timeline не має. Відкрите: KI-2.

## Status

Accepted ([WS-218](https://webitel.atlassian.net/browse/WS-218)).
Amends [ADR-0007](./0007-chat-session-lifetime.md): what keeps a live session
current. Sending files was added with
[WS-143](https://webitel.atlassian.net/browse/WS-143).

## Context

A chat session shows one thread's messages and keeps them current: history
pages, messages and edits from the chats socket, read positions, sends, and
catching up after a dropped socket. History and the socket give messages in
two shapes (REST strings for `seq` and time, numbers from the socket, no
`fileId` on socket images).

chat-web-sdk has a thread timeline (`createThreadTimeline`) that does this for
one thread. It subscribes to the socket before its first page, pages back,
applies every socket event of the thread (messages, edits, deletions,
reactions, read positions), sends optimistically, acks delivery, and catches
up after a reconnect. Its messages come in one shape, `ChatMessage`, which
ui-chats v2 takes.

Options considered:

1. **The session keeps its own copy**, merging history pages with socket
   messages the coordinator routes to it. Two shapes in one list, and every
   socket event the SDK already handles written again in the app.
2. **The session wraps the SDK timeline.**

## Decision

Option 2. **A chat session wraps one thread timeline.** `load` reads the
thread, then creates a timeline over it and the app's chats socket and loads
the newest page. The thread shows once that page loaded, so a chat whose
history failed offers no composer; the next `load` tries again. The store
mirrors the timeline's snapshot (messages, read positions, whether there is
older history) into Vue. Sending, paging and
reading go through the timeline. Disposing the session disposes the timeline,
which unsubscribes it.

The coordinator does not route socket messages to sessions or catch them up on
reconnect. A session's lifetime (ADR-0007) is: while its chat is listed or a
task backs its open window.

A failed send stays on screen as `failed` and the send resolves, so the
composer clears: the text lives in the failed message, which ui-chats shows
with its reason and Retry (US_30.02, DES-782). The app relies on the SDK for
this: by the time `send` rejects, the timeline shows the message as `failed`.
Only a send before the chat loaded rejects, and then the composer keeps the
text. Retry is `timeline.retry` as is; the timeline keeps one copy of the
message (a message the server never got is replaced by the attempt; one it
could not deliver stays until the server replaces it, and a failed attempt
goes), and a retry that fails again rejects so ui-chats offers Retry again.

Files come from ui-chats' "Attach files" modal as one intent,
`onAttach({ files, caption })` (US_30.01, WS-143). `sendFiles` sends them in
one `timeline.send` with the trimmed caption as the body (none when empty):
`images` when every file is an image, otherwise `documents`, since the SDK
takes one attachment kind per send. It resolves only once the upload and the
send settle, and the composer holds its Send, Enter and paperclip until then
while the field stays editable: a text sent during an upload would reach the
server first and the file message would jump below it. The pending message
shows a blurred preview from the `blob:` URLs the SDK gives it (chat-web-sdk
ADR 0013); the app neither makes nor revokes them.

The "New messages" divider and the scroll button's badge (US_30.08, WS-113)
are the timeline's `unreadFromId` and `unreadCount`, from the operator's own
read position; the app only reports the view. The window tells the timeline
whether the newest messages are in view (`setAtBottom`; never while an offer is
previewed), and calls `dismissUnread` when ui-chats reports the divider seen
or the operator typing (`compose`), and when the chat is left (switched,
closed, minimized). A left chat reports itself out of view, so what arrives while it is
listed or minimized is new when the operator comes back. Until the thread read
carries `read_states` (KI-2), a chat opens without the divider for what was
unread before.

A closed (left) chat has no timeline: its history is read from the left-thread
endpoint and converted with `toChatMessage`.

## Consequences

- Paging, merging and catching up are chat-web-sdk's behaviour and tested
  there.
- Delivery and read ticks move live from `MessageStatus` events. A session
  shown again re-reads the thread only for its members.
- The session needs the chats socket to exist before it loads; `load` does nothing
  without one, and the next `load` tries again.
- Edited and deleted messages show as such as far as ui-chats renders them.
- The unit tests drive the real timeline over a fake socket client
  (`src/features/chats/__tests__/helpers/fakeChatsSocketClient.ts`), shaped
  like the SDK's: every subscriber is called, each has its own unsubscribe.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-2
(a read chat is read again after a reload, and the server answers 500).
